// What two tiles are worth, and four split in two.
//
// Rules as at zh.wikipedia.org/zh-hk/牌九 and wizardofodds.com/games/pai-gow-tiles:
// 至尊寶, then the other fifteen pairs, then 天 or 地 with a nine (王) or an
// eight (槓), then points: the last digit of the pips. Between equal points
// the higher single tile wins, except at nought. 二四 and 丁三 count as 3 or 6,
// whichever is better.
import { countOf, idOf, KINDS, kindOf, type Tile, TILES } from "./tiles";

export type Pair = readonly [Tile, Tile];
export interface Worth {
  type: "supreme" | "pair" | "king" | "gong" | "high9" | "points";
  points: number; // 0 to 9 where it's a matter of points
  strength: number; // higher wins; equal, the banker does
}

const wild = (t: Tile): boolean => idOf(t) === "six" || idOf(t) === "three";
const counts = (t: Tile): number[] => (wild(t) ? [3, 6] : [countOf(t)]);
const STEP = 32; // room for a single tile's rank under each step

function read([a, b]: Pair): Worth {
  const [x, y] = [kindOf(a), kindOf(b)].sort((p, q) => p - q) as [number, number];
  if (wild(a) && wild(b)) return { type: "supreme", points: 0, strength: 40 * STEP };
  if (x === y) return { type: "pair", points: 0, strength: (35 - x) * STEP };
  // With 天 or 地 (never both: that's four points).
  const top = KINDS[x]!.id;
  const n = countOf(kindOf(a) === y ? a : b);
  const points = Math.max(...counts(a).flatMap((p) => counts(b).map((q) => (p + q) % 10)));
  if ((top === "heaven" || top === "earth") && KINDS[y]!.id !== "earth") {
    if (n === 9) return { type: "king", points: 0, strength: (13 - x) * STEP };
    if (n === 8) return { type: "gong", points: 0, strength: (11 - x) * STEP };
  }
  const high = KINDS.length - x; // the higher tile
  return { type: n === 7 && x < 2 ? "high9" : "points", points, strength: points ? points * STEP + high : 0 };
}

// Every two tiles, worked out once.
const ALL: Worth[] = Array.from({ length: TILES * TILES }, (_, i) => (i % TILES === Math.floor(i / TILES) ? { type: "points", points: 0, strength: 0 } : read([Math.floor(i / TILES), i % TILES])));
export const worth = (p: Pair): Worth => ALL[p[0] * TILES + p[1]]!;
export const strength = (a: Tile, b: Tile): number => ALL[a * TILES + b]!.strength;

// Four tiles in two hands. Which is the high one is never in doubt.
export interface Split { low: Pair; high: Pair }
export const splitOf = (a: Pair, b: Pair): Split => (strength(...a) > strength(...b) ? { low: b, high: a } : { low: a, high: b });
// The only three ways there are.
export const splits = (t: readonly Tile[]): Split[] =>
  ([[1, 2, 3], [2, 1, 3], [3, 1, 2]] as const).map(([i, j, k]) => splitOf([t[0]!, t[i]!], [t[j]!, t[k]!]));

// For the player against the banker: 1 both won, -1 both lost, 0 one each.
// The banker takes ties.
export const against = (you: Split, bank: Split): { low: 1 | -1; high: 1 | -1; all: 1 | 0 | -1 } => {
  const low = strength(...you.low) > strength(...bank.low) ? 1 : -1;
  const high = strength(...you.high) > strength(...bank.high) ? 1 : -1;
  return { low, high, all: low === high ? low : 0 };
};
