// The 32 tiles of 牌九. Eleven kinds (文) come as two alike; the rest (武) are
// ten different tiles, eight of them in pairs of equal pips, and 二四 and 丁三,
// which are only a pair together: 至尊寶.
//
// A tile is a number, 0 to 31. Its kind is its place in KINDS, which run from
// the highest single tile to the lowest.
export type Tile = number;

export interface Kind {
  id: "heaven" | "earth" | "man" | "goose" | "plum" | "long" | "bench" | "axe" | "screen" | "tall7" | "hammer" | "nine" | "eight" | "seven" | "six" | "five" | "three";
  pips: readonly (readonly [top: number, bottom: number])[]; // of each tile there is
}

// (二四 lies between the sevens and the fives as a single tile, and 丁三 last:
// zh.wikipedia.org/zh-hk/牌九. Some casinos put both last.)
export const KINDS: readonly Kind[] = [
  { id: "heaven", pips: [[6, 6], [6, 6]] },
  { id: "earth", pips: [[1, 1], [1, 1]] },
  { id: "man", pips: [[4, 4], [4, 4]] },
  { id: "goose", pips: [[1, 3], [1, 3]] },
  { id: "plum", pips: [[5, 5], [5, 5]] },
  { id: "long", pips: [[3, 3], [3, 3]] },
  { id: "bench", pips: [[2, 2], [2, 2]] },
  { id: "axe", pips: [[5, 6], [5, 6]] },
  { id: "screen", pips: [[4, 6], [4, 6]] },
  { id: "tall7", pips: [[1, 6], [1, 6]] },
  { id: "hammer", pips: [[1, 5], [1, 5]] },
  { id: "nine", pips: [[4, 5], [3, 6]] },
  { id: "eight", pips: [[3, 5], [2, 6]] },
  { id: "seven", pips: [[3, 4], [2, 5]] },
  { id: "six", pips: [[2, 4]] },
  { id: "five", pips: [[1, 4], [2, 3]] },
  { id: "three", pips: [[1, 2]] },
];
export type KindId = Kind["id"];

const ALL = KINDS.flatMap((k, i) => k.pips.map((pips) => ({ kind: i, pips })));
export const TILES = ALL.length; // 32
export const kindOf = (t: Tile): number => ALL[t]!.kind;
export const idOf = (t: Tile): KindId => KINDS[kindOf(t)]!.id;
export const pipsOf = (t: Tile): readonly [number, number] => ALL[t]!.pips;
export const countOf = (t: Tile): number => pipsOf(t)[0] + pipsOf(t)[1];
export const allTiles = (): Tile[] => ALL.map((_, i) => i);

// "heaven nine seven" -> tiles, a second of a kind being its other one: for
// tests and the tutorial.
export function tiles(names: string): Tile[] {
  const used = new Set<Tile>();
  return names.split(/\s+/).filter(Boolean).map((n) => {
    const t = ALL.findIndex((x, i) => KINDS[x.kind]!.id === n && !used.has(i));
    if (t < 0) throw new Error(`No such tile: ${n}`);
    used.add(t);
    return t;
  });
}
