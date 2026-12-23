import { describe, expect, it } from "vitest";
import { parseCards } from "../../cards/card";
import { fullDeck, seededRandom, shuffle } from "../../cards/deck";
import { pokerValue } from "../../cards/poker";
import { DEFAULT_SETTINGS, type Laid, settle, thirteen } from "./game";
import { arrange, inOrder, type Rows, special } from "./hands";

const rows = (f: string, m: string, b: string) => [f, m, b].map(parseCards) as Rows;
const laid = (f: string, m: string, b: string): Laid => ({ rows: rows(f, m, b), special: null });
const plain = { gun: false, homeRun: false, specials: true };

// pagat.com's worked example (its cards, suits filled in), and its totals.
describe("settling", () => {
  const A = laid("6D 6C 6H", "4D 4C 4H 9S 9D", "KD KC KH 8S 8D");
  const B = laid("QD QC 7H", "JD JC JH 2S 2D", "5D 5C 5H 5S AD");
  const low = laid("2C 3C 5C", "7C 8C TD QH KS", "AC AH 3D 4S 9C");
  it("pays extra for strong hands, to whoever wins the row", () => {
    // A wins 3 in front; B wins 2 in the middle and 4 at the back.
    expect(settle([A, B, low, low], plain).rows[0]).toEqual([3 + 3 + 3, -2 + 2 + 2, -4 + 1 + 1]);
    expect(settle([A, B, A, A], plain).deltas).toEqual([-3, 9, -3, -3]);
  });
  it("doubles a sweep, and again for all three", () => {
    const on = settle([B, low, low, low], { ...plain, gun: true });
    expect([on.deltas[0], on.guns.length, on.homeRun]).toEqual([3 * 2 * (1 + 2 + 4), 3, null]);
    expect(settle([B, low, low, low], { ...plain, gun: true, homeRun: true })).toMatchObject({ homeRun: 0, deltas: [84, -28, -28, -28] });
  });
  it("pays special hands whatever the rows, the higher over the lower", () => {
    const [pairs, dragon] = [{ ...low, special: "sixPairs" as const }, { ...low, special: "dragon" as const }];
    expect(settle([pairs, dragon, low, low], plain).deltas).toEqual([-13 + 3 + 3, 39, -16, -16]);
    expect(settle([pairs, pairs, low, low], plain).deltas).toEqual([6, 6, -6, -6]);
  });
});

it("knows the special hands", () => {
  const is = (s: string) => special(parseCards(s))?.kind ?? null;
  expect(is("AD 2C 3H 4S 5D 6C 7H 8S 9D TC JH QS KD")).toBe("dragon");
  expect(is("2D 2C 4H 4S 6D 6C 8H 8S TD TC QH QS KD")).toBe("sixPairs");
  expect(is("2D 2C 2H 2S 6D 6C 8H 8S TD TC QH QS KD")).toBe("sixPairs");
  expect(is("2D 5D 9D 3C 4C 8C JC KC 2H 6H 7H TH AH")).toBe("threeFlushes");
  expect(is("2D 5D 9D 3C 4C 8C JC KC 2C 6C 7C TC AC")).toBe("threeFlushes");
  expect(is("AD 2C 3H 3S 4D 5C 6H 7S TD JC QH KS AC")).toBe("threeStraights");
  expect(is("QD KC AH AS 2D 3C 4H 5S 6D 7C 8H 9S TC")).toBe("threeStraights");
  expect(is("2D 2C 4H 4S 6D 6C 8H 8S TD TC QH KS AD")).toBe(null);
  const s = special(parseCards("AD 2C 3H 3S 4D 5C 6H 7S TD JC QH KS AC"))!;
  expect(s.rows.map((r) => r.length)).toEqual([3, 5, 5]);
  expect(new Set(s.rows.flat()).size).toBe(13);
});

it("finds the best arrangement there is", () => {
  const random = seededRandom(5);
  const score = (row: number, v: number) => Math.log(v + 1) * [1, 1.3, 1.1][row]!;
  for (let i = 0; i < 6; i++) {
    const hand = shuffle(fullDeck(), random).slice(0, 13);
    const best = arrange(hand, score, 5);
    expect(best.every((w) => inOrder(w.rows) && new Set(w.rows.flat()).size === 13)).toBe(true);
    // No random arrangement does better.
    for (let k = 0; k < 4000; k++) {
      const c = shuffle(hand, random);
      const r: Rows = [c.slice(0, 3), c.slice(3, 8), c.slice(8)];
      if (inOrder(r)) expect(r.reduce((t, x, j) => t + score(j, pokerValue(x)), 0)).toBeLessThanOrEqual(best[0]!.score + 1e-9);
    }
  }
});

it("takes everyone's rows in any order, and shows them only once all are down", () => {
  let { state } = thirteen.start(DEFAULT_SETTINGS, seededRandom(2));
  const down = (seat: number) => {
    const r = thirteen.play(state, seat, { t: "set", rows: arrange(state.hands[seat]!, (_, v) => v, 1)[0]!.rows }, () => 0);
    if (!r.ok) throw new Error(r.why);
    state = r.state;
  };
  const h = state.hands[0]!;
  expect(thirteen.play(state, 0, { t: "set", rows: [state.hands[1]!.slice(0, 3), h.slice(3, 8), h.slice(8)] }, () => 0)).toEqual({ ok: false, why: "notYours" });
  const w = arrange(h, (_, v) => v, 1)[0]!.rows;
  if (pokerValue(w[1]) !== pokerValue(w[2])) expect(thirteen.play(state, 0, { t: "set", rows: [w[0], w[2], w[1]] }, () => 0)).toEqual({ ok: false, why: "outOfOrder" });
  down(0); down(2); down(3);
  expect(thirteen.viewFor(state, 1)).toMatchObject({ laid: null, mine: null, ready: [true, false, true, true] });
  expect(JSON.stringify(thirteen.viewFor(state, 1))).not.toContain(JSON.stringify(state.hands[0]));
  expect(thirteen.play(state, 0, { t: "special" }, () => 0)).toEqual({ ok: false, why: "alreadyLaid" });
  down(1);
  expect(state.result!.deltas.reduce((a, b) => a + b, 0)).toBe(0);
  expect(thirteen.viewFor(state, 1).laid).toHaveLength(4);
});
