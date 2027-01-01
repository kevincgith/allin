// Where everything on the 升級 table goes. You at the bottom, your partner
// across, and everyone's cards of the trick in front of them.
import type { Card } from "@allin/shared/cards/card";
import type { Play, View } from "@allin/shared/games/shengji/game";
import { sorted, type Trump, winnerOf } from "@allin/shared/games/shengji/hands";
import { CARD_RATIO, fan, type PlacedCard, row, type Spot } from "../../table/place";
import { seatSize, tableShape } from "../../table/shape";

// Twenty-five cards, or thirty-three with the kitty: in as many rows as leave
// each enough to read and tap.
export function layoutHolding(own: readonly Card[], W: number, H: number, picked: readonly Card[]) {
  const low = H < 480;
  const narrow = W < 620 && !low;
  const size = low ? Math.min(52, H * 0.14) : narrow ? Math.min(W * 0.165, H * 0.095) : Math.min(84, W / 11, H * 0.13);
  const high = size * CARD_RATIO;
  const room = Math.min(W - 16, 900) - size;
  const each = narrow ? Math.floor(room / 31) + 1 : 17;
  const rise = high * (low ? 0.47 : 0.52);
  const rows = Math.ceil(own.length / each);
  const most = Math.ceil(own.length / Math.max(1, rows));
  const step = Math.min(room / Math.max(1, most - 1), size * 0.74);
  const cards = own.map((c, i): PlacedCard => {
    const r = Math.floor(i / most);
    const n = Math.min(most, own.length - r * most);
    const lifted = picked.includes(c);
    return { id: `c${c}`, card: c, x: W / 2 + ((i % most) - (n - 1) / 2) * step, y: H - high / 2 - 6 - (rows - 1 - r) * rise - (lifted ? high * 0.15 : 0), w: size, angle: 0, z: 300 + r * 40 + (i % most), tap: true, lifted };
  });
  // (As much room is kept as twenty-five need: the buttons stay put.)
  const kept = Math.max(rows, Math.ceil(25 / each));
  return { size, cards, controls: H - high - (kept - 1) * rise - high * 0.15 - 14 };
}

export interface Show {
  trick: readonly Play[]; // on the table now
  swept: number | null; // and who has won it, once it's gathered up
  fresh: number; // how many of your cards have just been dealt
  picked: readonly Card[];
}

