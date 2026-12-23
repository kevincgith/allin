// 鬥地主's hands: what a set of cards is, and which beats which. Suits never
// matter, so most of this works on counts: how many of each power are held.
import { BLACK_JOKER, isJoker, rankOf, type Card } from "../../cards/card";

export type Kind =
  | "single" | "pair" | "triple"
  | "tripleOne" | "triplePair" // 三帶一, 三帶二
  | "straight" | "pairs" // 順子 (5+), 連對 (3+ pairs)
  | "plane" | "planeOnes" | "planePairs" // 飛機 (2+ triples), alone or with wings
  | "fourOnes" | "fourPairs" // 四帶二: not bombs
  | "bomb" | "rocket";

export interface Hand {
  kind: Kind;
  len: number; // how long a chain (1 for anything else)
  power: number; // what it's compared by
  cards: Card[];
}

export const TWO = 12;
export const BLACK = 13;
export const RED = 14;
const POWERS = 15;
const ACE = 11; // chains run from 3 (0) to the ace

// 3 is lowest (0), then up to the ace (11), 2, black joker, red joker.
export const power = (c: Card): number => (isJoker(c) ? (c === BLACK_JOKER ? BLACK : RED) : (rankOf(c) + 10) % 13);
export const byPower = (a: Card, b: Card): number => power(a) - power(b) || a - b;

export function count(cards: readonly Card[]): number[] {
  const n = Array<number>(POWERS).fill(0);
  for (const c of cards) n[power(c)]!++;
  return n;
}

export function beats(a: Hand, b: Hand): boolean {
  if (a.kind === "rocket") return b.kind !== "rocket";
  if (b.kind === "rocket") return false;
  if (a.kind === "bomb") return b.kind !== "bomb" || a.power > b.power;
  return a.kind === b.kind && a.len === b.len && a.power > b.power;
}
export const isBomb = (h: Hand): boolean => h.kind === "bomb" || h.kind === "rocket";

// Everything these cards can be. More than one now and then: 333444555666 is
// four triples in a row, or three of them carrying the fourth.
export function readings(given: readonly Card[]): Hand[] {
  const cards = [...given].sort(byPower);
  const size = cards.length;
  if (size === 0 || new Set(cards).size !== size) return [];
  const n = count(cards);
  const out: Hand[] = [];
  const add = (kind: Kind, power: number, len = 1) => out.push({ kind, power, len, cards });
  const held = n.flatMap((k, p) => (k ? [p] : []));
  const top = held.at(-1)!;
  const jokers = n[BLACK]! + n[RED]!;

  if (held.length === 1) {
    if (size === 1) add("single", top);
    if (size === 2) add("pair", top);
    if (size === 3) add("triple", top);
    if (size === 4) add("bomb", top);
  }
  if (size === 2 && jokers === 2) add("rocket", RED);

  // Chains: every power the same number of times, none missing, none over the ace.
  const chain = (times: number, least: number, kind: Kind) => {
    if (held.length >= least && top <= ACE && top - held[0]! === held.length - 1 && held.every((p) => n[p] === times)) add(kind, top, held.length);
  };
  chain(1, 5, "straight");
  chain(2, 3, "pairs");
  chain(3, 2, "plane");

  // Triples carrying something: one card each, or one pair each.
  for (const each of [1, 2]) {
    const len = size / (3 + each);
    if (!Number.isInteger(len)) continue;
    for (let hi = (len === 1 ? TWO : ACE); hi - len + 1 >= 0; hi--) {
      const body = Array.from({ length: len }, (_, i) => hi - i);
      if (!body.every((p) => n[p]! >= 3)) continue;
      // (What's carried is never more of the same: that's a bomb broken up.)
      if (body.some((p) => n[p]! !== 3)) continue;
      const rest = held.filter((p) => !body.includes(p));
      if (each === 1 ? jokers === 2 : !rest.every((p) => n[p] === 2)) continue;
      add(len === 1 ? (each === 1 ? "tripleOne" : "triplePair") : each === 1 ? "planeOnes" : "planePairs", hi, len);
    }
  }

  // Four carrying two different cards, or two different pairs.
  for (const p of held) {
    if (n[p] !== 4) continue;
    const rest = held.filter((q) => q !== p);
    if (size === 6 && rest.length === 2 && jokers < 2) add("fourOnes", p);
    if (size === 8 && rest.length === 2 && rest.every((q) => n[q] === 2)) add("fourPairs", p);
  }
  return out;
}

// ---- Finding hands -------------------------------------------------------------

