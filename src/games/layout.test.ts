import { seededRandom } from "@allin/shared/cards/deck";
import { BOTS, chances } from "@allin/shared/games/paigow/bots";
import { paigow } from "@allin/shared/games/paigow/game";
import { splits, strength } from "@allin/shared/games/paigow/hands";
import { tiles } from "@allin/shared/games/paigow/tiles";
import { TILE_RATIO } from "../cards/tileShape";
import { layoutTable as layoutPaiGow, OPEN as PAID } from "./paigow/layout";
import { PUZZLE } from "./paigow/puzzle";
import * as ddz from "@allin/shared/games/doudizhu/game";
import { bigTwo, DEFAULT_SETTINGS } from "@allin/shared/games/bigtwo/game";
import { expect, it } from "vitest";
import { CARD_RATIO } from "../table/place";
import { thirteen, DEFAULT_SETTINGS as THIRTEEN } from "@allin/shared/games/thirteen/game";
import * as sam from "@allin/shared/games/samgong/index";
import * as niu from "@allin/shared/games/niuniu/index";
import { holdem } from "@allin/shared/games/holdem/game";
import { layoutTable as layoutHoldem } from "./holdem/layout";
import { blackjack } from "@allin/shared/games/blackjack/game";
import { layoutTable as layoutBlackjack } from "./blackjack/layout";
import { layoutTable as layoutBank, OPEN } from "./banking/layout";
import { layoutTable as layoutThirteen } from "./thirteen/layout";
import { layoutTable as layoutDouDizhu } from "./doudizhu/layout";
import { layoutTable } from "./bigtwo/layout";
import { BOTS as SJ } from "@allin/shared/games/shengji/bots";
import { DEFAULT_SETTINGS as SHENGJI, shengji, trumpOf } from "@allin/shared/games/shengji/game";
import { layoutTable as layoutShengJi } from "./shengji/layout";
import { roomAbove } from "../table/room";

const SCREENS = { "iPhone SE": [375, 647], "iPhone 15": [393, 759], "Pro Max": [430, 839], "small Android": [360, 640], sideways: [724, 372], iPad: [820, 1180], laptop: [1280, 720] } as const;

const landlord = () => {
  const { state } = ddz.doudizhu.start(ddz.DEFAULT_SETTINGS, seededRandom(1));
  const r = ddz.doudizhu.play({ ...state, turn: 0 }, 0, { t: "bid", n: 3 }, seededRandom(1));
  if (!r.ok) throw new Error(r.why);
  return ddz.doudizhu.viewFor(r.state, 0);
};

it("fits every screen: the whole hand in view, wide enough to tap, clear of the buttons", () => {
  const two = bigTwo.viewFor(bigTwo.start(DEFAULT_SETTINGS, seededRandom(1)).state, 0);
  for (const [name, [W, H]] of Object.entries(SCREENS)) {
    for (const [t, held, all, apart] of [
      [layoutTable(two, W, H, [], "rank", false), 13, 52, 38],
      [layoutDouDizhu(landlord(), W, H, []), 20, 57, 25],
    ] as const) {
      const mine = t.cards.filter((c) => c.tap);
      expect(mine).toHaveLength(held);
      expect(new Set(t.cards.map((c) => c.id)).size, name).toBe(all);
      for (const c of mine) {
        expect(c.x - c.w / 2, name).toBeGreaterThanOrEqual(0);
        expect(c.x + c.w / 2, name).toBeLessThanOrEqual(W);
        expect(c.y + (c.w * CARD_RATIO) / 2, name).toBeLessThanOrEqual(H);
        expect(c.y - (c.w * CARD_RATIO) / 2, name).toBeGreaterThan(t.controls);
      }
      for (const y of new Set(mine.map((c) => c.y))) {
        const xs = mine.filter((c) => c.y === y).map((c) => c.x);
        for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!, name).toBeGreaterThan(apart);
      }
    }
  }
});

