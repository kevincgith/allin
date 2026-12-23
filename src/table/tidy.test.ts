import { parseCards } from "@allin/shared/cards/card";
import { legalHands, reading } from "@allin/shared/games/doudizhu/game";
import { expect, it } from "vitest";
import { tidy } from "./tidy";

const swept = (cards: string, top = "") => {
  const over = top ? reading(null, parseCards(top)) : null;
  return tidy(parseCards(cards), (c) => legalHands(over, c), over?.cards.length ?? 0).map((c) => c >> 2).join();
};

it("keeps the hand a slide went over", () => {
  expect(swept("3D 4C 5H 6S 7D 7C")).toBe("2,3,4,5,6"); // one 7 too many
  expect(swept("3D 4C 5H 6S 7D")).toBe("2,3,4,5,6"); // right already
  expect(swept("3D 4C 5H")).toBe("2,3,4"); // nothing in it: as picked
  expect(swept("8D 8C 8H 9S", "7D 7C")).toBe("7,7"); // answering a pair
  expect(swept("3D 4C 5H 6S 7D 8C", "3H 4H 5S 6D 7S")).toBe("3,4,5,6,7");
});
