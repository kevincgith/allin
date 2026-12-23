// Where everything on the Big Two table goes, for a table of any size. No
// drawing here: just places.
import { suitOf, type Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/bigtwo/game";
import { byValue, power } from "@allin/shared/games/bigtwo/hands";
import { layoutHand } from "../../table/hand";
import { layoutPile } from "../../table/pile";
import { seatSize, tableShape } from "../../table/shape";
import { fan, type PlacedCard, type Spot } from "../../table/place";

export const sortCards = (cards: readonly Card[], by: "rank" | "suit"): Card[] =>
  [...cards].sort(by === "rank" ? byValue : (a, b) => suitOf(a) - suitOf(b) || power(a) - power(b));

export function layoutTable(v: View, W: number, H: number, picked: readonly Card[], sort: "rank" | "suit", dealing: boolean, lift = 0) {
  const me = v.seat ?? 0;
  const narrow = W < 620;
  const low = H < 480; // a phone on its side
  const plain = layoutHand([], W, H, [], null);
  // (Low, their names stay clear of your line and the buttons.)
  const sideY = low ? Math.max(84, Math.min(H * 0.36, plain.controls - 162)) : H * 0.27;
  const edge = narrow ? 42 : Math.max(60, W / 2 - 400);
  // You at the bottom, then on round to your right.
  const places = [{ x: W / 2, y: H * 0.62 }, { x: W - edge, y: sideY }, low ? { x: W * 0.3, y: 36 } : { x: W / 2, y: 44 }, { x: edge, y: sideY }];
  const at = (s: number) => places[(s - me + 4) % 4]!;

  const w = Math.min(plain.size * 0.92, 92);
  const middle: Spot = { x: low ? W * 0.56 : W / 2, y: Math.max(w * 0.7 + 14, Math.min(H * 0.45, plain.controls - 106 - lift - w * 0.7)), w: 40, angle: 0 };
  const hand = layoutHand(sortCards(v.cards, sort), W, H, picked, dealing ? middle : null);

  const backs: PlacedCard[] = v.result ? [] : [1, 2, 3].flatMap((i) => {
    const s = (me + i) % 4;
    return fan(v.counts[s]!, at(s), (narrow || low ? 42 : 52) + (seatSize(H) - 54) / 2, narrow || low ? 30 : 38, [0, 270, 180, 90][i]!).map((spot, k) => ({
      ...spot, id: `b${s}-${k}`, card: null, z: 10 + k, ...(dealing ? { from: middle, delay: k * 45 + s * 12 } : {}),
    }));
  });
  const pile = layoutPile(v.turns, v.round, middle, w, W - (narrow ? 100 : 300), at, v.turn);
  const shape = tableShape(W, hand.controls, low ? 36 : 44);
  // The compass, between whoever is across and the cards in the middle.
  const foot = 44 + seatSize(H) / 2 + 26;
  const space = middle.y - w * 1.12 - foot;
  const compass = low || space < 62 ? null : { x: W / 2, y: foot + space / 2 + 4, size: Math.min(78, space - 12) };
  return { ...hand, shape, compass, mark: { ...middle, r: Math.min(w * 1.45, W * 0.3) }, cards: [...hand.cards, ...backs, ...pile], seats: [0, 1, 2, 3].map(at) };
}
