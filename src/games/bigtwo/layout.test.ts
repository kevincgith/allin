import { seededRandom } from "@allin/shared/cards/deck";
import { bigTwo, DEFAULT_SETTINGS } from "@allin/shared/games/bigtwo/game";
import { expect, it } from "vitest";
import { CARD_RATIO } from "../../table/place";
import { layoutTable } from "./layout";

const SCREENS = { "iPhone SE": [375, 647], "iPhone 15": [393, 759], "Pro Max": [430, 839], "small Android": [360, 640], sideways: [724, 372], iPad: [820, 1180], laptop: [1280, 720] } as const;

it("fits every screen: the whole hand in view, wide enough to tap, clear of the buttons", () => {
  const v = bigTwo.viewFor(bigTwo.start(DEFAULT_SETTINGS, seededRandom(1)).state, 0);
  for (const [name, [W, H]] of Object.entries(SCREENS)) {
    const t = layoutTable(v, W, H, [], "rank", false);
    const mine = t.cards.filter((c) => c.tap);
    expect(mine).toHaveLength(13);
    expect(new Set(t.cards.map((c) => c.id)).size, name).toBe(52);
    for (const c of mine) {
      expect(c.x - c.w / 2, name).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w / 2, name).toBeLessThanOrEqual(W);
      expect(c.y + (c.w * CARD_RATIO) / 2, name).toBeLessThanOrEqual(H);
      expect(c.y - (c.w * CARD_RATIO) / 2, name).toBeGreaterThan(t.controls);
    }
    for (const y of new Set(mine.map((c) => c.y))) {
      const xs = mine.filter((c) => c.y === y).map((c) => c.x);
      for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!, name).toBeGreaterThan(38);
    }
  }
});
