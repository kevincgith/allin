import type { Card } from "@allin/shared/cards/card";

// A slide across the hand often takes in a card too many. If what's picked
// can't be played but holds something that can, that's what was meant: the
// longest, and of those the lowest. Short finds are left alone, unless they
// answer a play of that size.
export function tidy(picked: Card[], playable: (cards: readonly Card[]) => { cards: Card[]; power?: number }[], answering: number): Card[] {
  const found = playable(picked).filter((h) => h.cards.length >= 5 || (h.cards.length >= 2 && h.cards.length === answering));
  if (!found.length || found.some((h) => h.cards.length === picked.length)) return picked;
  const longest = Math.max(...found.map((h) => h.cards.length));
  return found.filter((h) => h.cards.length === longest).sort((a, b) => (a.power ?? 0) - (b.power ?? 0))[0]!.cards;
}
