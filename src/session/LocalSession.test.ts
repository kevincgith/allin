import { seededRandom } from "@allin/shared/cards/deck";
import { blackjack, type State } from "@allin/shared/games/blackjack/game";
import { expect, it } from "vitest";
import { LocalSession } from "./LocalSession";

it("never deals you in, or tops you up, while you're out of chips", () => {
  const rules = blackjack(1);
  const { state } = rules.start({ softHit: false, chips: 10 }, seededRandom(1));
  let kept: State = { ...state, phase: "over", chips: [0], result: { hands: [[]], insurance: [0], deltas: [-10] } };
  let purse = 0;
  const session = new LocalSession({
    rules, state: kept, seat: 0, think: async () => ({ t: "stand" as const }), pause: () => 0, random: seededRandom(1), onChange: (s: State) => (kept = s),
    ready: (s) => (purse < 10 ? null : { ...s, chips: [purse] }),
  });
  session.nextHand();
  expect([kept.phase, kept.chips]).toEqual(["over", [0]]);
  purse = 10_000;
  session.nextHand();
  expect([kept.phase, kept.chips]).toEqual(["bet", [10_000]]);
});