export interface Shape {
  kind: Kind;
  len: number;
  power: number;
  used: number[]; // by power
}

// Every set of `k` powers to carry, each taken `each` at a time, out of what's free.
function carried(free: readonly number[], k: number, each: number, repeat: boolean): number[][] {
  const out: number[][] = [];
  const take: number[] = [];
  const from = (start: number) => {
    if (take.length === k) {
      if (!(take.includes(BLACK) && take.includes(RED))) out.push([...take]);
      return;
    }
    for (let p = start; p < POWERS; p++) {
      const already = take.filter((q) => q === p).length;
      if (free[p]! < each * (already + 1)) continue;
      take.push(p);
      from(repeat ? p : p + 1);
      take.pop();
    }
  };
  from(0);
  return out;
}

// Every hand that can be made from what's held; only those of one kind and
// length if given (bombs and the rocket always).
export function shapes(n: readonly number[], like?: { kind: Kind; len: number; power: number }): Shape[] {
  const out: Shape[] = [];
  const want = (kind: Kind, len: number) => !like || (like.kind === kind && like.len === len);
  const over = like?.power ?? -1;
  const took = (...parts: [number, number][]) => {
    const u = Array<number>(POWERS).fill(0);
    for (const [p, k] of parts) u[p]! += k;
    return u;
  };
  for (let p = 0; p < POWERS; p++) {
    const k = n[p]!;
    if (k === 4) out.push({ kind: "bomb", len: 1, power: p, used: took([p, 4]) });
    if (like && p <= over) continue;
    if (k >= 1 && want("single", 1)) out.push({ kind: "single", len: 1, power: p, used: took([p, 1]) });
    if (k >= 2 && want("pair", 1)) out.push({ kind: "pair", len: 1, power: p, used: took([p, 2]) });
    if (k >= 3) {
      if (want("triple", 1)) out.push({ kind: "triple", len: 1, power: p, used: took([p, 3]) });
      const free = n.map((x, q) => (q === p ? 0 : x));
      if (want("tripleOne", 1)) for (const [q] of carried(free, 1, 1, false)) out.push({ kind: "tripleOne", len: 1, power: p, used: took([p, 3], [q!, 1]) });
      if (want("triplePair", 1)) for (const [q] of carried(free, 1, 2, false)) out.push({ kind: "triplePair", len: 1, power: p, used: took([p, 3], [q!, 2]) });
    }
    if (k === 4) {
      const free = n.map((x, q) => (q === p ? 0 : x));
      if (want("fourOnes", 1)) for (const qs of carried(free, 2, 1, false)) out.push({ kind: "fourOnes", len: 1, power: p, used: took([p, 4], ...qs.map((q): [number, number] => [q, 1])) });
      if (want("fourPairs", 1)) for (const qs of carried(free, 2, 2, false)) out.push({ kind: "fourPairs", len: 1, power: p, used: took([p, 4], ...qs.map((q): [number, number] => [q, 2])) });
    }
  }
  if (n[BLACK] && n[RED]) out.push({ kind: "rocket", len: 1, power: RED, used: took([BLACK, 1], [RED, 1]) });

  for (const [times, least, kind] of [[1, 5, "straight"], [2, 3, "pairs"], [3, 2, "plane"]] as const) {
    for (let lo = 0; lo <= ACE; lo++) {
      for (let hi = lo; hi <= ACE && n[hi]! >= times; hi++) {
        const len = hi - lo + 1;
        if (len < least || (like && hi <= over)) continue;
        const body = Array.from({ length: len }, (_, i): [number, number] => [lo + i, times]);
        if (want(kind, len)) out.push({ kind, len, power: hi, used: took(...body) });
        if (times < 3) continue;
        const free = n.map((x, q) => (q >= lo && q <= hi ? 0 : x));
        if (want("planeOnes", len)) for (const qs of carried(free, len, 1, true)) out.push({ kind: "planeOnes", len, power: hi, used: took(...body, ...qs.map((q): [number, number] => [q, 1])) });
        if (want("planePairs", len)) for (const qs of carried(free, len, 2, false)) out.push({ kind: "planePairs", len, power: hi, used: took(...body, ...qs.map((q): [number, number] => [q, 2])) });
      }
    }
  }
  return out;
}

// The actual cards for a shape: the lowest suits held of each power.
export function cardsFor(shape: Pick<Shape, "used">, held: readonly Card[]): Card[] {
  const left = [...shape.used];
  return [...held].sort(byPower).filter((c) => left[power(c)]!-- > 0);
}
