import type { Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/banking/game";
import { arch, seatSize, tableShape } from "../../table/shape";
import { CARD_RATIO, type PlacedCard, type Spot } from "../../table/place";

// How far things have been turned up once the last card is out.
export const OPEN = { none: 0, mine: 1, players: 2, banker: 3, paid: 4 } as const;

// `n` cards side by side, with a gap after the third where a bull shows.
const spread = (n: number, middle: number, step: number, gap: number): number[] =>
  Array.from({ length: n }, (_, i) => middle + (i - (n - 1) / 2) * step + (gap ? (i < 3 ? -gap * 0.4 : gap * 0.6) : 0));

// Everyone else across the top with their cards; yours large by your thumb.
// `show` puts a hand in the order it reads best, and says if it has a gap.
export function layoutTable(v: View, size: number, W: number, H: number, open: number, show: (cards: readonly Card[]) => { cards: Card[]; gap: boolean }) {
  const me = v.seat ?? 0;
  const low = H < 480;
  const wide = Math.min((W - (low ? 0 : 30)) / 3, 210);
  const small = Math.min(size === 5 ? wide * 0.33 : wide * 0.37, low ? 40 : 60, H * 0.075);
  const top = low ? 40 : H < 720 ? 84 : 92;
  const back = low ? 0 : arch(H);
  const down = 31 + seatSize(H) / 2;
  const seats = [0, 1, 2, 3].map((s) => {
    const i = [0, 2, 1, 0][(s - me + 4) % 4]!; // on your right, across, on your left
    return s === me ? { x: W / 2, y: H * 0.7 } : { x: W / 2 + (i - 1) * wide, y: top - (i === 1 ? back : 0) };
  });
  const theirs = top + down + (small * CARD_RATIO) / 2;
  const under = theirs + (small * CARD_RATIO) / 2; // the foot of their cards

  const controls = H - 8;
  const floor = controls - 106;
  const room = floor - under - (low ? (H < 340 ? 40 : 48) : 96);
  const mineW = Math.min((W - 48) / (size === 5 ? 5.35 : 3.2), room / CARD_RATIO, size === 5 ? 92 : 128);
  const high = mineW * CARD_RATIO;
  const mineY = low ? floor - high / 2 - 2 : Math.min(floor - high / 2 - 16, under + 96 + (floor - under - 96) / 2);
  const over = v.phase === "over";
  const middle: Spot = { x: W / 2, y: (under + mineY - high / 2) / 2, w: small, angle: 0 };

  const cards: PlacedCard[] = [];
  const held = over ? size : v.settings.bidding ? size - 1 : 0;
  // Yours, in the order they came till all are up.
  const best = over && open >= OPEN.mine ? show(v.cards) : { cards: v.cards, gap: false };
  const mine = spread(size, W / 2, mineW * 1.05, best.gap ? mineW * 0.2 : 0);
  for (let i = 0; i < held; i++) {
    const c = v.cards[i]!;
    const at = best.cards.indexOf(c);
    cards.push({ id: `m${i}`, card: over && i === size - 1 && open < OPEN.mine ? null : c, x: mine[at]!, y: mineY, w: mineW, angle: 0, z: 200 + at, turns: true, flips: true, from: middle, delay: i * 90 });
  }
  for (let s = 0; s < 4; s++) {
    if (s === me) continue;
    const up = v.hands && open >= (s === v.banker ? OPEN.banker : OPEN.players) ? show(v.hands[s]!) : null;
    const xs = spread(held, seats[s]!.x, Math.min(small * 1.04, (wide - 14 - small) / (size - 1)), up?.gap ? small * 0.14 : 0);
    for (let i = 0; i < held; i++) cards.push({ id: `b${s}-${i}`, card: up ? up.cards[i]! : null, x: xs[i]!, y: seats[s]!.y + down + (small * CARD_RATIO) / 2, w: small, angle: 0, z: 20 + s * 10 + i, turns: true, from: middle, delay: i * 90 + s * 25 });
  }
  // Printed on the cloth: where everyone's cards go, and under yours, what
  // the table pays.
  const slots = [0, 1, 2, 3].flatMap((s) => (s === me ? spread(size, W / 2, mineW * 1.05, 0).map((x) => ({ x, y: mineY, w: mineW })) : spread(size, seats[s]!.x, Math.min(small * 1.04, (wide - 14 - small) / (size - 1)), 0).map((x) => ({ x, y: theirs - (top - seats[s]!.y), w: small }))));
  const pays = { x: W / 2, y: (mineY + high / 2 + floor) / 2 + 4, w: Math.min(W - 60, 430) };
  const deck = low || mineY - high / 2 - under < 190 ? null : { x: middle.x, y: middle.y - 8, w: 46 };
  return {
    deck, slots, pays: !low && floor - mineY - high / 2 > pays.w * 0.27 ? pays : null, foot: seats.map((s) => s.y + down + small * CARD_RATIO), shape: tableShape(W, controls, top - back, { dx: wide, dy: back }),
    note: deck ? deck.y + 50 : Math.min(middle.y + 12, mineY - high / 2 - 49), size: mineW, cards, seats, controls, under, last: { x: mine[size - 1]!, y: mineY, w: mineW }, mine: { x: W / 2, top: mineY - high / 2 },
    // Your stake, then what you hold: over your cards, or beside them where it's low.
    tag: low ? { x: W / 2 + mineW * size * 0.55 + 62, y: mineY } : { x: W / 2, y: mineY - high / 2 - 19 }, low,
  };
}
