import { seededRandom } from "@allin/shared/cards/deck";
import * as ddz from "@allin/shared/games/doudizhu/game";
import { bigTwo, DEFAULT_SETTINGS } from "@allin/shared/games/bigtwo/game";
import { expect, it } from "vitest";
import { CARD_RATIO } from "../table/place";
import { thirteen, DEFAULT_SETTINGS as THIRTEEN } from "@allin/shared/games/thirteen/game";
import { layoutTable as layoutThirteen } from "./thirteen/layout";
import { layoutTable as layoutDouDizhu } from "./doudizhu/layout";
import { layoutTable } from "./bigtwo/layout";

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
