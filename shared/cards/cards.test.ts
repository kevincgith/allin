import { describe, expect, it } from "vitest";
import { card, cardCode, isCard, parseCard, parseCards, RANKS, rankOf, SUITS, suitOf } from "./card";
import { deal, fullDeck, seededRandom, shuffle } from "./deck";

describe("cards", () => {
  it("are 52 different ones, each reading back as itself", () => {
    const made = RANKS.flatMap((r) => SUITS.map((s) => ({ r, s, c: card(r, s) })));
    expect(new Set(made.map((m) => m.c))).toEqual(new Set(fullDeck()));
    for (const { r, s, c } of made) {
      expect([rankOf(c), suitOf(c)]).toEqual([r, s]);
      expect(parseCard(cardCode(c))).toBe(c);
    }
  });

  it("have the codes people expect", () => {
    expect(parseCards("AD 3D TS KS").map(cardCode)).toEqual(["AD", "3D", "TS", "KS"]);
    expect(rankOf(parseCard("TS"))).toBe(10);
    for (const bad of ["", "3", "1D", "3X", "10S", "3d"]) expect(() => parseCard(bad)).toThrow();
  });

  it("are told from what isn't one", () => {
    expect([0, 51].every(isCard)).toBe(true);
    expect([-1, 52, 1.5, NaN, "3", null].some(isCard)).toBe(false);
  });
});

describe("dealing", () => {
  it("gives four seats 13 each, every card once", () => {
    const { hands, rest } = deal(shuffle(fullDeck(), seededRandom(1)), 4, 13);
    expect(hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(rest).toEqual([]);
    expect(hands.flat().sort((a, b) => a - b)).toEqual(fullDeck());
  });

  it("keeps the rest, and refuses to deal more than there is", () => {
    expect(deal(fullDeck(), 6, 2).rest).toHaveLength(40);
    expect(() => deal(fullDeck(), 5, 13)).toThrow();
  });

  it("repeats for the same seed only, and leaves the deck it was given alone", () => {
    const deck = fullDeck();
    expect(shuffle(deck, seededRandom(7))).toEqual(shuffle(deck, seededRandom(7)));
    expect(shuffle(deck, seededRandom(7))).not.toEqual(shuffle(deck, seededRandom(8)));
    expect(deck).toEqual(fullDeck());
  });

  it("shuffles fairly: every card about as often in every place", () => {
    const random = seededRandom(42);
    const rounds = 52_000;
    const seen = Array.from({ length: 52 }, () => new Uint32Array(52));
    for (let i = 0; i < rounds; i++) shuffle(fullDeck(), random).forEach((c, place) => seen[place]![c]!++);
    // Chi-squared over the 52x52 table: 51 x 51 = 2601 degrees of freedom,
    // so about 2601 +/- 72; six deviations either way.
    const expected = rounds / 52;
    const chi = seen.reduce((t, row) => t + row.reduce((u, n) => u + (n - expected) ** 2 / expected, 0), 0);
    expect(Math.abs(chi - 2601)).toBeLessThan(6 * 72);
  });
});
