import { expect, it } from "vitest";
import { parseCards } from "../cards/card";
import { seededRandom } from "../cards/deck";
import { bigTwo, DEFAULT_SETTINGS, type State } from "./bigtwo/game";
import { BOTS } from "./bigtwo/bots";
import { pickBest } from "./search";

it("finds the better of close ideas", () => {
  const random = seededRandom(1);
  const worth = [0, 0.2, 0.5, 0.1, -1];
  expect(pickBest(5, 400, () => { const luck = random(); return (i) => worth[i]! + luck + random(); })).toBe(2);
});

// Seen in play: a straight and a 2 in hand, and it let a 7 go by.
it("takes a win nobody can stop", () => {
  const start = bigTwo.start(DEFAULT_SETTINGS, seededRandom(1)).state;
  const hands = ["5H 6C 7D 8D 9H 2S", "3S 6S KS AS", "6D 7S 8H 2D", "4H 6H JH QH"].map(parseCards);
  const seven = parseCards("7C");
  const state: State = { ...start, hands, turn: 0, mustPlay: null, top: { seat: 3, cards: seven }, turns: [{ seat: 3, cards: seven }], passed: [false, false, false, false] };
  for (const level of ["normal", "strong"] as const) {
    expect(BOTS[level](bigTwo.viewFor(state, 0), seededRandom(2))).toEqual({ t: "play", cards: parseCards("2S") });
  }
});
