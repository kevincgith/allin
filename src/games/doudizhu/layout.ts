import type { Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/doudizhu/game";
import { byPower } from "@allin/shared/games/doudizhu/hands";
import { layoutHand } from "../../table/hand";
import { layoutPlays, playRow } from "../../table/pile";
import { seatSize, tableShape } from "../../table/shape";
import { fan, type PlacedCard, row, type Spot } from "../../table/place";

// You at the bottom, the next player on your right, the other on your left,
// and the landlord's three cards along the top.
export function layoutTable(v: View, W: number, H: number, picked: readonly Card[], lift = 0) {
  const me = v.seat ?? 0;
  const narrow = W < 620;
  const low = H < 480;
  const plain = layoutHand([], W, H, [], null);
  const { sideY, w, y, mine } = playRow(W, H, plain.controls, lift, low ? 0.3 : 0.24);
  const edge = narrow ? 42 : Math.max(60, W / 2 - 400);
  const places = [{ x: W / 2, y: H * 0.62 }, { x: W - edge, y: sideY }, { x: edge, y: sideY }];
  const at = (s: number) => places[(s - me + 3) % 3]!;
  const bidding = v.landlord === null;
  const started = v.turns.length > 0;

  const middle: Spot = { x: W / 2, y, w: 40, angle: 0 };
  const hand = layoutHand([...v.cards].sort((a, b) => byPower(b, a)), W, H, picked, bidding ? middle : null);

  // The three: small once play is under way.
  const kw = low ? 34 : bidding || !started ? 46 : 36;
  const top = { x: low ? W * 0.27 : W / 2, y: (low ? 12 : 26) + kw * 0.7 };
  const kitty = row(3, top.x, kw * 1.1).map((x, i): PlacedCard => ({
    id: `k${i}`, card: v.kitty?.[i] ?? null, x, y: top.y, w: kw, angle: 0, z: 5 + i, turns: true, ...(bidding ? { from: middle, delay: 760 + i * 60 } : {}),
  }));
  // They come down to the landlord's hand.
  const taken = v.landlord === me && !started ? hand.cards.map((c) => {
    const i = v.kitty!.indexOf(c.card!);
    return i < 0 ? c : { ...c, from: kitty[i]!, emerges: true, delay: 500 + i * 70, lifted: true, y: c.y - hand.size * 0.2 };
  }) : hand.cards;

  const backs: PlacedCard[] = v.result ? [] : [1, 2].flatMap((i) => {
    const s = (me + i) % 3;
    return fan(v.counts[s]!, at(s), (narrow || low ? 42 : 52) + (seatSize(H) - 54) / 2, narrow || low ? 30 : 38, i === 1 ? 270 : 90).map((spot, k) => ({
      ...spot, id: `b${s}-${k}`, card: null, z: 10 + k, from: bidding ? middle : { ...top, w: kw, angle: 0 }, delay: bidding ? k * 45 + s * 12 : 500,
    }));
  });
  // Everyone plays in front of themselves. (Low, right of the landlord's three.)
  const side = narrow ? 14 : edge + 62;
  const from = low ? top.x + 62 : side;
  const front = [{ x: low ? W * 0.58 : W / 2, y: mine }, { x: W - side, y }, { x: from, y }];
  const pile = layoutPlays(v.turns, v.round, { w, spots: [0, 1, 2].map((s) => front[(s - me + 3) % 3]!), line: [2, 0, 1].map((i) => (me + i) % 3), from, to: W - side }, at, v.turn);
  const foot = top.y + kw * 0.7 + 30;
  const space = (mine > y ? mine : y) - w * 0.7 - foot;
  const compass = low || space < 62 ? null : { x: W / 2, y: foot + space / 2 + 4, size: Math.min(78, space - 12) };
  return { ...hand, shape: tableShape(W, hand.controls, low ? 6 : 12), compass, mark: { ...middle, r: Math.min(w * 1.7, W * 0.27) }, top: pile.top, cards: [...taken, ...kitty, ...backs, ...pile.cards], seats: [0, 1, 2].map(at), note: { x: top.x, y: top.y + kw * 0.7 + 7 } };
}
