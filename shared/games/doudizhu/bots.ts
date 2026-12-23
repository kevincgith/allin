// Three bots for 鬥地主, made as Big Two's are (see ../bigtwo/bots.ts).
// Peasants know they're on one side.
import type { Card } from "../../cards/card";
import { deckWithJokers, shuffle, type Random } from "../../cards/deck";
import type { Bot } from "../rules";
import { pickBest, sureWin } from "../search";
import { legalHands, type Move, SEATS, type View } from "./game";
import { beats, BLACK, count, type Hand, isBomb, type Kind, RED, type Shape, shapes } from "./hands";

export const LEVELS = ["easy", "normal", "strong"] as const;
export type Level = (typeof LEVELS)[number];

// ---- Planning ------------------------------------------------------------------

export type Group = Shape & { size: number; cost: number };

// About how many turns a group costs: near 1 for a weak one, near 0 or
// under for one that brings the lead back.
function costOf(kind: Kind, p: number, len: number): number {
  switch (kind) {
    case "rocket": return -1;
    case "bomb": return -0.7 - p * 0.01;
    case "single": return p >= RED ? -0.1 : 1 - 0.95 * (p / 14) ** 3;
    case "pair": return 1 - (p / 12) ** 3;
    case "triple": case "tripleOne": case "triplePair": return 0.9 - 0.8 * (p / 12) ** 2;
    case "fourOnes": case "fourPairs": return 0.3;
    default: return 0.75 - 0.03 * p - 0.03 * len;
  }
}
const sum = (n: readonly number[]) => n.reduce((a, b) => a + b, 0);
function make(kind: Kind, p: number, len: number, parts: [number, number][]): Group {
  const used = Array<number>(15).fill(0);
  for (const [q, k] of parts) used[q]! += k;
  return { kind, power: p, len, used, size: sum(used), cost: costOf(kind, p, len) };
}

// What's held, chains aside: bombs, then triples and planes given the
// weakest loose cards to carry.
function loose(n: readonly number[], planes: Group[]): Group[] {
  const out: Group[] = [];
  const singles: number[] = [];
  const pairs: number[] = [];
  const triples: number[] = [];
  if (n[BLACK] && n[RED]) out.push(make("rocket", RED, 1, [[BLACK, 1], [RED, 1]]));
  else if (n[BLACK] || n[RED]) singles.push(n[RED] ? RED : BLACK);
  for (let p = 12; p >= 0; p--) {
    if (n[p] === 4) out.push(make("bomb", p, 1, [[p, 4]]));
    else if (n[p] === 3) triples.push(p);
    else if (n[p] === 2) pairs.push(p);
    else if (n[p] === 1) singles.push(p);
  }
  singles.sort((a, b) => b - a);
  // (Weakest last, so they're popped first. Kings and up are kept to win with.)
  const spare = (from: number[], limit: number, k: number) => from.length >= k && from.slice(-k).every((p) => p <= limit);
  const carry = (k: number): [number, number][] | null =>
    spare(singles, 10, k) ? singles.splice(-k).map((p) => [p, 1]) : spare(pairs, 9, k) ? pairs.splice(-k).map((p) => [p, 2]) : null;
  for (const g of planes) {
    const body = g.used.flatMap((k, p): [number, number][] => (k ? [[p, k]] : []));
    const wings = carry(g.len);
    out.push(wings ? make(wings[0]![1] === 1 ? "planeOnes" : "planePairs", g.power, g.len, [...body, ...wings]) : g);
  }
  for (const p of triples.reverse()) {
    const c = carry(1);
    out.push(c ? make(c[0]![1] === 1 ? "tripleOne" : "triplePair", p, 1, [[p, 3], ...c]) : make("triple", p, 1, [[p, 3]]));
  }
  for (const p of singles) out.push(make("single", p, 1, [[p, 1]]));
  for (const p of pairs) out.push(make("pair", p, 1, [[p, 2]]));
  return out;
}
const total = (gs: readonly Group[]) => gs.reduce((t, g) => t + g.cost, 0);

