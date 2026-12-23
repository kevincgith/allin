// Three bots for 鬥地主, as Big Two's (see ../bigtwo/bots.ts): easy plays
// low, normal plays from a plan of its whole hand, strong tries its best
// ideas over many random deals of the cards it can't see. Peasants know
// they're on one side.
import type { Card } from "../../cards/card";
import { deckWithJokers, shuffle, type Random } from "../../cards/deck";
import type { Bot } from "../rules";
import { legalHands, type Move, SEATS, type View } from "./game";
import { BLACK, count, type Hand, isBomb, type Kind, RED, type Shape } from "./hands";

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

const easy: Bot<View, Move> = (v, random) => {
  if (v.landlord === null) return bidFor(v, [6, 9, 12]);
  const legal = legalHands(v.top, v.cards).filter((h) => !isBomb(h) || h.cards.length === v.cards.length || random() < 0.15);
  if (v.top && (!legal.length || random() < 0.2 || (friends(v, v.seat!, v.top.seat) && random() < 0.7))) return PASS;
  const pick = legal.length ? legal : legalHands(v.top, v.cards);
  const more = v.top || random() < 0.4 ? [] : pick.filter((h) => h.cards.length > 1);
  return { t: "play", cards: [...(more.length ? more : pick)].sort((a, b) => a.power - b.power)[0]!.cards };
};

const normal: Bot<View, Move> = (v) => (v.landlord === null ? bidFor(v, [5, 7, 9]) : ideas(v)[0]!.move);

// ---- Strong ----------------------------------------------------------------------

const IDEAS = 8;
const DEALS = 140;

// A quick game to the end, each side from plans made once: the stake's
// share `me` ends with, in units of the bid. `first` is what `me` does now
// (null: a pass), or left out to play on from the plans alone.
function playOut(v: View, hands: Group[][], me: number, first: Hand | null | undefined): number {
  const counts = [...v.counts];
  let top: { seat: number; kind: Kind; len: number; power: number } | null = v.top;
  let bombs = v.bombs;
  let turn = me;
  let passes = v.passes;
  const landlord = v.landlord!;
  for (let step = first === undefined ? 1 : 0; ; step++) {
    let play: { kind: Kind; len: number; power: number; size: number } | null = null;
    if (step === 0) {
      if (first) play = { ...first, size: first.cards.length };
    } else {
      const groups = hands[turn]!;
      const peasant = turn !== landlord;
      const near = peasant ? counts[landlord]! : Math.min(...counts.filter((_, s) => s !== landlord));
      const ally = top !== null && peasant && top.seat !== landlord;
      let pick = -1;
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i]!;
        const b = pick < 0 ? null : groups[pick]!;
        const bomb = g.kind === "bomb" || g.kind === "rocket";
        if (!top) {
          if (bomb && groups.length > 1) continue;
          if (!b) pick = i;
          else if (near === g.size && b.size !== near) continue;
          else if (near === b.size && g.size !== near) pick = i;
          else if (near === g.size ? g.power > b.power : g.cost + 0.03 * g.size > b.cost + 0.03 * b.size) pick = i;
        } else {
          if (bomb ? ally || (near > 5 && groups.length > 3) : ally && (top.power >= 9 || g.power >= 10 || counts[top.seat]! <= 4)) continue;
          if (!(bomb ? top.kind !== "rocket" && (top.kind !== "bomb" || g.power > top.power || g.kind === "rocket") : g.kind === top.kind && g.len === top.len && g.power > top.power)) continue;
          if (!b || g.size === counts[turn] || (b.kind === "bomb" || b.kind === "rocket" ? !bomb || g.power < b.power : !bomb && (near <= 2 && g.size === near ? g.power > b.power : g.power < b.power))) pick = i;
        }
      }
      if (!top && pick < 0) pick = 0;
      if (pick >= 0) {
        play = groups[pick]!;
        groups.splice(pick, 1);
      }
    }
    if (play) {
      if (play.kind === "bomb" || play.kind === "rocket") bombs++;
      counts[turn]! -= play.size;
      if (counts[turn] === 0) {
        const pay = 2 ** Math.min(bombs, 5);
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
function strongBid(v: View, random: Random): 0 | 1 | 2 | 3 {
  const me = v.seat!;
  const unseen = deckWithJokers().filter((c) => !v.cards.includes(c));
  const table = { ...v, landlord: me, counts: v.counts.map((_, s) => (s === me ? 20 : 17)) };
  let sum = 0;
  for (let d = 0; d < DEALS; d++) {
    const cards = shuffle(unseen, random);
    const hands = [0, 1, 2].map((i) => plan(count(i === 0 ? [...v.cards, ...cards.slice(34)] : cards.slice(17 * (i - 1), 17 * i))));
    sum += playOut(table, [0, 1, 2].map((s) => hands[(s - me + SEATS) % SEATS]!), me, undefined);
  }
  const worth = sum / DEALS;
  const n = worth > 0.9 ? 3 : worth > 0.3 ? 2 : worth > -0.3 ? 1 : 0;
  return n > v.bid ? n : 0;
}

const strong: Bot<View, Move> = (v, random) => {
  if (v.landlord === null) return { t: "bid", n: strongBid(v, random) };
  const tries = ideas(v).slice(0, IDEAS);
  if (v.top && !tries.some((i) => i.move.t === "pass")) tries.push({ move: PASS, score: 0 });
  if (tries.length === 1 || tries[0]!.score === 100) return tries[0]!.move;
  const me = v.seat!;
  const seen = new Set([...v.cards, ...v.turns.flatMap((t) => t.cards ?? [])]);
  // The three cards everyone saw go to the landlord, if not played yet, are theirs.
  const known = me === v.landlord ? [] : (v.kitty ?? []).filter((c) => !seen.has(c));
  const unseen = deckWithJokers().filter((c) => !seen.has(c) && !known.includes(c));
  const legal = legalHands(v.top, v.cards);
  const plays = tries.map(({ move }) => (move.t === "play" ? legal.find((h) => h.cards.join() === move.cards.join())! : null));
  const mine = plays.map((h) => {
    const used = count(h?.cards ?? []);
    return plan(count(v.cards).map((k, p) => k - used[p]!));
  });
  const sums = tries.map(() => 0);
  for (let d = 0; d < DEALS; d++) {
    const cards = shuffle(unseen, random);
    let at = 0;
    const plans = v.counts.map((n, s) => {
      if (s === me) return [];
      const extra = s === v.landlord ? known : [];
      return plan(count([...extra, ...cards.slice(at, (at += n - extra.length))]));
    });
    plays.forEach((h, i) => {
      sums[i]! += playOut(v, plans.map((p, s) => [...(s === me ? mine[i]! : p)]), me, h);
    });
  }
  // (A little weight to the plan, for when the deals can't tell ideas apart.)
  let best = 0;
  const score = (i: number) => sums[i]! / DEALS + 0.1 * tries[i]!.score;
  tries.forEach((_, i) => {
    if (score(i) > score(best)) best = i;
  });
  return tries[best]!.move;
};

export const BOTS: Record<Level, Bot<View, Move>> = { easy, normal, strong };
