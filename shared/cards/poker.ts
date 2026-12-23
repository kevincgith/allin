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
