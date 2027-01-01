import { expect, it } from "vitest";
import { seededRandom } from "../../cards/deck";
import type { Bot } from "../rules";
import { BOTS, ideas, putAway } from "./bots";
import { DEFAULT_SETTINGS, type Move, shengji, sideOf, type View } from "./game";

// Levels won by a pair playing `a` against a pair playing `b`, each deal
// played both ways round.
function match(a: Bot<View, Move>, b: Bot<View, Move>, deals: number, seed: number): { mean: number; error: number } {
  let [sum, squares] = [0, 0];
  for (let h = 0; h < deals; h++) {
    let d = 0;
    for (const side of [0, 1]) {
      const random = seededRandom(seed * 1000 + h);
      let { state } = shengji.start({ ...DEFAULT_SETTINGS, from: h % 12 }, random);
      for (let seat = shengji.toAct(state); seat !== null; seat = shengji.toAct(state)) {
        const r = shengji.play(state, seat, (sideOf(seat) === side ? a : b)(shengji.viewFor(state, seat), random), random);
        if (!r.ok) throw new Error(r.why);
        state = r.state;
      }
      d += state.result!.deltas[side]!;
    }
    sum += d;
    squares += d * d;
  }
  const mean = sum / deals;
  return { mean, error: Math.sqrt((squares / deals - mean * mean) / deals) };
}

it("normal beats easy", () => {
  const m = match(BOTS.normal, BOTS.easy, 120, 1);
  expect(m.mean).toBeGreaterThan(4 * m.error);
}, 60_000);

it("strong beats normal", () => {
  const m = match(BOTS.strong, BOTS.normal, 8, 11);
  expect(m.mean).toBeGreaterThan(m.error);
}, 240_000);

it("only ever hints at what's legal", () => {
  const random = seededRandom(5);
  let { state } = shengji.start(DEFAULT_SETTINGS, random);
  for (let hand = 0; hand < 25; hand++) {
    for (let seat = shengji.toAct(state); seat !== null; seat = shengji.toAct(state)) {
      const v = shengji.viewFor(state, seat);
      if (v.phase === "play") for (const i of ideas(v)) expect(shengji.play(state, seat, { t: "play", cards: i.cards }, random).ok).toBe(true);
      if (v.phase === "bury") expect(shengji.play(state, seat, { t: "bury", cards: putAway(v) }, random).ok).toBe(true);
      const r = shengji.play(state, seat, BOTS.easy(v, random), random);
      if (!r.ok) throw new Error(r.why);
      state = r.state;
    }
    state = shengji.next(state, random).state;
  }
});
