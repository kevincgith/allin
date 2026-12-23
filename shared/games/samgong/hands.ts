// 三公's hands: three cards. Face cards (公) and tens count nothing, the rest
// their number; only the last digit of the sum counts.
//
// Ranking and multiples as commonly played online (hkcasino.org/three-card-
// game-tips, tubet.org/gr/blog/gr82): 爆玖 (three 3s) x5, any other three
// alike x4, three face cards x3, 7 to 9 points x2, the rest x1. Equal points:
// more face cards wins, then the highest card, then its suit.
import { rankOf, suitOf, type Card } from "../../cards/card";
import type { Kind } from "../banking/game";

export type Type = "threes" | "triple" | "faces" | "points";
const isFace = (c: Card): boolean => rankOf(c) > 10;

export function read(cards: readonly Card[]): { type: Type; points: number; faces: number } {
  const [a, b, c] = cards.map(rankOf);
  const faces = cards.filter(isFace).length;
  const points = cards.reduce((t, x) => t + (rankOf(x) < 10 ? rankOf(x) : 0), 0) % 10;
  const type = a === b && b === c ? (a === 3 ? "threes" : "triple") : faces === 3 ? "faces" : "points";
  return { type, points, faces };
}

export const samgong: Kind = {
  id: "samgong",
  size: 3,
  strength(cards) {
    const { type, points, faces } = read(cards);
    const top = type === "threes" ? 13 : type === "triple" ? 12 : type === "faces" ? 11 : points;
    // (An ace is the lowest card here, as it counts 1.)
    const high = Math.max(...cards.map((c) => rankOf(c) * 4 + suitOf(c)));
    return (top * 4 + (type === "points" ? faces : 0)) * 64 + high;
  },
  times(cards) {
    const { type, points } = read(cards);
    return type === "threes" ? 5 : type === "triple" ? 4 : type === "faces" ? 3 : points >= 7 ? 2 : 1;
  },
};
