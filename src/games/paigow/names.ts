import { type Pair, worth } from "@allin/shared/games/paigow/hands";
import { idOf, kindOf } from "@allin/shared/games/paigow/tiles";
import type { Say } from "../../i18n";
import { TILE_NAMES } from "../../cards/tileShape";

// What a hand of two is called: in full, or as short as it goes.
export function nameOf(p: Pair, t: Say, short = false): string {
  const w = worth(p);
  if (w.type === "supreme") return t("supreme");
  const top = t(TILE_NAMES[idOf(kindOf(p[0]) <= kindOf(p[1]) ? p[0] : p[1])]);
  if (w.type === "pair") return t(short ? "pairShort" : "pairOf", top);
  if (w.type === "king") return t(short ? "kingShort" : "kingOf", top);
  if (w.type === "gong") return t(short ? "gongShort" : "gongOf", top);
  if (w.type === "high9" && !short) return t("high9Of", top);
  return short ? t("pointShort", w.points) : t(w.points === 1 ? "onePoint" : "handPoints", w.points);
}