// The best split found: chains taken one at a time, whichever helps most.
export function plan(held: readonly number[]): Group[] {
  let n = [...held];
  const chains: Group[] = [];
  const planes: Group[] = [];
  let groups = loose(n, planes);
  let best = total(groups);
  for (;;) {
    let take: { g: Group; rest: number[]; groups: Group[] } | null = null;
    for (const [times, least, kind] of [[1, 5, "straight"], [2, 3, "pairs"], [3, 2, "plane"]] as const) {
      for (let lo = 0; lo + least <= 12; lo++) {
        const body: [number, number][] = [];
        for (let hi = lo; hi <= 11 && n[hi]! >= times; hi++) {
          body.push([hi, times]);
          if (body.length < least) continue;
          const g = make(kind, hi, body.length, body);
          const rest = n.map((k, p) => k - g.used[p]!);
          const after = loose(rest, kind === "plane" ? [...planes, g] : planes);
          const t = total(after) + total(chains) + (kind === "plane" ? 0 : g.cost);
          if (t < best - 1e-9) {
            best = t;
            take = { g, rest, groups: after };
          }
        }
      }
    }
    if (!take) return [...chains, ...groups];
    (take.g.kind === "plane" ? planes : chains).push(take.g);
    n = take.rest;
    groups = take.groups;
  }
}

// ---- Bidding --------------------------------------------------------------------

// How good a hand is for the landlord: controls, less the turns it needs.
export function strength(cards: readonly Card[]): number {
  const n = count(cards);
  const bombs = n.filter((k) => k === 4).length;
  const control = (n[RED] ? 4 : 0) + (n[BLACK] ? 3 : 0) + n[12]! * 2 + n[11]! * 0.7 + bombs * 4 + (n[RED] && n[BLACK] ? 1 : 0);
  return control - 0.8 * (total(plan(n)) - 5.5);
}

function bidFor(v: View, at: readonly [number, number, number]): Move {
  const s = strength(v.cards);
  const n = s >= at[2] ? 3 : s >= at[1] ? 2 : s >= at[0] ? 1 : 0;
  return { t: "bid", n: n > v.bid ? (n as 1 | 2 | 3) : 0 };
}

// ---- Playing ---------------------------------------------------------------------

const PASS: Move = { t: "pass" };
interface Idea {
  move: Move;
  score: number;
}

const friends = (v: Pick<View, "landlord">, a: number, b: number) => a !== v.landlord && b !== v.landlord;

export function ideas(v: View): Idea[] {
  const me = v.seat!;
  const held = count(v.cards);
  const now = total(plan(held));
  const foes = [0, 1, 2].filter((s) => s !== me && !friends(v, me, s));
  const near = Math.min(...foes.map((s) => v.counts[s]!));
  const ally = v.top !== null && friends(v, me, v.top.seat);
  const next = (me + 1) % SEATS;
  const out: Idea[] = [];
  for (const h of legalHands(v.top, v.cards)) {
    if (h.cards.length === v.cards.length) return [{ move: { t: "play", cards: h.cards }, score: 100 }];
    const used = count(h.cards);
    const left = held.map((k, p) => k - used[p]!);
    let score = now - total(plan(left)) + 0.02 * h.cards.length;
    // Not to spend high cards on being carried.
    if (isBomb(h)) score += near <= 4 ? 0.9 : v.cards.length - h.cards.length <= 5 ? 0.6 : -0.6;
    if (v.top) {
      // Over a friend only to help them along, never when they're doing well.
      if (ally) score -= isBomb(h) || v.top.power >= 9 || v.counts[v.top.seat]! <= 4 || h.power >= 10 ? 3 : 0.35;
      else if (near <= 4) score += 0.2 * (5 - near);
    } else {
      // Leading something the enemy could go out on, or that a friend could.
      const size = h.cards.length;
      if (foes.some((s) => v.counts[s] === size)) score -= 0.7 - (size <= 2 ? 0.5 * (h.power / 14) : 0);
      if (friends(v, me, next) && v.counts[next] === size && size <= 2) score += 1.2 - h.power / 14;
    }
    out.push({ move: { t: "play", cards: h.cards }, score });
  }
  if (v.top) out.push({ move: PASS, score: 0.1 });
  return out.sort((a, b) => b.score - a.score);
}

