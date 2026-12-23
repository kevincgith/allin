// 牛牛's hands: five cards. Three that add up to a multiple of ten make a
// bull (牛); the last digit of the other two says which, ten being 牛牛.
// Aces count 1, tens and face cards 10.
//
// Ranking and multiples as commonly played online (ss911.cn GameRules4 and
// others): 五小牛 (all under 5, ten or less in all) x8, 五花牛 (five face
// cards) x5, 四炸 (four alike) x4, 牛牛 x3, 牛九 and 牛八 x2, the rest x1.
// Equal hands: the highest card wins, then its suit.
import { rankOf, suitOf, type Card } from "../../cards/card";
import type { Kind } from "../banking/game";

export type Type = "small" | "faces" | "bomb" | "bull" | "none";
export interface Read {
  type: Type;
  bull: number; // 1 to 10, or 0 for none
  cards: Card[]; // as they're best shown: the three that make the bull first
}

const count = (c: Card): number => Math.min(10, rankOf(c));

export function read(cards: readonly Card[]): Read {
  const total = cards.reduce((t, c) => t + count(c), 0);
  let shown = [...cards];
  let bull = 0;
  // Three make tens when the other two make up the rest of the total's.
  find: for (let i = 0; i < 4; i++) for (let j = i + 1; j < 5; j++) {
    const two = count(cards[i]!) + count(cards[j]!);
    if ((total - two) % 10) continue;
    bull = two % 10 || 10;
    shown = [...cards.filter((_, k) => k !== i && k !== j), cards[i]!, cards[j]!];
    break find;
  }
  const ranks = cards.map(rankOf);
  if (ranks.every((r) => r < 5) && total <= 10) return { type: "small", bull, cards: shown };
  if (ranks.every((r) => r > 10)) return { type: "faces", bull, cards: shown };
  const four = ranks.find((r) => ranks.filter((x) => x === r).length === 4);
  if (four) return { type: "bomb", bull, cards: [...cards].sort((a, b) => Number(rankOf(b) === four) - Number(rankOf(a) === four)) };
  return { type: bull ? "bull" : "none", bull, cards: shown };
}

export const niuniu: Kind = {
  id: "niuniu",
  size: 5,
  strength(cards) {
    const { type, bull } = read(cards);
    const top = type === "small" ? 13 : type === "faces" ? 12 : type === "bomb" ? 11 : bull;
    const four = type === "bomb" ? cards.map(rankOf).find((r, i, all) => all.indexOf(r) !== i)! * 4 : 0;
    return top * 64 + (four || Math.max(...cards.map((c) => rankOf(c) * 4 + suitOf(c))));
  },
  times(cards) {
    const { type, bull } = read(cards);
    return type === "small" ? 8 : type === "faces" ? 5 : type === "bomb" ? 4 : bull === 10 ? 3 : bull >= 8 ? 2 : 1;
  },
};
