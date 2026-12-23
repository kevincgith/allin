// Three bots. Each sees only its own seat's view - never the other hands.
//
// - easy: splits its hand into the fewest, strongest groups it can (its
//   plan) and plays whatever leaves the best plan behind, with slips.
// - normal: takes the plan's best ideas, deals the unseen cards out at
//   random many times over, plays each to the end, and picks the idea that
//   scored best on average.
// - strong: the same, over many more deals.
//
// Normal and strong also never miss a win nobody can stop.
import type { Card } from "../../cards/card";
import { fullDeck, shuffle } from "../../cards/deck";
import type { Bot } from "../rules";
import { pickBest, sureWin } from "../search";
import { fallsShort, legalHands, penalty, SEATS, type Move, type View } from "./game";
import { allHands, power, value, type Hand, type HandRules } from "./hands";

export const LEVELS = ["easy", "normal", "strong"] as const;
export type Level = (typeof LEVELS)[number];

const PASS: Move = { t: "pass" };
const playing = (h: Hand): Move => ({ t: "play", cards: h.cards });

// ---- Planning a hand ---------------------------------------------------------

// About how many turns a group costs to get rid of: near 1 for the weakest,
// near 0 (or under) for one that wins the lead back as it goes.
function cost(size: number, strength: number): number {
  if (size === 1) return 1 - 1.1 * (strength / 51) ** 3;
  if (size === 2) return 1 - (strength / 51) ** 2;
  if (size === 3) return 0.7 - 0.7 * (strength / 12);
  return 0.6 - 0.15 * Math.floor(strength / 10_000_000);
}

export interface Group {
  size: number;
  strength: number;
  cost: number;
  cards: Card[];
}
const group = (cards: Card[], strength: number): Group => ({ size: cards.length, strength, cost: cost(cards.length, strength), cards });

// What's left once the fives are out: each rank kept together.
function byRank(cards: readonly Card[]): Group[] {
  const ranks: Card[][] = [];
  for (const c of cards) (ranks[power(c)] ??= []).push(c);
  const out: Group[] = [];
  ranks.forEach((cs, p) => {
    cs.sort((a, b) => value(a) - value(b));
    const top = value(cs[cs.length - 1]!);
    if (cs.length === 4) out.push(group(cs.slice(0, 2), value(cs[1]!)), group(cs.slice(2), top));
    else out.push(group(cs, cs.length === 3 ? p : top));
  });
  return out;
}
const total = (groups: readonly Group[]): number => groups.reduce((t, g) => t + g.cost, 0);

// The best split found: fives taken one at a time, whichever helps most.
export function plan(cards: readonly Card[], rules: HandRules): Group[] {
  const fives: Group[] = [];
  let rest = [...cards];
  let restGroups = byRank(rest);
  while (rest.length >= 5) {
    let best: { five: Group; rest: Card[]; groups: Group[]; cost: number } | null = null;
    for (const h of allHands(rest, rules, 5)) {
      const left = rest.filter((c) => !h.cards.includes(c));
      const groups = byRank(left);
      const five = group(h.cards, h.strength);
      const c = five.cost + total(groups);
      if (c < (best?.cost ?? total(restGroups))) best = { five, rest: left, groups, cost: c };
    }
    if (!best) break;
    fives.push(best.five);
    rest = best.rest;
    restGroups = best.groups;
  }
  return [...fives, ...restGroups];
}

// ---- Ideas ------------------------------------------------------------------

export interface Idea {
  move: Move;
  score: number; // higher is better
}

