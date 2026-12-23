import { describe, expect, it } from "vitest";
import { parseCards } from "../../cards/card";
import { seededRandom } from "../../cards/deck";
import { arena, duel } from "../arena";
import * as niu from "../niuniu";
import { niuniu, read as readNiu } from "../niuniu/hands";
import * as sam from "../samgong";
import { samgong, read as readSam } from "../samgong/hands";
import { type Settings, settle } from "./game";

const SET: Settings = { bidding: true, base: 20, chips: 10_000 };
const h = (s: string) => parseCards(s);
const rising = (kind: typeof niuniu, hands: string[]) => hands.slice(1).forEach((b, i) => expect(kind.strength(h(b)), `${b} over ${hands[i]}`).toBeGreaterThan(kind.strength(h(hands[i]!))));

it("ranks 三公's hands", () => {
  rising(samgong, ["2D 8C TS", "4S 6D KC", "TD QC KS", "5D 7H 9C", "5H 7D 9S", "9H TD 2C", "KD 9C 2S", "TH 9D TC", "KS 9H TS", "KC QD 9S", "JD QC KS", "AD AC AH", "KD KC KH", "3D 3C 3H"]);
  expect(readSam(h("9D 9C 9H"))).toMatchObject({ type: "triple" });
  expect(["3D 3C 3H", "2D 2C 2H", "KD QC JH", "KD 9C TH", "3D 4C TH", "3D 3C TH"].map((x) => samgong.times(h(x)))).toEqual([5, 4, 3, 2, 2, 1]);
});

it("ranks 牛牛's hands and finds the bull", () => {
  rising(niuniu, ["AD 3C 4H 8S TD", "AD 3C 4H 8S KD", "TD QC KH JS AD", "TD QC KH 4S 5D", "2D 3C 5H 4S 6D", "AD 9C KH QS TD", "2D 2C 2H 2S 9D", "3D 3C 3H 3S 4D", "JD JC QH KS KD", "AD 2C 2H 4S AC"]);
  expect(readNiu(h("TD 4S QC 5D KH"))).toEqual({ type: "bull", bull: 9, cards: h("TD QC KH 4S 5D") });
  expect(readNiu(h("AD 2C 3H 3S AC")).type).toBe("small");
  expect(readNiu(h("AD 2C 3H 4S AC")).type).not.toBe("small");
  expect(["AD 3C 4H 8S TD", "TD QC KH 4S 3D", "TD QC KH 4S 4D", "TD QC KH JS TC"].map((x) => niuniu.times(h(x)))).toEqual([1, 1, 2, 3]);
});

describe("settling", () => {
  const hands = ["KD 9C 2S", "KC QD 9S", "2D 8C TS", "JD QC KS"].map(h); // 1, 9 (x2), 0, 三公 (x3)
  it("compares each with the banker alone", () => {
    expect(settle(samgong, { hands, chips: Array(4).fill(10_000), stakes: [null, 1, 5, 2], times: 3, settings: SET }, 0)).toEqual({
      wins: [0, 1, -1, 1], times: [1, 2, 1, 3], deltas: [-120 + 300 - 360, 120, -300, 360],
    });
  });
  it("takes and pays no more than there is", () => {
    const { deltas } = settle(samgong, { hands, chips: [100, 5000, 50, 5000], stakes: [null, 1, 5, 2], times: 3, settings: SET }, 0);
    expect(deltas).toEqual([-99, 37, -50, 112]);
  });
});

it("hides what's private till it's time", () => {
  let { state } = sam.rules.start(SET, seededRandom(1));
  const go = (seat: number, move: Parameters<typeof sam.rules.play>[2]) => {
    const r = sam.rules.play(state, seat, move, seededRandom(4));
    if (!r.ok) throw new Error(r.why);
    state = r.state;
    return r.events;
  };
  go(1, { t: "bid", n: 2 });
  expect(sam.rules.viewFor(state, 0)).toMatchObject({ bids: [null, null, null, null], ready: [false, true, false, false], hands: null });
  expect(sam.rules.viewFor(state, 0).cards).toHaveLength(2);
  go(0, { t: "bid", n: 0 }); go(2, { t: "bid", n: 1 });
  expect(go(3, { t: "bid", n: 0 })).toContainEqual({ t: "banker", seat: 1 });
  expect(state).toMatchObject({ banker: 1, times: 2, phase: "stake" });
  expect(sam.rules.play(state, 1, { t: "stake", n: 1 }, seededRandom(1)).ok).toBe(false);
  expect(sam.rules.play(state, 0, { t: "stake", n: 4 }, seededRandom(1))).toEqual({ ok: false, why: "notOffered" });
  go(0, { t: "stake", n: 5 }); go(2, { t: "stake", n: 1 });
  expect(sam.rules.viewFor(state, 2).stakes).toEqual([null, null, 1, null]);
  go(3, { t: "stake", n: 1 });
  expect(state.result!.deltas.reduce((a, b) => a + b, 0)).toBe(0);
  expect(sam.rules.viewFor(state, 0).hands).toHaveLength(4);
});

it("keeps every chip on the table, whoever's banker", () => {
  for (const bidding of [true, false]) expect(arena(niu.rules, { ...SET, bidding }, niu.BOTS.normal, niu.BOTS.easy, 200, 2).hands).toBe(200);
});

for (const [name, g] of [["三公", sam], ["牛牛", niu]] as const) {
  for (const [level, below] of [["normal", "easy"], ["strong", "normal"]] as const)
    it(`${name}: ${level} beats ${below} with the same cards`, () => {
      const t = duel(g.rules, SET, g.BOTS[level], g.BOTS[below], 5000, 1);
      expect(t.mean).toBeGreaterThan(3 * t.error);
    }, 60_000);
}
