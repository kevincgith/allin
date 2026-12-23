import { expect, it } from "vitest";
import { parseCards } from "../../cards/card";
import { seededRandom } from "../../cards/deck";
import { advise } from "./advice";
import { holdem, type View } from "./game";

const random = seededRandom(7);
const at = (own: string, board: string, bets: number[], chips = 5000): View => {
  const v = holdem.viewFor(holdem.start({ blind: 100, chips: 10_000 }, random).state, 0);
  const cards = parseCards(board);
  const top = Math.max(...bets);
  return {
    ...v, hole: [parseCards(own), null, null, null], board: cards, street: cards.length ? cards.length - 2 : 0, bets, put: [300, 300, 300, 0],
    folded: [false, false, true, true], raises: [0, bets[1]! ? 1 : 0, 0, 0], turn: 0, chips: [chips, 5000, 0, 9700], can: { raise: true, least: Math.max(100, top * 2), most: chips + bets[0]! },
  };
};

it("raises with the best hand, folds with nothing to a big bet, and never folds for free", () => {
  const best = advise(at("AS AH", "AD AC 7H", [0, 200, 0, 0]), random);
  expect(best.win).toBeGreaterThan(0.95);
  expect(best.move.t).toBe("raise");
  expect(advise(at("7D 2C", "AS KS QH JD 3C", [0, 900, 0, 0]), random).move).toEqual({ t: "fold" });
  expect(advise(at("7D 2C", "AS KS QH JD 3C", [0, 0, 0, 0]), random).move).toEqual({ t: "call" });
});

it("only advises what the rules allow, in every spot of whole hands", () => {
  for (let i = 0; i < 25; i++) {
    let s = holdem.start({ blind: 100, chips: 10_000 }, random).state;
    for (let seat = holdem.toAct(s); seat !== null; seat = holdem.toAct(s)) {
      const { win, move } = advise(holdem.viewFor(s, seat), random);
      expect(win).toBeGreaterThanOrEqual(0);
      expect(win).toBeLessThanOrEqual(1);
      const done = holdem.play(s, seat, move, random);
      if (!done.ok) throw new Error(`${JSON.stringify(move)} ${done.why}`);
      s = done.state;
    }
  }
});
