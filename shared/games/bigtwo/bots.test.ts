import { expect, it } from "vitest";
import { seededRandom, shuffle, fullDeck } from "../../cards/deck";
import { arena, duel } from "../arena";
import { BOTS, plan } from "./bots";
import { bigTwo, DEFAULT_SETTINGS } from "./game";

it("plans a hand using every card once", () => {
  const random = seededRandom(4);
  for (let i = 0; i < 200; i++) {
    const cards = shuffle(fullDeck(), random).slice(0, 1 + (i % 13));
    const used = plan(cards, DEFAULT_SETTINGS).flatMap((g) => g.cards);
    expect(used.sort()).toEqual([...cards].sort());
  }
});

// (arena throws on any move the rules refuse.)
// (Strong against normal is too close to call in a few hands: it was
// measured over many when it was written. Here, both must beat easy.)
for (const [level, hands] of [["normal", 200], ["strong", 60]] as const)
  it(`${level} beats easy with the same cards`, () => {
    const t = duel(bigTwo, DEFAULT_SETTINGS, BOTS[level], BOTS.easy, hands, 1);
    expect(t.mean).toBeGreaterThan(1.5 * t.error);
  }, 60_000);

it("plays legally under the other house rules too", () => {
  const other = { straights: "ace", flushes: "rank", lead: "threeOfDiamonds", passing: "out", multiply: false, topCard: false } as const;
  expect(arena(bigTwo, other, BOTS.strong, BOTS.normal, 12, 3).hands).toBe(12);
}, 60_000);
