import { type Card, isJoker, RED_JOKER, type Suit, suitOf } from "@allin/shared/cards/card";
import type { Call } from "@allin/shared/games/shengji/game";
import { type Group, print } from "@allin/shared/games/shengji/hands";
import type { Say, Word } from "../../i18n";

export const LEVELS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
export const SHAPE = ["D", "C", "H", "S"] as const;
export const SUIT_WORDS: readonly Word[] = ["sjD", "sjC", "sjH", "sjS"];
export const groupName = (t: Say, g: Group): string => t(g === 4 ? "sjTrumpSuit" : SUIT_WORDS[g]!).toLowerCase();
export const suitOfCard = (c: Card): Suit | null => (isJoker(print(c)) ? null : suitOf(print(c)));
// What was called, in words.
export const callName = (t: Say, c: Call): string => {
  const suit = suitOfCard(c.cards[0]!);
  if (suit === null) return t(print(c.cards[0]!) === RED_JOKER ? "sjRJ" : "sjBJ");
  return c.strength === 2 ? `${t(SUIT_WORDS[suit]!)} (${t("sjPair")})` : t(SUIT_WORDS[suit]!);
};
