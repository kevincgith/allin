import { describe, expect, it } from "vitest";
import { parseCard, parseCards } from "../../cards/card";
import { seededRandom } from "../../cards/deck";
import { arena } from "../arena";
import { player, weigh } from "./advice";
import { blackjack, type Move, type Settings, type State, total } from "./game";

const SET: Settings = { softHit: false, chips: 1000 };
const rules = blackjack(1);
// A hand with these cards to come: yours two, the dealer's two, then the rest.
const deal = (cards: string, chips = 1000) => {
  const { state } = rules.start({ ...SET, chips }, seededRandom(1));
  return { ...state, shoe: [...state.shoe, ...parseCards(cards).reverse()] };
};
const play = (state: State, ...moves: Move[]): State =>
  moves.reduce((s, m) => {
    const r = rules.play(s, 0, m, () => 0);
    if (!r.ok) throw new Error(`${r.why} ${JSON.stringify(m)}`);
    return r.state;
  }, state);
const bet: Move = { t: "bet", n: 100 };

it("counts aces as 11 while it can", () => {
  expect(["AS KD", "AS AD", "AS 6D KC", "TS 6D AC AH", "TS 6D KC"].map((s) => total(parseCards(s)).n)).toEqual([21, 12, 17, 18, 26]);
  expect(total(parseCards("AS 6D")).soft).toBe(true);
});

describe("paying", () => {
  const end = (cards: string, ...moves: Move[]) => {
    const s = play(deal(cards), bet, ...moves);
    return [s.phase, s.result?.hands[0]!.map((h) => h.outcome).join(), s.chips[0]];
  };
  it("a blackjack 3 to 2, at once", () => expect(end("AS KD 9C 7H")).toEqual(["over", "blackjack", 1150]));
  it("nothing for two blackjacks", () => expect(end("AS KD KC AH")).toEqual(["over", "push", 1000]));
  it("the dealer's blackjack before anyone plays", () => expect(end("TS TD KC AH")).toEqual(["over", "lose", 900]));
  it("a win when the dealer goes over", () => expect(end("TS 3D 6C TH TD", { t: "stand" })).toEqual(["over", "win", 1100]));
  it("nothing more once you're over", () => expect(end("TS 6D 6C TH KD 5C", { t: "hit" })).toEqual(["over", "bust", 900]));
  it("a double", () => expect(end("5S 6D 6C TH 9D 2C", { t: "double" })).toEqual(["over", "win", 1200]));
  it("a split, each on its own", () => {
    const s = play(deal("8S 8D 6C TH 3D TC TH 2C"), bet, { t: "split" });
    expect(s.seats[0]!.hands.map((h) => total(h.cards).n)).toEqual([11, 18]);
    const e = play(s, { t: "double" }, { t: "stand" });
    expect([e.chips[0], e.dealer.length]).toEqual([1200, 3]); // (the double wins, 18 is a tie)
  });
  it("split aces with one card each, and 21 is no blackjack", () => {
    const s = play(deal("AS AD 6C TH KD 5C TC"), bet, { t: "split" });
    expect([s.phase, s.chips[0]]).toEqual(["over", 1200]);
  });
  it("insurance 2 to 1", () => {
    const s = play(deal("TS 9D AC KH"), bet);
    expect([s.phase, rules.viewFor(s, 0).dealer]).toEqual(["insure", [parseCard("AC")]]);
    expect(play(s, { t: "insure", yes: true }).chips[0]).toBe(1000);
    expect(play(s, { t: "insure", yes: false }).chips[0]).toBe(900);
    expect(play(deal("TS 9D AC 7H"), bet, { t: "insure", yes: true }, { t: "stand" }).chips[0]).toBe(1050);
  });
});

it("never shows the dealer's second card early, nor lets you bet what you lack", () => {
  const s = play(deal("TS 6D 6C TH", 150), bet);
  expect(rules.viewFor(s, 0)).toMatchObject({ dealer: [parseCard("6C")], can: { double: false, split: false } });
  expect(rules.viewFor(s, 0)).not.toHaveProperty("shoe");
  expect(rules.play(s, 0, { t: "double" }, () => 0)).toEqual({ ok: false, why: "cannotDouble" });
  for (const n of [0, 5, 10.5, 151, -10, Number.NaN]) expect(rules.play(deal("", 150), 0, { t: "bet", n }, () => 0)).toEqual({ ok: false, why: "badBet" });
});

// The well-known chart for six decks, dealer standing on every 17
// (wizardofodds.com/games/blackjack/strategy/4-decks). Its closest calls, such
// as A 2 against a 5, are left out: an endless shoe tips them the other way.
it("knows the book", () => {
  const says = (cards: string, up: string, soft = false) => {
    const c = parseCards(cards);
    return weigh(c, parseCard(up), { double: c.length === 2, split: c.length === 2 && total(c.slice(0, 1)).n === total(c.slice(1)).n }, soft)[0]![0];
  };
  for (const [cards, ups, play] of [
    ["TS 6D", "2C 3C 4C 5C 6C", "stand"], ["TS 6D", "7C 8C 9C TC AC", "hit"], ["TS 2D", "2C 3C 7C", "hit"], ["TS 2D", "4C 5C 6C", "stand"],
    ["6S 5D", "2C 6C TC", "double"], ["6S 5D", "AC", "hit"], ["6S 4D", "9C", "double"], ["6S 4D", "TC AC", "hit"], ["6S 3D", "3C 6C", "double"], ["6S 3D", "2C 7C", "hit"],
    ["AS 7D", "2C 7C 8C", "stand"], ["AS 7D", "3C 6C", "double"], ["AS 7D", "9C TC AC", "hit"], ["AS 6D", "2C", "hit"], ["AS 2D", "6C", "double"], ["AS 8D", "6C", "stand"],
    ["8S 8D", "2C 9C TC AC", "split"], ["AS AD", "2C TC AC", "split"], ["TS KD", "5C 6C", "stand"], ["9S 9D", "7C TC AC", "stand"], ["9S 9D", "6C 8C 9C", "split"],
    ["5S 5D", "6C", "double"], ["4S 4D", "5C 6C", "split"], ["4S 4D", "4C", "hit"], ["6S 6D", "6C", "split"], ["6S 6D", "7C", "hit"], ["7S 7D", "7C", "split"], ["7S 7D", "8C", "hit"],
  ] as const) for (const up of ups.split(" ")) expect(says(cards, up), `${cards} against ${up}`).toBe(play);
  expect(says("6S 5D", "AC", true)).toBe("double");
});

it("gives the house the small edge it should, against the best play", () => {
  // Known to be a little under half a per cent.
  const t = arena(rules, { ...SET, chips: 10_000 }, player, player, 250_000, 5);
  expect(t.error).toBeLessThan(0.3);
  expect(Math.abs(t.mean + 0.45)).toBeLessThan(3 * t.error);
}, 60_000);
