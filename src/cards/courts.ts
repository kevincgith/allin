import { cardCode, RANKS, rankOf, suitOf, type Card } from "@allin/shared/cards/card";

const urls = import.meta.glob<string>("./courts/*.svg", { eager: true, query: "?url", import: "default" });

// "SK": the pictures' names are suit first.
export const courtName = (c: Card): string => [...cardCode(c)].reverse().join("");
export const isCourt = (c: Card): boolean => rankOf(c) > 10;
export const courtUrl = (c: Card): string => urls[`./courts/${courtName(c)}.svg`]!;

// Fetch the twelve pictures ahead of the first deal, so none pops in late.
export function preloadCourts(): void {
  for (const rank of RANKS.filter((r) => r > 10))
    for (let suit = 0; suit < 4; suit++) new Image().src = courtUrl((rank - 1) * 4 + suitOf(suit));
}