// Every move open, best first by what it leaves in the hand.
export function ideas(v: View): Idea[] {
  const seat = v.seat!;
  const now = total(plan(v.cards, v.settings));
  const fewest = Math.min(...v.counts.filter((_, s) => s !== seat));
  const out: Idea[] = [];
  for (const h of legalHands(v, v.cards)) {
    if (h.cards.length === v.cards.length) return [{ move: playing(h), score: 100 }];
    const left = v.cards.filter((c) => !h.cards.includes(c));
    // How much of a turn it saves, and the cards it sheds.
    let score = now - total(plan(left, v.settings)) + 0.03 * h.cards.length;
    // Leading what the player about to go out can answer: the higher the better.
    if (!v.top && h.cards.length === fewest) score -= 0.8 - 0.5 * (h.cards.length < 3 ? h.strength / 51 : 0);
    // Holding cards back is no use when someone's nearly out.
    if (v.top && fewest <= 3) score += 0.25 * (4 - fewest);
    if (fallsShort(v, seat, v.cards, h.cards)) score -= 5;
    out.push({ move: playing(h), score });
  }
  if (v.top) out.push({ move: PASS, score: fallsShort(v, seat, v.cards, null) ? -4 : 0.12 });
  return out.sort((a, b) => b.score - a.score);
}

const planner: Bot<View, Move> = (v) => ideas(v)[0]!.move;

// ---- Looking ahead ------------------------------------------------------------------

const IDEAS = 14; // tried
const HIGH = 36; // the value of a queen: worth breaking a pair for

// A quick game to the end, everyone playing from a plan made once. Returns
// the points `me` ends with. `hands` are plans, changed as it goes.
function playOut(v: View, hands: Group[][], me: number, first: Move): number {
  const counts = [...v.counts];
  let turn = me;
  let top: { seat: number; size: number; strength: number } | null = null;
  if (v.top) {
    const h = allHands(v.top.cards, v.settings, v.top.cards.length)[0]!;
    top = { seat: v.top.seat, size: h.cards.length, strength: h.strength };
  }
  const passed = [...v.passed];
  const again = v.settings.passing === "again";
  let owes: number | null = null;

  const finish = (winner: number): number => {
    if (winner !== me) {
      if (owes === me) return -counts.reduce((t, n) => t + (n ? penalty(n, v.settings) : 0), 0);
      return owes === null ? -penalty(counts[me]!, v.settings) : 0;
    }
    return counts.reduce((t, n) => t + (n ? penalty(n, v.settings) : 0), 0);
  };

  for (let step = 0; ; step++) {
    let play: { size: number; strength: number } | null = null;
    const after = (turn + 1) % SEATS;
    if (step === 0) {
      if (first.t === "play") {
        // (The hand passed in for `me` is already without these cards.)
        const h = allHands(first.cards, v.settings, first.cards.length)[0]!;
        play = { size: h.cards.length, strength: h.strength };
      }
      owes = fallsShort(v, me, v.cards, first.t === "play" ? first.cards : null) ? me : null;
    } else {
      owes = null;
      const groups = hands[turn]!;
      const near = counts[after] === 1;
      let pick = -1;
      if (!top) {
        // Lead the weakest group - unless the next player would go out on it,
        // or it can go out itself behind something unlikely to be beaten.
        for (let i = 0; i < groups.length; i++) {
          const g = groups[i]!;
          const b = pick < 0 ? null : groups[pick]!;
          if (!b) pick = i;
          else if (groups.length === 2) { if (g.cost < b.cost) pick = i; }
          else if (near && (g.size === 1) !== (b.size === 1)) { if (b.size === 1) pick = i; }
          else if (near && g.size === 1) { if (g.strength > b.strength) pick = i; }
          else if (g.cost + 0.03 * g.size > b.cost + 0.03 * b.size) pick = i;
        }
      } else {
        const most = near && top.size === 1;
        for (let i = 0; i < groups.length; i++) {
          const g = groups[i]!;
          if (g.size !== top.size || g.strength <= top.strength) continue;
          if (pick < 0 || (most ? g.strength > groups[pick]!.strength : g.strength < groups[pick]!.strength)) pick = i;
        }
        // Nothing loose of that size: break a pair or triple for its high
        // cards - or any, if someone's nearly out.
        if (pick < 0 && top.size < 3) {
          const low = Math.min(...counts) <= 3 ? 0 : HIGH;
          let from = -1;
          for (let i = 0; i < groups.length; i++) {
            const g = groups[i]!;
            if (g.size <= top.size || g.size > 3) continue;
            const s = value(g.cards.at(-1)!);
            if (s <= top.strength || s < low) continue;
            const b = from < 0 ? 0 : value(groups[from]!.cards.at(-1)!);
            if (from < 0 || (most ? s > b : s < b)) from = i;
          }
          if (from >= 0) {
            // The lowest of its cards that will do goes; the rest stay.
            const cards = groups[from]!.cards;
            const at = top.size === 1 ? cards.findIndex((c) => value(c) > top!.strength) : cards.length - 1;
            const out = top.size === 1 ? [cards[most ? cards.length - 1 : at]!] : cards.slice(-2);
            const left = cards.filter((c) => !out.includes(c));
            groups.splice(from, 1, group(left, value(left.at(-1)!)), group(out, value(out.at(-1)!)));
            pick = from + 1;
          }
        }
      }
      if (pick >= 0) {
        play = groups[pick]!;
        groups.splice(pick, 1);
      }
    }
    if (play) {
      counts[turn]! -= play.size;
      if (counts[turn] === 0) return finish(turn);
      top = { seat: turn, size: play.size, strength: play.strength };
      if (again) passed.fill(false);
    } else {
      passed[turn] = true;
    }
    do turn = (turn + 1) % SEATS;
    while (passed[turn] && turn !== top!.seat);
    if (turn === top!.seat) {
      top = null;
      passed.fill(false);
    }
  }
}

