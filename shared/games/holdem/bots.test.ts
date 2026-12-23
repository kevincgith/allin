import { expect, it } from "vitest";
import { parseCards } from "../../cards/card";
import { seededRandom } from "../../cards/deck";
import { duel } from "../arena";
import { BOTS, chances, start } from "./bots";
import { holdem } from "./game";

const SET = { blind: 100, chips: 10_000 };

it("strong beats normal with the same cards", () => {
  const t = duel(holdem, SET, BOTS.strong, BOTS.normal, 5000, 1);
  expect(t.mean).toBeGreaterThan(2 * t.error);
}, 60_000);

it("rates starting hands as Chen's count does", () => {
  const rate = (s: string) => { const [a, b] = parseCards(s); return start(a!, b!); };
  expect(["AS AD", "KS KD", "AS KS", "TS TD", "5S 5D", "2S 2D"].map(rate)).toEqual([20, 16, 12, 10, 5, 5]);
  expect(rate("AS KS")).toBeGreaterThan(rate("AS KD"));
  expect(rate("7S 2D")).toBeLessThan(0);
});

it("sees its chances as they are", () => {
  const { state } = holdem.start(SET, seededRandom(1));
  const v = holdem.viewFor({ ...state, hole: ["AS AD", "KS KD", "2C 3C", "4C 5C"].map(parseCards), folded: [false, false, true, true] }, 0);
  // Aces win about 85% of the time against any two cards.
  expect(chances(v, seededRandom(2), 20_000, () => 1)).toBeCloseTo(0.852, 1);
});