const planner: Bot<View, Move> = (v) => (v.landlord === null ? bidFor(v, [5, 7, 9]) : ideas(v)[0]!.move);

// ---- Looking ahead ----------------------------------------------------------------------

const IDEAS = 12;

// Changing a plan to answer a play it has no group for: a pair or triple
// broken for its high cards, or a triple given something else to carry.
// Returns the group to play, the plan already put right, or null.
const BREAK = 9; // queens and up are worth breaking a group for
const only = (kind: Kind, p: number, k: number): Group => make(kind, p, 1, [[p, k]]);
function adapt(groups: Group[], top: { kind: Kind; len: number; power: number }, pressed: boolean): Group | null {
  const { kind, power: over } = top;
  if (kind === "single" || kind === "pair") {
    const k = kind === "single" ? 1 : 2;
    let best = -1;
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i]!;
      const plain = g.kind === "pair" || g.kind === "triple";
      if (!plain || g.used[g.power]! <= k || g.power <= over || (g.power < BREAK && !pressed)) continue;
      if (best < 0 || g.power < groups[best]!.power) best = i;
    }
    if (best >= 0) {
      const g = groups[best]!;
      const rest = g.used[g.power]! - k;
      groups[best] = only(rest === 1 ? "single" : "pair", g.power, rest);
      return only(kind, g.power, k);
    }
    // The end card of a long straight does too.
    if (kind === "single") {
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i]!;
        if (g.kind !== "straight" || g.len < 6 || g.power <= over) continue;
        const used = [...g.used];
        used[g.power] = 0;
        groups[i] = { ...g, used, power: g.power - 1, len: g.len - 1, size: g.size - 1, cost: costOf("straight", g.power - 1, g.len - 1) };
        return only("single", g.power, 1);
      }
    }
    return null;
  }
  if (kind !== "triple" && kind !== "tripleOne" && kind !== "triplePair") return null;
  let best = -1;
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]!;
    if ((g.kind === "triple" || g.kind === "tripleOne" || g.kind === "triplePair") && g.power > over && (best < 0 || g.power < groups[best]!.power)) best = i;
  }
  if (best < 0) return null;
  const g = groups[best]!;
  const carry = g.used.findIndex((k, p) => k > 0 && p !== g.power);
  const body: [number, number] = [g.power, 3];
  const back = carry < 0 ? null : only(g.used[carry] === 1 ? "single" : "pair", carry, g.used[carry]!);
  if (kind === "triple") {
    groups.splice(best, 1, ...(back ? [back] : []));
    return only("triple", g.power, 3);
  }
  const want = kind === "tripleOne" ? "single" : "pair";
  let from = -1;
  for (let i = 0; i < groups.length; i++) if (groups[i]!.kind === want && (from < 0 || groups[i]!.power < groups[from]!.power)) from = i;
  if (from >= 0) {
    const c = groups[from]!;
    groups[best] = back ?? c;
    if (back) groups[from] = c;
    groups.splice(from, 1);
    return make(kind, g.power, 1, [body, [c.power, want === "single" ? 1 : 2]]);
  }
  // Nothing loose of that size: part of a pair, or none.
  if (want === "single" && back && back.kind === "pair") {
    groups[best] = only("single", back.power, 1);
    return make(kind, g.power, 1, [body, [back.power, 1]]);
  }
  return null;
}