it("fits \u5341\u4e09\u5f35's three rows on every screen, clear of the others and the buttons", () => {
  const v = thirteen.viewFor(thirteen.start(THIRTEEN, seededRandom(1)).state, 0);
  for (const [name, [W, H]] of Object.entries(SCREENS)) {
    const t = layoutThirteen({ ...v, ready: [false, true, true, true] }, [v.cards.slice(0, 3), v.cards.slice(3, 8), v.cards.slice(8)], W, H, [], 0);
    const box = (c: { x: number; y: number; w: number }) => ({ l: c.x - c.w / 2, r: c.x + c.w / 2, t: c.y - c.w * 0.7, b: c.y + c.w * 0.7 });
    const mine = t.cards.filter((c) => c.tap).map(box);
    const theirs = t.cards.filter((c) => !c.tap).map(box);
    expect([mine.length, theirs.length]).toEqual([13, 39]);
    for (const a of mine) {
      expect(a.r - a.l, name).toBeGreaterThan(40);
      expect(a.l >= 0 && a.r <= W && a.b <= t.controls - 100, name).toBe(true);
      for (const b of [...theirs, ...mine]) if (a !== b) expect(a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5, name).toBe(false);
    }
    for (const b of theirs) expect(b.l >= 0 && b.b <= t.under, name).toBe(true);
  }
});

it("fits the banker games on every screen, every card clear of everyone else's", () => {
  for (const [size, { rules }] of [[3, sam], [5, niu]] as const) {
    let { state } = rules.start({ bidding: false, base: 20, chips: 10_000 }, seededRandom(1));
    for (let seat = rules.toAct(state); seat !== null; seat = rules.toAct(state)) {
      const r = rules.play(state, seat, { t: "stake", n: 1 }, seededRandom(1));
      if (!r.ok) throw new Error(r.why);
      state = r.state;
    }
    const v = rules.viewFor(state, 0);
    for (const [name, [W, H]] of Object.entries(SCREENS)) {
      const t = layoutBank(v, size, W, H, OPEN.paid, (cards) => ({ cards: [...cards], gap: size === 5 }));
      const own = (id: string) => id.split("-")[0]!.replace(/^m.*/, "m");
      const boxes = t.cards.map((c) => ({ own: own(c.id), l: c.x - c.w / 2, r: c.x + c.w / 2, t: c.y - c.w * 0.7, b: c.y + c.w * 0.7 }));
      expect(boxes).toHaveLength(size * 4);
      for (const a of boxes) {
        expect(a.l >= 0 && a.r <= W && a.b <= t.controls - 100, `${name} ${size}`).toBe(true);
        if (a.own === "m") expect(a.r - a.l, `${name} ${size}`).toBeGreaterThan(44);
        for (const b of boxes) if (a.own !== b.own) expect(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, `${name} ${size}`).toBe(false);
      }
    }
  }
});

it("fits blackjack on every screen, from one hand to four of seven cards", () => {
  const table = blackjack(1);
  const v = table.viewFor(table.start({ softHit: false, chips: 1000 }, seededRandom(1)).state, 0);
  for (const [name, [W, H]] of Object.entries(SCREENS))
    for (const n of [1, 2, 3, 4]) {
      const hands = Array.from({ length: n }, () => ({ cards: [1, 2, 3, 4, 5, 6, 7], bet: 10, done: false, split: n > 1 }));
      const t = layoutBlackjack({ ...v, phase: "over", dealer: [1, 2, 3, 4, 5, 6, 7], seats: [{ bet: 10, insured: null, hands }] }, 0, W, H, 7);
      const boxes = t.cards.map((c) => ({ of: c.id.split("-")[0]!, l: c.x - c.w / 2, r: c.x + c.w / 2, t: c.y - c.w * 0.7, b: c.y + c.w * 0.7 }));
      expect(boxes).toHaveLength(7 * (n + 1));
      for (const a of boxes) {
        expect(a.l >= 0 && a.r <= W && a.b <= t.controls - 105, `${name} ${n}`).toBe(true);
        for (const b of boxes) if (a.of !== b.of) expect(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, `${name} ${n}`).toBe(false);
      }
    }
});

