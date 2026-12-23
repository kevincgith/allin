// A playing card is a whole number, 0-51: small to store and send, quick to
// compare for equality. The order here is only an index (ace low, then
// diamonds, clubs, hearts, spades) - which card beats which is each game's
// own business, so no game should compare these numbers directly.

export type Card = number;
export type Suit = 0 | 1 | 2 | 3;
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export const DIAMONDS = 0;
export const CLUBS = 1;
export const HEARTS = 2;
export const SPADES = 3;
export const SUITS: readonly Suit[] = [DIAMONDS, CLUBS, HEARTS, SPADES];
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const DECK_SIZE = 52;

// Some games add two jokers. They have no rank or suit: ask isJoker first.
export const BLACK_JOKER: Card = 52;
export const RED_JOKER: Card = 53;
export const isJoker = (c: Card): boolean => c >= DECK_SIZE;

const RANK_CODES = "A23456789TJQK";
const SUIT_CODES = "DCHS";

export const card = (rank: Rank, suit: Suit): Card => (rank - 1) * 4 + suit;
export const rankOf = (c: Card): Rank => (Math.floor(c / 4) + 1) as Rank;
export const suitOf = (c: Card): Suit => (c % 4) as Suit;
export const isCard = (x: unknown): x is Card => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < DECK_SIZE;

// "3D", "TS", "AH", and "BJ" and "RJ" for the jokers: for tests, logs and saved games people may read.
export const cardCode = (c: Card): string =>
  c === BLACK_JOKER ? "BJ" : c === RED_JOKER ? "RJ" : RANK_CODES.charAt(rankOf(c) - 1) + SUIT_CODES.charAt(suitOf(c));

export function parseCard(code: string): Card {
  if (code === "BJ") return BLACK_JOKER;
  if (code === "RJ") return RED_JOKER;
  const rank = code.length === 2 ? RANK_CODES.indexOf(code.charAt(0)) : -1;
  const suit = code.length === 2 ? SUIT_CODES.indexOf(code.charAt(1)) : -1;
  if (rank < 0 || suit < 0) throw new Error(`Not a card: ${JSON.stringify(code)}`);
  return rank * 4 + suit;
}

// "3D 4C TS" -> cards.
export const parseCards = (codes: string): Card[] => codes.split(/\s+/).filter(Boolean).map(parseCard);