const bombs = (g: { kind: Kind }) => g.kind === "bomb" || g.kind === "rocket";
interface Top {
  seat: number;
  kind: Kind;
  len: number;
  power: number;
}

// What a player does in a quick game: the group played, taken out of
// `groups`, or null for a pass.
function quickMove(groups: Group[], top: Top | null, turn: number, landlord: number, counts: readonly number[]): Group | null {
  const peasant = turn !== landlord;
  const next = (turn + 1) % SEATS;
  const near = peasant ? counts[landlord]! : Math.min(counts[next]!, counts[(turn + 2) % SEATS]!);
  const take = (i: number) => groups.splice(i, 1)[0]!;
  if (!top) {
    // One left, or two of which one can't be beaten: the sure one first.
    if (groups.length === 1) return take(0);
    let pick = -1;
    let best = -Infinity;
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i]!;
      let score = g.cost + 0.04 * g.size;
      if (bombs(g)) score = groups.length === 2 ? 5 : -5;
      // The enemy's last cards: not their size, or if so as high as can be.
      else if (near === g.size && near <= 2) score = -3 + g.power * 0.05;
      // A partner about to go out, sitting next: something they can take.
      else if (peasant && next !== landlord && counts[next] === g.size && g.size <= 2) score = 4 - g.power * 0.05;
      if (score > best) [best, pick] = [score, i];
    }
    return take(pick);
  }
  const ally = peasant && top.seat !== landlord;
  // A friend's play is let go, unless it's low and cheaply passed.
  if (ally && (top.power >= 8 || counts[top.seat]! <= 3 || top.len > 1)) {
    const out = groups.length === 1 && groups[0]!.kind === top.kind && groups[0]!.len === top.len && groups[0]!.power > top.power;
    return out ? take(0) : null;
  }
  let pick = -1;
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]!;
    if (g.kind !== top.kind || g.len !== top.len || g.power <= top.power || bombs(top)) continue;
    if (ally && g.power >= 10 && groups.length > 2) continue;
    // Just before the landlord's last card, the highest there is.
    if (pick < 0 || (near <= g.size && !ally ? g.power > groups[pick]!.power : g.power < groups[pick]!.power)) pick = i;
  }
  if (pick >= 0) return take(pick);
  if (ally) return null;
  const pressed = near <= 3;
  const changed = adapt(groups, top, pressed);
  if (changed) return changed;
  // A bomb when it wins the hand, or stops them winning it.
  if (groups.length <= 3 || near <= 6) {
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i]!;
      if (bombs(g) && (pick < 0 || g.power < groups[pick]!.power) && top.kind !== "rocket" && (top.kind !== "bomb" || g.power > top.power)) pick = i;
    }
    if (pick >= 0) return take(pick);
  }
  return null;
}

// A quick game to the end: the stake's share `me` ends with, in units of
// the bid. `first` is what `me` does now (null: a pass), or left out to play
// on from the plans alone.
function playOut(v: View, hands: Group[][], me: number, first: Hand | null | undefined): number {
  const counts = [...v.counts];
  const landlord = v.landlord!;
  let top: Top | null = v.top;
  let doubled = v.bombs;
  let turn = me;
  let passes = v.passes;
  for (let step = first === undefined ? 1 : 0; ; step++) {
    const play = step === 0 ? first && { ...first, size: first.cards.length } : quickMove(hands[turn]!, top, turn, landlord, counts);
    if (play) {
      if (bombs(play)) doubled++;
      counts[turn]! -= play.size;
      if (counts[turn]! <= 0) {
        const pay = 2 ** Math.min(doubled, 5);
        const won = turn === landlord;
        return me === landlord ? (won ? 2 * pay : -2 * pay) : won ? -pay : pay;
      }
      top = { seat: turn, kind: play.kind, len: play.len, power: play.power };
      passes = 0;
    } else if (++passes === SEATS - 1) {
      top = null;
      passes = 0;
    }
    turn = (turn + 1) % SEATS;
  }
}

