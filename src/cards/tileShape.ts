import type { KindId } from "@allin/shared/games/paigow/tiles";
import type { Word } from "../i18n";

export const TILE_W = 100;
export const TILE_H = 240;
export const TILE_RATIO = TILE_H / TILE_W;

export const TILE_NAMES: Record<KindId, Word> = {
  heaven: "tHeaven", earth: "tEarth", man: "tMan", goose: "tGoose", plum: "tPlum", long: "tLong", bench: "tBench", axe: "tAxe", screen: "tScreen", tall7: "tTall7", hammer: "tHammer", nine: "tNine", eight: "tEight", seven: "tSeven", six: "tSix", five: "tFive", three: "tThree",
};

// Where each number's pips go in its half, from the half's middle.
const [L, R, S] = [-23, 23, 31];
export const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[L, 0], [R, 0]],
  3: [[L, -S], [0, 0], [R, S]],
  4: [[L, -20], [R, -20], [L, 20], [R, 20]],
  5: [[L, -S], [R, -S], [0, 0], [L, S], [R, S]],
  6: [[L, -S], [R, -S], [L, 0], [R, 0], [L, S], [R, S]],
};
