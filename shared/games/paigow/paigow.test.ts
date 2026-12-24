import { expect, it } from "vitest";
import { seededRandom, shuffle } from "../../cards/deck";
import { arena, duel } from "../arena";
import { BOTS, chances } from "./bots";
import { firstDealt, type Move, paigow, type Settings, type State } from "./game";
import { against, type Pair, splitOf, splits, strength, worth } from "./hands";
import { allTiles, countOf, idOf, KINDS, tiles, TILES } from "./tiles";

const SET: Settings = { small: false, base: 20, chips: 10_000 };
const two = (s: string) => tiles(s) as unknown as Pair;
const s = (names: string) => strength(...two(names));

it("has the 32 tiles", () => {
  expect(TILES).toBe(32);
  expect(KINDS.filter((k) => k.pips.length === 2)).toHaveLength(15);
  expect(allTiles().reduce((n, t) => n + countOf(t), 0)).toBe(227);
  for (const [name, n] of [["heaven", 12], ["earth", 2], ["man", 8], ["goose", 4], ["plum", 10], ["long", 6], ["bench", 4], ["axe", 11], ["screen", 10], ["tall7", 7], ["hammer", 6], ["six", 6], ["three", 3]] as const) expect(countOf(tiles(name)[0]!), name).toBe(n);
  for (const [name, n] of [["nine", 9], ["eight", 8], ["seven", 7], ["five", 5]] as const) expect(tiles(`${name} ${name}`).map(countOf)).toEqual([n, n]);
});

it("ranks every pair and named hand, top to bottom", () => {
  const down = ["six three", ...["heaven", "earth", "man", "goose", "plum", "long", "bench", "axe", "screen", "tall7", "hammer", "nine", "eight", "seven", "five"].map((k) => `${k} ${k}`), "heaven nine", "earth nine", "heaven eight", "earth eight", "heaven seven", "earth seven", "man axe"];
  for (let i = 1; i < down.length; i++) expect(s(down[i - 1]!), `${down[i - 1]} over ${down[i]}`).toBeGreaterThan(s(down[i]!));
  expect(s("heaven man")).toBe(s("heaven eight")); // 人 is an eight too
  expect(s("earth tall7")).toBe(s("earth seven"));
  expect(worth(two("heaven earth"))).toMatchObject({ type: "points", points: 4 });
  // Nothing on points beats a named hand.
  for (let a = 0; a < TILES; a++) for (let b = 0; b < TILES; b++) if (a !== b) {
    const w = worth([a, b]);
    if (w.type === "points") expect(w.strength).toBeLessThan(s("earth eight"));
    expect(w).toEqual(worth([b, a]));
  }
});

it("counts points by the last digit, 3 or 6 as it suits, and settles ties by the higher tile", () => {
  const p = (names: string) => worth(two(names)).points;
  expect([p("axe hammer"), p("plum screen"), p("man nine"), p("bench five"), p("goose five")]).toEqual([7, 0, 7, 9, 9]);
  expect([p("six bench"), p("three bench"), p("three hammer"), p("six five"), p("three plum")]).toEqual([7, 7, 9, 8, 6]);
  expect(s("goose five")).toBeGreaterThan(s("bench five"));
  expect(s("nine plum")).toBeGreaterThan(s("bench five"));
  expect(s("plum screen")).toBe(s("goose hammer")); // nought is nought
});

it("splits four tiles three ways, the lower hand first, and gives the banker ties", () => {
  const all = splits(tiles("heaven nine man long"));
  expect(all).toHaveLength(3);
  for (const x of all) expect(strength(...x.low)).toBeLessThanOrEqual(strength(...x.high));
  const mine = splitOf(two("heaven nine"), two("long man"));
  expect(mine.high.map(idOf)).toEqual(["heaven", "nine"]);
  expect(against(mine, mine)).toEqual({ low: -1, high: -1, all: -1 });
  expect(against(mine, splitOf(two("plum screen"), two("earth nine"))).all).toBe(1);
  expect(against(mine, splitOf(two("long man"), two("earth nine"))).all).toBe(0);
});