// What being landlord is worth with this hand, over random kitties and
// opponents - and the bid that says so.
function worthBid(v: View, deals: number, random: Random): 0 | 1 | 2 | 3 {
  const me = v.seat!;
  const unseen = deckWithJokers().filter((c) => !v.cards.includes(c));
  const table = { ...v, landlord: me, counts: v.counts.map((_, s) => (s === me ? 20 : 17)) };
  let sum = 0;
  for (let d = 0; d < deals; d++) {
    const cards = shuffle(unseen, random);
    const hands = [0, 1, 2].map((i) => plan(count(i === 0 ? [...v.cards, ...cards.slice(34)] : cards.slice(17 * (i - 1), 17 * i))));
    sum += playOut(table, [0, 1, 2].map((s) => hands[(s - me + SEATS) % SEATS]!), me, undefined);
  }
  const worth = sum / deals;
  const n = worth > 0.9 ? 3 : worth > 0.3 ? 2 : worth > -0.3 ? 1 : 0;
  return n > v.bid ? n : 0;
}

const played = (v: View) => new Set([...v.cards, ...v.turns.flatMap((t) => t.cards ?? [])]);

function certain(v: View): Move | null {
  if (v.cards.length > 10) return null;
  const seen = played(v);
  const unseen = count(deckWithJokers().filter((c) => !seen.has(c)));
  const most = Math.max(...v.counts.filter((_, s) => s !== v.seat));
  const won = sureWin(v.cards, legalHands(v.top, v.cards), (c) => legalHands(null, c), (h) => shapes(unseen, h).every((o) => o.used.reduce((a, b) => a + b, 0) > most || !beats({ ...o, cards: [] }, h)));
  return won && { t: "play", cards: won.cards };
}

const thinking = (deals: number): Bot<View, Move> => (v, random) => {
  if (v.landlord === null) return { t: "bid", n: worthBid(v, deals, random) };
  const won = certain(v);
  if (won) return won;
  const tries = ideas(v).slice(0, IDEAS);
  if (v.top && !tries.some((i) => i.move.t === "pass")) tries.push({ move: PASS, score: 0 });
  if (tries.length === 1 || tries[0]!.score === 100) return tries[0]!.move;
  const me = v.seat!;
  const seen = played(v);
  // The three cards everyone saw are the landlord's, those not played yet.
  const known = me === v.landlord ? [] : (v.kitty ?? []).filter((c) => !seen.has(c));
  const unseen = deckWithJokers().filter((c) => !seen.has(c) && !known.includes(c));
  const legal = legalHands(v.top, v.cards);
  const plays = tries.map(({ move }) => (move.t === "play" ? legal.find((h) => h.cards.join() === move.cards.join())! : null));
  const mine = plays.map((h) => {
    const used = count(h?.cards ?? []);
    return plan(count(v.cards).map((k, p) => k - used[p]!));
  });
  const best = pickBest(tries.length, deals, () => {
    const cards = shuffle(unseen, random);
    let at = 0;
    const plans = v.counts.map((n, s) => {
      if (s === me) return [];
      const extra = s === v.landlord ? known : [];
      return plan(count([...extra, ...cards.slice(at, (at += n - extra.length))]));
    });
    return (i) => playOut(v, plans.map((p, s) => [...(s === me ? mine[i]! : p)]), me, plays[i]!);
  }, (i) => 0.5 * tries[i]!.score); // (the plan decides close calls)
  return tries[best]!.move;
};

// The plan alone, with a turn missed now and then: the first to play for fun.
const easy: Bot<View, Move> = (v, random) => {
  if (v.landlord === null) return planner(v, random);
  if (v.top && random() < 0.25) return PASS;
  const all = ideas(v);
  return all[random() < 0.35 && all.length > 1 ? 1 : 0]!.move;
};

export { certain, planner };
export const BOTS: Record<Level, Bot<View, Move>> = { easy, normal: thinking(40), strong: thinking(300) };