it("fits hold'em on every screen, the board and every hand clear of each other", () => {
  const { state } = holdem.start({ blind: 100, chips: 10_000 }, seededRandom(1));
  const v = holdem.viewFor({ ...state, street: 3 }, 0);
  for (const [name, [W, H]] of Object.entries(SCREENS)) {
    const t = layoutHoldem(v, W, H, 5, false, null);
    const boxes = t.cards.map((c) => ({ of: c.id.split("-")[0]!.replace(/^t.*/, "t"), l: c.x - c.w / 2, r: c.x + c.w / 2, t: c.y - c.w * 0.7, b: c.y + c.w * 0.7 }));
    expect(boxes).toHaveLength(13);
    for (const a of boxes) {
      expect(a.l >= 0 && a.r <= W && a.b <= t.controls - 105, name).toBe(true);
      if (a.of === "h0" || a.of === "t") expect(a.r - a.l, name).toBeGreaterThan(43);
      for (const b of boxes) if (a !== b) expect(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, name).toBe(false);
    }
  }
});

it("keeps the cards to beat clear of the counter and the picks over the buttons", () => {
  const two = bigTwo.viewFor(bigTwo.start(DEFAULT_SETTINGS, seededRandom(1)).state, 0);
  const turns = [{ seat: 1, cards: [40, 41, 42] }];
  for (const [name, [W, H]] of Object.entries({ ...SCREENS, "first iPhone SE": [320, 568] as const })) {
    for (const counter of [true, false]) {
      const { lift } = roomAbove(H, counter);
      for (const t of [layoutTable({ ...two, turns, round: 0 }, W, H, [], "rank", false, lift), layoutDouDizhu({ ...landlord(), turns, round: 0 }, W, H, [], lift)]) {
        const pile = t.cards.filter((c) => c.id.startsWith("c") && !c.tap);
        expect(pile, name).toHaveLength(3);
        for (const c of pile) expect(c.y + c.w * 0.7, `${name}, counter ${counter}`).toBeLessThanOrEqual(t.controls - 100 - lift + 0.5);
      }
    }
  }
});

it("lays every play in front of whoever made it, the one to beat largest and named", () => {
  const two = bigTwo.viewFor(bigTwo.start(DEFAULT_SETTINGS, seededRandom(1)).state, 0);
  const play = (seat: number, n: number, first: number) => ({ seat, cards: Array.from({ length: n }, (_, i) => first + i) });
  for (const [name, [W, H]] of Object.entries({ ...SCREENS, "first iPhone SE": [320, 568] as const, "its side": [568, 320] as const }))
    for (const n of [1, 2, 5]) for (const last of [0, 1, 2, 3]) {
      const turns = [1, 2, 3, 4].map((i) => play((last + i) % 4, n, i * 5));
      const t = layoutTable({ ...two, cards: [], turns, round: 0 }, W, H, [], "rank", false);
      const at = (s: number) => t.cards.filter((c) => turns.find((x) => x.seat === s)!.cards.includes(c.card ?? -1));
      const middle = (s: number) => at(s).reduce((a, c) => a + c.x, 0) / n;
      expect(t.top?.seat, name).toBe(last);
      expect(middle(3), name).toBeLessThan(middle(0)); // left, you, right
      expect(middle(0), name).toBeLessThan(middle(1));
      for (const s of [0, 1, 2, 3]) for (const c of at(s)) {
        expect(c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= W && c.y - c.w * 0.7 >= 0, `${name} ${n}`).toBe(true);
        expect([!!c.best, !!c.past], name).toEqual([s === last, s !== last]);
        if (s === last) expect(c.w, name).toBeGreaterThan(44);
      }
      // Whoever has passed since shows no cards; a round won shows none.
      const after = layoutTable({ ...two, cards: [], turns: [...turns, { seat: (last + 1) % 4, cards: null }], round: 0 }, W, H, [], "rank", false);
      expect(after.cards.filter((c) => c.past && c.opacity)).toHaveLength(2 * n);
      expect(layoutTable({ ...two, cards: [], turns, round: 4 }, W, H, [], "rank", false).top).toBeNull();
    }
});

