import { describe, expect, it } from "vitest";
import { parseCards } from "../../cards/card";
import { seededRandom } from "../../cards/deck";
import { holdem, type Move, share, type State } from "./game";

const deal = (hole: string[], board: string, chips = [1000, 1000, 1000, 1000]): State => {
  const { state } = holdem.start({ blind: 20, chips: 1000 }, () => 0.8); // the button: seat 3
  return { ...state, hole: hole.map(parseCards), board: parseCards(board), chips: chips.map((n, i) => n - state.bets[i]!) };
};
const play = (s: State, ...moves: Move[]): State =>
  moves.reduce((s, m) => {
    const r = holdem.play(s, s.turn!, m, () => 0);
    if (!r.ok) throw new Error(`${r.why} ${JSON.stringify(m)}`);
    return r.state;
  }, s);
const call: Move = { t: "call" };
const fold: Move = { t: "fold" };
const to = (n: number): Move => ({ t: "raise", to: n });
const HOLE = ["AS AD", "KS KD", "7C 2D", "QS JS"];
const BOARD = "3H 8C 9D 4H TS";

it("takes turns from left of the blinds, then of the button, with the big blind last to speak", () => {
  let s = deal(HOLE, BOARD);
  expect([s.button, s.bets, s.turn]).toEqual([3, [10, 20, 0, 0], 2]);
  s = play(s, call, call, call);
  expect([s.street, s.turn]).toEqual([0, 1]); // the big blind may still raise
  s = play(s, call);
  expect([s.street, s.turn, s.put]).toEqual([1, 0, [20, 20, 20, 20]]);
  expect(holdem.viewFor(s, 2)).toMatchObject({ board: parseCards("3H 8C 9D"), hole: [null, null, parseCards("7C 2D"), null] });
  s = play(s, call, call, call, call, call, call, call, call, call, call, call, call);
  // Q J makes a straight with 8 9 10.
  expect(s.result).toMatchObject({ pots: [{ size: 80, winners: [3] }], deltas: [-20, -20, -20, 60], shown: [true, true, true, true] });
});

it("ends without a showdown when all but one fold, and shows nothing", () => {
  const s = play(deal(HOLE, BOARD), to(60), fold, fold, fold);
  expect(s.result).toMatchObject({ deltas: [-10, -20, 30, 0], shown: [false, false, false, false] });
  expect(holdem.viewFor(s, 0).hole[2]).toBeNull();
  expect(holdem.viewFor(s, 0).board).toEqual([]);
  expect(s.chips.reduce((a, b) => a + b, 0)).toBe(4000);
});

it("holds raises to the last one's size, and a short all-in reopens nothing", () => {
  const s = play(deal(HOLE, BOARD, [1000, 1000, 1000, 130]), to(100));
  expect(holdem.viewFor(s, 3).can).toEqual({ raise: true, least: 130, most: 130 });
  expect(holdem.play(play(deal(HOLE, BOARD), to(100)), 3, to(170), () => 0)).toEqual({ ok: false, why: "badRaise" });
  const t = play(s, to(130), call, call);
  expect([t.turn, holdem.viewFor(t, 2).can.raise]).toEqual([2, false]);
  expect(play(t, call).street).toBe(1);
  // Someone yet to act may raise over it, by a full step.
  expect(holdem.viewFor(play(s, to(130)), 0).can.least).toBe(210);
});

it("deals out the rest once nobody can bet, and returns what wasn't matched", () => {
  const s = play(deal(["AS AD", "KS KD", "7C 2D", "QS JS"], "3H 8C 9D 4H 2S", [1000, 300, 1000, 1000]), fold, fold, to(1000), call);
  expect(s.result).toMatchObject({ pots: [{ size: 600, winners: [0] }], deltas: [300, -300, 0, 0] });
  expect(s.chips).toEqual([1300, 0, 1000, 1000]);
});

describe("sharing the pots", () => {
  it("each layer to the best of those in it", () => {
    expect(share([100, 300, 600, 600], [false, false, false, false], [9, 7, 5, 3], 3)).toEqual({ pots: [{ size: 400, winners: [0] }, { size: 600, winners: [1] }, { size: 600, winners: [2] }], won: [400, 600, 600, 0] });
  });
  it("counts what the folded put in, even over the top", () => {
    expect(share([100, 50, 200, 100], [false, true, true, false], [2, 0, 0, 1], 3).won).toEqual([450, 0, 0, 0]);
  });
  it("splits ties, the odd chip going left of the button", () => {
    expect(share([25, 25, 25, 0], [false, false, true, true], [5, 5, 0, 0], 0).won).toEqual([37, 38, 0, 0]);
  });
});

it("never makes or loses a chip, whatever anyone does", () => {
  const random = seededRandom(9);
  let { state } = holdem.start({ blind: 20, chips: 700 }, random);
  for (let hand = 0; hand < 3000; hand++) {
    const sum = () => state.chips.reduce((a, b) => a + b, 0) + (state.result ? 0 : [...state.bets, ...state.put].reduce((a, b) => a + b, 0));
    const before = sum();
    for (let n = 0; state.turn !== null; n++) {
      if (n > 200) throw new Error("never ends");
      const { can } = holdem.viewFor(state, state.turn);
      const x = random();
      state = play(state, can.raise && x < 0.3 ? to(x < 0.05 ? can.most : Math.min(can.most, can.least + Math.floor(random() * 200))) : x > 0.85 ? fold : call);
      expect(sum()).toBe(before);
    }
    expect(state.chips.every((n) => n >= 0) && state.result!.deltas.reduce((a, b) => a + b, 0) === 0).toBe(true);
    state = holdem.next(state, random).state;
  }
});
