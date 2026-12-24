// Bots for 牌九. Each sees only its own tiles. Stakes come before any tile,
// so they are a matter of nerve; what tells the levels apart is the split.
//
// - easy: splits by chance as often as not.
// - normal: makes the best single hand it can, and leaves the rest to luck.
// - strong: tries each split against every four tiles the other side may
//   hold, split sensibly, and keeps the one that does best.
import type { Bot } from "../rules";
import type { Random } from "../../cards/deck";
import { type Move, STAKES, type View } from "./game";
import { type Split, splits, strength } from "./hands";
import { type Tile, TILES } from "./tiles";

// How good a hand of each strength is, 0 to 1, among all two tiles there are.
const RANK = (() => {
  const all: number[] = [];
  for (let a = 0; a < TILES; a++) for (let b = a + 1; b < TILES; b++) all.push(strength(a, b));
  all.sort((x, y) => x - y);
  return new Map([...new Set(all)].map((s) => [s, all.filter((x) => x <= s).length / all.length]));
})();
const TABLE = new Float32Array(TILES * TILES).map((_, i) => (i % TILES === Math.floor(i / TILES) ? 0 : RANK.get(strength(Math.floor(i / TILES), i % TILES))!));
const HARD = new Int32Array(TILES * TILES).map((_, i) => strength(Math.floor(i / TILES), i % TILES));

export interface Chance { split: Split; win: number; lose: number }

// Each split's chances of winning both hands and of losing both, over every
// four tiles the other side may hold. The best first.
export function chances(mine: readonly Tile[], banker: boolean): Chance[] {
  const rest = Array.from({ length: TILES }, (_, i) => i).filter((t) => !mine.includes(t));
  const ways = splits(mine).map((split) => ({ split, low: strength(...split.low), high: strength(...split.high), win: 0, lose: 0 }));
  let all = 0;
  const n = rest.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
    const [a, b, c, d] = [rest[i]!, rest[j]!, rest[k]!, rest[l]!];
    // They, too, would have two good hands rather than one.
    let [x, y] = [a * TILES + b, c * TILES + d];
    let best = sense(TABLE[x]!, TABLE[y]!);
    for (const [p, q] of [[a * TILES + c, b * TILES + d], [a * TILES + d, b * TILES + c]] as const) {
      const s = sense(TABLE[p]!, TABLE[q]!);
      if (s > best) [best, x, y] = [s, p, q];
    }
    const [low, high] = HARD[x]! < HARD[y]! ? [HARD[x]!, HARD[y]!] : [HARD[y]!, HARD[x]!];
    all++;
    for (const w of ways) {
      const [won, lost] = banker ? [w.low >= low && w.high >= high, w.low < low && w.high < high] : [w.low > low && w.high > high, w.low <= low && w.high <= high];
      if (won) w.win++;
      else if (lost) w.lose++;
    }
  }
  return ways.map((w) => ({ split: w.split, win: w.win / all, lose: w.lose / all })).sort((p, q) => q.win - q.lose - (p.win - p.lose));
}
// Two hands together: the lower one is likelier to let you down.
const sense = (p: number, q: number): number => p + q + 0.35 * Math.min(p, q);

const some = <T,>(of: readonly T[], random: Random): T => of[Math.floor(random() * of.length)]!;
const act = (split: (v: View, random: Random) => Split): Bot<View, Move> => (v, random) =>
  v.phase === "stake" ? { t: "stake", n: some([1, 2, 2, 3] satisfies (typeof STAKES)[number][], random) } : { t: "set", ...split(v, random) };

const greedy = (t: readonly Tile[]): Split => splits(t).sort((a, b) => strength(...b.high) - strength(...a.high) || strength(...b.low) - strength(...a.low))[0]!;

export const BOTS: Record<"easy" | "normal" | "strong", Bot<View, Move>> = {
  easy: act((v, random) => (random() < 0.55 ? some(splits(v.tiles), random) : greedy(v.tiles))),
  normal: act((v) => greedy(v.tiles)),
  strong: act((v) => chances(v.tiles, v.banker === v.seat)[0]!.split),
};