it("keeps \u9b25\u5730\u4e3b's longest plays on the table", () => {
  for (const [name, [W, H]] of Object.entries({ ...SCREENS, "first iPhone SE": [320, 568] as const }))
    for (const seat of [0, 1, 2]) {
      const t = layoutDouDizhu({ ...landlord(), cards: [], turns: [{ seat, cards: Array.from({ length: 20 }, (_, i) => i) }], round: 0 }, W, H, []);
      const pile = t.cards.filter((c) => c.best);
      expect(pile).toHaveLength(20);
      for (const c of pile) expect(c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= W, name).toBe(true);
    }
});

it("fits \u724c\u4e5d on every screen, every tile clear of everyone else's and large enough to tap", () => {
  for (const small of [false, true]) {
    let { state } = paigow.start({ small, base: 20, chips: 10_000 }, seededRandom(1));
    const views = [];
    for (let seat = paigow.toAct(state); seat !== null; seat = paigow.toAct(state)) {
      const r = paigow.play(state, seat, BOTS.normal(paigow.viewFor(state, seat), seededRandom(1)), seededRandom(1));
      if (!r.ok) throw new Error(r.why);
      state = r.state;
      if (state.phase !== "stake") views.push(paigow.viewFor(state, 0));
    }
    for (const v of views)
      for (const [name, [W, H]] of Object.entries({ ...SCREENS, "first iPhone SE": [320, 568] as const, "its side": [568, 320] as const })) {
        const t = layoutPaiGow(v, v.tiles, W, H, PAID.paid);
        const boxes = t.cards.map((c) => ({ of: c.id.startsWith("m") ? "m" : c.id.split("-")[0]!, l: c.x - c.w / 2, r: c.x + c.w / 2, t: c.y - (c.w * TILE_RATIO) / 2, b: c.y + (c.w * TILE_RATIO) / 2 }));
        expect(boxes).toHaveLength(small ? 8 : 16);
        for (const a of boxes) {
          expect(a.l >= 0 && a.r <= W && a.b <= t.controls - 105, `${name} ${v.phase}`).toBe(true);
          if (a.of === "m") expect(a.r - a.l, `${name} ${v.phase}`).toBeGreaterThanOrEqual(44);
          for (const b of boxes) if (a !== b) expect(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, name).toBe(false);
        }
      }
  }
});

it("asks a fair last question in \u724c\u4e5d's lesson: the best single hand isn't the best split", () => {
  const mine = tiles(PUZZLE);
  const [best, next] = chances(mine, false);
  expect(strength(...best!.split.high)).toBeLessThan(Math.max(...splits(mine).map((s) => strength(...s.high))));
  expect(best!.win - best!.lose).toBeGreaterThan(next!.win - next!.lose + 0.1);
});

it("fits \u5347\u7d1a on every screen, with the kitty in hand and every trick in view", () => {
  const random = seededRandom(3);
  let { state } = shengji.start(SHENGJI, random);
  while (shengji.toAct(state) !== null) {
    const seat = state.turn;
    const v = shengji.viewFor(state, seat);
    const trick = state.turns.slice(state.round);
    if (v.phase !== "deal")
      for (const [name, [W, H]] of Object.entries({ ...SCREENS, "first iPhone SE": [320, 568] as const, "its side": [568, 320] as const })) {
        const t = layoutShengJi(v, W, H, trumpOf(v), { trick, swept: null, fresh: 0, picked: [] });
        expect(new Set(t.cards.map((c) => c.id)).size, name).toBe(t.cards.length);
        const mine = t.cards.filter((c) => c.tap);
        expect(mine).toHaveLength(v.cards.length);
        for (const c of mine) expect(c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= W && c.y + c.w * 0.7 <= H && c.y - c.w * 0.7 > t.controls, name).toBe(true);
        for (const y of new Set(mine.map((c) => c.y))) {
          const xs = mine.filter((c) => c.y === y).map((c) => c.x);
          for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!, name).toBeGreaterThan(27);
        }
        for (const c of t.cards.filter((c) => c.id.startsWith("c") && !c.tap && c.card !== null)) expect(c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= W && c.y - c.w * 0.7 >= 0 && c.y + c.w * 0.7 <= t.controls - 105, name).toBe(true);
      }
    const r = shengji.play(state, seat, SJ.normal(v, random), random);
    if (!r.ok) throw new Error(r.why);
    state = r.state;
  }
});
