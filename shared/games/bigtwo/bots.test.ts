import { expect, it } from "vitest";
import { seededRandom, shuffle, fullDeck } from "../../cards/deck";
import { arena } from "./arena";
import { plan } from "./bots";
import { DEFAULT_SETTINGS } from "./game";

it("plans a hand using every card once", () => {
  const random = seededRandom(4);
  for (let i = 0; i < 200; i++) {
    const cards = shuffle(fullDeck(), random).slice(0, 1 + (i % 13));
    const used = plan(cards, DEFAULT_SETTINGS).flatMap((g) => g.cards);
    expect(used.sort()).toEqual([...cards].sort());
  }
});

// (arena throws on any move the rules refuse.)
it("each level beats the one below, clearly", () => {
  const normal = arena("normal", "easy", 400, 1);
  const strong = arena("strong", "normal", 160, 2);
  expect(normal.mean).toBeGreaterThan(2 * normal.error);
  expect(strong.mean).toBeGreaterThan(2 * strong.error);
}, 60_000);

it("plays legally under the other house rules too", () => {
  const other = { straights: "ace", flushes: "rank", lead: "threeOfDiamonds", passing: "out", multiply: false, topCard: false } as const;
  expect(arena("strong", "normal", 12, 3, other).hands).toBe(12);
}, 60_000);
