import { expect, it } from "vitest";
import { deckWithJokers, seededRandom, shuffle } from "../../cards/deck";
import { arena } from "../arena";
import { BOTS, plan } from "./bots";
import { DEFAULT_SETTINGS, doudizhu } from "./game";
import { cardsFor, count, readings } from "./hands";

it("plans a hand into real groups, using every card once", () => {
  const random = seededRandom(4);
  for (let i = 0; i < 500; i++) {
    const cards = shuffle(deckWithJokers(), random).slice(0, 1 + (i % 20));
    const groups = plan(count(cards));
    expect(groups.reduce((t, g) => t.map((k, p) => k + g.used[p]!), Array(15).fill(0))).toEqual(count(cards));
    for (const g of groups) expect(readings(cardsFor(g, cards)).some((h) => h.kind === g.kind && h.power === g.power && h.len === g.len), g.kind).toBe(true);
  }
});

it("each level beats the one below", () => {
  const play = (a: keyof typeof BOTS, b: keyof typeof BOTS, n: number) => arena(doudizhu, DEFAULT_SETTINGS, BOTS[a], BOTS[b], n, 1);
  const normal = play("normal", "easy", 400);
  expect(normal.mean).toBeGreaterThan(3 * normal.error);
  expect(play("strong", "normal", 150).mean).toBeGreaterThan(0);
}, 60_000);
