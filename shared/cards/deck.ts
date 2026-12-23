import { BLACK_JOKER, DECK_SIZE, RED_JOKER, type Card } from "./card";

// A number from 0 up to, not including, 1 - as Math.random.
export type Random = () => number;

export const fullDeck = (): Card[] => Array.from({ length: DECK_SIZE }, (_, i) => i);

export const deckWithJokers = (): Card[] => [...fullDeck(), BLACK_JOKER, RED_JOKER];

// Fisher-Yates: every order equally likely. Returns a new array.
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// `each` cards to every seat; `rest` is what's left of the deck.
export function deal(deck: readonly Card[], seats: number, each: number): { hands: Card[][]; rest: Card[] } {
  if (seats * each > deck.length) throw new Error(`Can't deal ${each} cards to ${seats} seats from ${deck.length}`);
  const hands = Array.from({ length: seats }, (_, s) => deck.slice(s * each, (s + 1) * each));
  return { hands, rest: deck.slice(seats * each) };
}

// The same numbers every time for the same seed (mulberry32): for tests,
// replays and measuring bots. Real deals use a stronger source - a 32-bit
// seed reaches only a sliver of the possible deals.
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
