// Poker hands, of five cards or three (which can only be three of a kind, a
// pair or a high card). Suits never break a tie.
import { rankOf, suitOf, type Card } from "./card";

export const KINDS = ["highCard", "onePair", "twoPairs", "threeKind", "straight", "flush", "fullHouse", "fourKind", "straightFlush"] as const;
export type PokerKind = (typeof KINDS)[number];

const BASE = 15 ** 5;
const high = (c: Card): number => (rankOf(c) === 1 ? 14 : rankOf(c)); // the ace is high

// One number per hand: the greater wins, the same is a tie.
const held = new Int8Array(15); // (reused: this is asked thousands of times a move)
export function pokerValue(cards: readonly Card[]): number {
  held.fill(0);
  let suits = 0;
  for (const c of cards) {
    held[high(c)]!++;
    suits |= 1 << suitOf(c);
  }
  // The ranks, by how many there are and then how high.
  let [v, ranks, first, second, top, low] = [0, 0, 0, 0, 0, 0];
  for (let k = 4; k > 0; k--) {
    for (let r = 14; r > 1; r--) {
      if (held[r] !== k) continue;
      v = v * 15 + r;
      if (ranks === 0) [first, top] = [k, r];
      else if (ranks === 1) second = k;
      low = r;
      ranks++;
    }
  }
  for (let i = ranks; i < 5; i++) v *= 15;
  let kind = first === 4 ? 7 : first === 3 ? (second === 2 ? 6 : 3) : first === 2 ? (second === 2 ? 2 : 1) : 0;
  if (ranks === 5) {
    const flush = (suits & (suits - 1)) === 0;
    const wheel = top === 14 && low === 2 && held[5] === 1 && held[4] === 1 && held[3] === 1; // A 2 3 4 5: the lowest straight
    if (wheel) v = 5 * 15 ** 4;
    const straight = wheel || top - low === 4;
    kind = flush ? (straight ? 8 : 5) : straight ? 4 : 0;
  }
  return kind * BASE + v;
}

export const pokerKind = (value: number): PokerKind => KINDS[Math.floor(value / BASE)]!;
export const leastOf = (kind: PokerKind): number => KINDS.indexOf(kind) * BASE;

// The best five of seven cards (or of five or six): what pokerValue would
// give them, found without trying every five.
const suited = [new Int8Array(15), new Int8Array(15), new Int8Array(15), new Int8Array(15)];
const inSuit = new Int8Array(4);
const topRun = (has: Int8Array): number => {
  for (let r = 14; r > 5; r--) if (has[r] && has[r - 1] && has[r - 2] && has[r - 3] && has[r - 4]) return r;
  return has[14] && has[2] && has[3] && has[4] && has[5] ? 5 : 0;
};
const run = (kind: number, top: number): number => kind * BASE + (top === 5 ? 5 * 15 ** 4 : ((((top * 15 + top - 1) * 15 + top - 2) * 15 + top - 3) * 15 + top - 4));
export function bestOf(cards: readonly Card[]): number {
  held.fill(0);
  inSuit.fill(0);
  for (const s of suited) s.fill(0);
  for (const c of cards) {
    const [r, s] = [high(c), suitOf(c)];
    held[r]!++;
    suited[s]![r] = 1;
    inSuit[s]!++;
  }
  const flush = inSuit[0]! > 4 ? 0 : inSuit[1]! > 4 ? 1 : inSuit[2]! > 4 ? 2 : inSuit[3]! > 4 ? 3 : -1;
  if (flush >= 0) {
    const top = topRun(suited[flush]!);
    if (top) return run(8, top);
  }
  let [four, three, pair, second] = [0, 0, 0, 0];
  for (let r = 14; r > 1; r--) {
    const n = held[r]!;
    if (n === 4) four ||= r;
    else if (n === 3 && !three) three = r;
    else if (n > 1) {
      if (!pair) pair = r;
      else second ||= r;
    }
  }
  // The highest others, to make up five.
  const fill = (v: number, need: number, from: Int8Array, a = 0, b = 0): number => {
    for (let r = 14; r > 1 && need > 0; r--) if (from[r] && r !== a && r !== b) {
      v = v * 15 + r;
      need--;
    }
    return v;
  };
  if (four) return 7 * BASE + fill(four, 1, held, four) * 15 ** 3;
  if (three && pair) return 6 * BASE + (three * 15 + pair) * 15 ** 3;
  if (flush >= 0) return 5 * BASE + fill(0, 5, suited[flush]!);
  const top = topRun(held);
  if (top) return run(4, top);
  if (three) return 3 * BASE + fill(three, 2, held, three) * 15 ** 2;
  if (pair && second) return 2 * BASE + fill(pair * 15 + second, 1, held, pair, second) * 15 ** 2;
  if (pair) return BASE + fill(pair, 3, held, pair) * 15;
  return fill(0, 5, held);
}