export function layoutTable(v: View, W: number, H: number, t: Trump, { trick, swept, fresh, picked }: Show) {
  const me = v.seat ?? 0;
  const low = H < 480;
  const narrow = W < 620;
  const face = seatSize(H);
  const hand = layoutHolding(sorted(v.cards, t), W, H, picked);
  const floor = hand.controls - (low ? 112 : 108);
  const edge = narrow ? 42 : Math.max(60, W / 2 - 400);

  // Upright: across, the two sides with the board between them, and yours.
  // On its side: all in one row, under the board.
  const across = 44 + face / 2 + (H < 620 ? 31 : 38);
  const high = low ? Math.min(46 * CARD_RATIO, floor - 42) : Math.min((narrow ? Math.min(W * 0.17, 74) : 84) * CARD_RATIO, (floor - across - 12) / 3);
  const w = high / CARD_RATIO;
  const gap = low ? 0 : Math.min(34, (floor - across - high * 3) / 2);
  const mid = low ? floor - high / 2 : across + high * 1.5 + gap;
  const sideY = low ? Math.max(84, Math.min(H * 0.36, hand.controls - 162)) : Math.max(face / 2 + 64, mid - high / 2 - face / 2 - 32);
  const places = [{ x: W / 2, y: H * 0.7 }, { x: W - edge, y: sideY }, low ? { x: W * 0.42, y: 36 } : { x: W / 2, y: 44 }, { x: edge, y: sideY }];
  const at = (s: number) => places[(s - me + 4) % 4]!;
  const side = low || !narrow ? edge + 62 : 14;
  const board = low ? { x: W * 0.42 + 118, y: 21 } : { x: W / 2, y: mid };

  // (`to`: which way a long play runs from there.)
  const spots = [
    { x: low ? W * 0.665 : W / 2, y: low ? mid : mid + high + gap, to: 0, most: low ? W * 0.17 : W - 120 },
    { x: W - side, y: mid, to: -1, most: low ? W * 0.13 : W / 2 - side - 48 },
    { x: low ? W * 0.42 + 50 : W / 2, y: low ? mid : across + high / 2, to: low ? 1 : 0, most: low ? W * 0.12 : W - 2 * (edge + 46) },
    { x: side, y: mid, to: 1, most: low ? W * 0.13 : W / 2 - side - 48 },
  ];
  const spot = (s: number) => spots[(s - me + 4) % 4]!;

  const best = trick.length ? winnerOf(trick, t) : -1;
  const plays = (all: readonly Play[], mark: string, shown: boolean) => all.flatMap((p, i): PlacedCard[] => {
    const q = spot(p.seat);
    const cards = sorted(p.cards, t);
    const step = cards.length < 2 ? 0 : Math.min(w * 0.44, Math.max(5, (q.most - w) / (cards.length - 1)));
    const wide = w + step * (cards.length - 1);
    const middle = q.to ? q.x + q.to * (wide / 2) : q.x;
    if (swept !== null && !shown) return cards.map((c, k) => ({ id: `c${c}`, card: c, x: at(swept).x + k * 3, y: swept === me ? H - 30 : at(swept).y, w: w * 0.4, angle: i * 20 - 30, z: 60 + i * 10 + k, opacity: 0 }));
    const lean = ((p.seat * 37 + p.cards[0]!) % 5) - 2;
    return row(cards.length, middle, step).map((x, k) => ({
      id: `${mark}${cards[k]!}`, card: cards[k]!, x, y: q.y, w, angle: cards.length > 3 ? 0 : lean * 0.7, z: (i === best ? 200 : 80) + i * 30 + k,
      from: { ...at(p.seat), w: 30, angle: lean * 5 }, delay: k * 25, ...(shown || i === best ? { best: true } : { past: true }),
    }));
  });

  // The rest of the pack, and the kitty beside it.
  const middle: Spot = { x: spots[0]!.x, y: spots[0]!.y, w: Math.min(w, 46), angle: 0 };
  const pile: Spot = low ? { x: board.x + 88, y: 22, w: 20, angle: 0 } : { x: W - (narrow ? 34 : side + 20), y: floor - 30, w: narrow ? 26 : 34, angle: 0 };
  const dealing = v.phase === "deal";
  const mineToBury = v.phase === "bury" && v.dealer === me;
  const first = v.cards.length - fresh;
  const order = new Map(v.cards.map((c, i) => [c, i]));
  const own = hand.cards.map((c): PlacedCard => {
    const i = order.get(c.card!)!;
    if (dealing || fresh) return { ...c, tap: !dealing, from: middle, flips: true, emerges: true, delay: Math.max(0, i - first) * 85 };
    return mineToBury && v.kitty?.includes(c.card!) ? { ...c, from: pile, flips: true, emerges: true, delay: 250 } : c;
  });
  const secret = v.kitty && !mineToBury && !v.result ? v.kitty : null; // (what you put away)
  const held = v.phase === "bury" && !mineToBury ? { ...at(v.dealer!), w: 24 } : pile;
  const kitty = mineToBury ? [] : Array.from({ length: 8 }, (_, i): PlacedCard => ({
    id: secret ? `c${secret[i]!}` : `k${i}`, card: null, x: held.x - i * 1.2, y: held.y - i * 1.2, w: held.w, angle: 0, z: 20 + i,
  }));
  const backs = v.result ? [] : [1, 2, 3].flatMap((i) => {
    const s = (me + i) % 4;
    return fan(Math.min(9, v.counts[s]!), at(s), (narrow || low ? 40 : 50) + (face - 54) / 2, narrow || low ? 26 : 34, [0, 270, 180, 90][i]!).map((p, k): PlacedCard => ({
      ...p, id: `b${s}-${k}`, card: null, z: 10 + k, ...(dealing ? { from: middle, delay: k * 85 + i * 20 } : {}),
    }));
  });
  const calling = (dealing || v.phase === "bury") && v.call ? [v.call] : [];

  return {
    ...hand, shape: tableShape(W, hand.controls, low ? 36 : 44), board, middle, pile, mark: { x: W / 2, y: mid, r: Math.min(W * 0.27, high * 1.15) },
    seats: [0, 1, 2, 3].map(at), cards: [...own, ...kitty, ...backs, ...plays(trick, "c", false), ...plays(calling, "s", true)],
    gain: best < 0 ? null : spot(trick[best]!.seat), low,
  };
}