it("goes from stakes to dice to tiles to pay, hiding what's private", () => {
  let { state } = paigow.start(SET, seededRandom(3));
  state = { ...state, banker: 2 };
  const go = (seat: number, move: Move) => {
    const r = paigow.play(state, seat, move, seededRandom(4));
    if (!r.ok) throw new Error(r.why);
    state = r.state;
    return r.events.map((e) => e.t);
  };
  expect(paigow.play(state, 2, { t: "stake", n: 1 }, seededRandom(1)).ok).toBe(false);
  expect(paigow.play(state, 0, { t: "stake", n: 4 }, seededRandom(1))).toEqual({ ok: false, why: "notOffered" });
  go(3, { t: "stake", n: 5 });
  expect(paigow.viewFor(state, 0)).toMatchObject({ bets: [null, null, null, null], ready: [false, false, false, true], tiles: [], dice: null });
  go(0, { t: "stake", n: 2 });
  expect(go(1, { t: "stake", n: 1 })).toEqual(["ready", "rolled"]);
  expect(new Set(state.hands.flat()).size).toBe(16);
  const set = (seat: number): Move => ({ t: "set", ...splits(state.hands[seat]!)[0]! });
  expect(paigow.play(state, 0, set(1), seededRandom(1))).toEqual({ ok: false, why: "notYours" });
  go(1, set(1));
  const seen = paigow.viewFor(state, 0);
  expect(seen).toMatchObject({ hands: null, sets: null, mine: null, ready: [false, true, false, false], bets: [2, 1, null, 5] });
  expect(seen.tiles).toEqual(state.hands[0]);
  go(0, set(0)); go(2, set(2));
  expect(go(3, set(3))).toEqual(["placed", "over"]);
  expect(state.result!.deltas.reduce((a, b) => a + b, 0)).toBe(0);
  expect(Math.abs(state.result!.deltas[3]!) % 100).toBe(0);
  expect(paigow.viewFor(state, 0).sets).toHaveLength(4);
  expect(paigow.next(state, seededRandom(1)).state).toMatchObject({ banker: 3, hands: [], phase: "stake" });
});

it("counts the dice round from the banker", () => {
  expect([[1, 1, 1], [1, 1, 2], [1, 1, 3], [2, 2, 2], [6, 6, 5]].map((d) => firstDealt(0, d))).toEqual([2, 3, 0, 1, 0]);
});

it("keeps every chip on the table, both ways of playing", () => {
  for (const small of [false, true]) {
    let { state }: { state: State } = paigow.start({ ...SET, small }, seededRandom(5));
    const random = seededRandom(6);
    for (let h = 0; h < 60; h++) {
      for (let seat = paigow.toAct(state); seat !== null; seat = paigow.toAct(state)) {
        const r = paigow.play(state, seat, BOTS.normal(paigow.viewFor(state, seat), random), random);
        if (!r.ok) throw new Error(r.why);
        state = r.state;
      }
      expect(state.chips.reduce((a, b) => a + b, 0)).toBe(40_000);
      state = paigow.next(state, random).state;
    }
  }
});

it("finds the split that wins most", () => {
  const best = (names: string, banker = false) => chances(tiles(names), banker)[0]!.split;
  // A strong hand is shared out when the other would be hopeless...
  expect(chances(tiles("heaven heaven earth nine"), false)[0]!.win).toBeGreaterThan(0.5);
  // ...and two pairs stay two pairs.
  expect(splitOf(...([best("man man long long").low, best("man man long long").high] as const)).high.map(idOf)).toEqual(["man", "man"]);
  for (let i = 0; i < 20; i++) for (const c of chances(shuffle(allTiles(), seededRandom(i)).slice(0, 4), true)) expect(c.win + c.lose).toBeLessThanOrEqual(1);
});

it("plays through with every level", () => {
  expect(arena(paigow, SET, BOTS.strong, BOTS.easy, 40, 2).hands).toBe(40);
});
for (const [level, below, hands] of [["normal", "easy", 6000], ["strong", "normal", 4000]] as const)
  it(`${level} beats ${below} with the same tiles`, () => {
    const d = duel(paigow, SET, BOTS[level], BOTS[below], hands, 1);
    expect(d.mean, JSON.stringify(d)).toBeGreaterThan(3 * d.error);
  }, 60_000);