// (Only looked for once the hand's short: before that there are too many.)
function certain(v: View): Move | null {
  if (v.cards.length > 9) return null;
  const seen = new Set([...v.cards, ...v.turns.flatMap((t) => t.cards ?? [])]);
  const unseen = fullDeck().filter((c) => !seen.has(c));
  const most = Math.max(...v.counts.filter((_, s) => s !== v.seat));
  const won = sureWin(v.cards, legalHands(v, v.cards), (c) => allHands(c, v.settings), (h) => {
    const n = h.cards.length;
    if (n > most) return true;
    // (Five cards out of so many: as good as certain that something does.)
    if (n === 5 && unseen.length > 24) return false;
    return !allHands(unseen, v.settings, n).some((o) => o.strength > h.strength);
  });
  return won && playing(won);
}

const thinking = (deals: number): Bot<View, Move> => (v, random) => {
  const won = certain(v);
  if (won) return won;
  const tries = ideas(v).slice(0, IDEAS);
  if (v.top && !tries.some((i) => i.move.t === "pass")) tries.push({ move: PASS, score: 0 });
  if (tries.length === 1 || tries[0]!.score === 100) return tries[0]!.move;
  const me = v.seat!;
  const seen = new Set([...v.cards, ...v.turns.flatMap((t) => t.cards ?? [])]);
  const unseen = fullDeck().filter((c) => !seen.has(c));
  const mine = tries.map(({ move }) => plan(move.t === "play" ? v.cards.filter((c) => !move.cards.includes(c)) : v.cards, v.settings));
  const best = pickBest(tries.length, deals, () => {
    const cards = shuffle(unseen, random);
    let at = 0;
    const plans = v.counts.map((n, s) => (s === me ? [] : plan(cards.slice(at, (at += n)), v.settings)));
    return (i) => playOut(v, plans.map((p, s) => [...(s === me ? mine[i]! : p)]), me, tries[i]!.move);
  }, (i) => 0.3 * tries[i]!.score);
  return tries[best]!.move;
};

// The plan alone, with a turn missed now and then: the first to play for fun.
const easy: Bot<View, Move> = (v, random) => {
  const all = ideas(v);
  return v.top && random() < 0.15 ? PASS : all[random() < 0.2 && all.length > 1 ? 1 : 0]!.move;
};

export const BOTS: Record<Level, Bot<View, Move>> = { easy, normal: thinking(30), strong: thinking(200) };
export { certain, planner };
