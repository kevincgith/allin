// Where everything on the Big Two table goes, for a table of any size. No
// drawing here: just places.
import { suitOf, type Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/bigtwo/game";
import { byValue, power } from "@allin/shared/games/bigtwo/hands";
import { layoutHand } from "../../table/hand";
import { layoutPlays, playRow } from "../../table/pile";
import { seatSize, tableShape } from "../../table/shape";
import { fan, type PlacedCard, type Spot } from "../../table/place";

export const sortCards = (cards: readonly Card[], by: "rank" | "suit"): Card[] =>
  [...cards].sort(by === "rank" ? byValue : (a, b) => suitOf(a) - suitOf(b) || power(a) - power(b));

export function layoutTable(v: View, W: number, H: number, picked: readonly Card[], sort: "rank" | "suit", dealing: boolean, lift = 0) {
  const me = v.seat ?? 0;
  const narrow = W < 620;
  const low = H < 480; // a phone on its side
  const plain = layoutHand([], W, H, [], null);
  const { sideY, w, y, mine } = playRow(W, H, plain.controls, lift, low ? 0.36 : 0.27);
  const edge = narrow ? 42 : Math.max(60, W / 2 - 400);
  // You at the bottom, then on round to your right.
  const places = [{ x: W / 2, y: H * 0.62 }, { x: W - edge, y: sideY }, low ? { x: W * 0.42, y: 36 } : { x: W / 2, y: 44 }, { x: edge, y: sideY }];
  const at = (s: number) => places[(s - me + 4) % 4]!;

  const middle: Spot = { x: low ? W * 0.56 : W / 2, y, w: 40, angle: 0 };
  const hand = layoutHand(sortCards(v.cards, sort), W, H, picked, dealing ? middle : null);

  const backs: PlacedCard[] = v.result ? [] : [1, 2, 3].flatMap((i) => {
    const s = (me + i) % 4;
    return fan(v.counts[s]!, at(s), (narrow || low ? 42 : 52) + (seatSize(H) - 54) / 2, narrow || low ? 30 : 38, [0, 270, 180, 90][i]!).map((spot, k) => ({
      ...spot, id: `b${s}-${k}`, card: null, z: 10 + k, ...(dealing ? { from: middle, delay: k * 45 + s * 12 } : {}),
    }));
  });
  // Everyone plays in front of themselves. (Low, all in one row.)
  const side = low || !narrow ? edge + 62 : 14;
  const across = 44 + seatSize(H) / 2 + (H < 620 ? 34 : 44);
  const front = [
    { x: low ? W * 0.67 : W / 2, y: mine }, { x: W - side, y },
    low ? { x: W * 0.54, y } : { x: W / 2, y: across + w * 0.7 }, { x: side, y },
  ];
  const line = low ? [3, 2, 0, 1] : [3, 0, 1];
  const pile = layoutPlays(v.turns, v.round, { w, spots: [0, 1, 2, 3].map((s) => front[(s - me + 4) % 4]!), line: line.map((i) => (me + i) % 4), from: side, to: W - side }, at, v.turn);
  const shape = tableShape(W, hand.controls, low ? 36 : 44);
  // The compass, in the middle of them.
  const foot = across + w * 1.4;
  const space = mine - w * 0.7 - foot;
  const compass = low || space < 56 ? null : { x: W / 2, y: foot + space / 2, size: Math.min(78, space - 10) };
  return { ...hand, shape, compass, mark: { ...middle, r: Math.min(w * 1.7, W * 0.27) }, top: pile.top, cards: [...hand.cards, ...backs, ...pile.cards], seats: [0, 1, 2, 3].map(at) };
}
