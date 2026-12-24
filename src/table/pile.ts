import type { Card } from "@allin/shared/cards/card";
import { CARD_RATIO, type PlacedCard, row } from "./place";
import { seatSize } from "./shape";

interface Turn {
  seat: number;
  cards: Card[] | null;
}
interface Point { x: number; y: number }

// Where played cards go: `spots` in front of each player, by seat, and how
// wide the cards to beat are. Seats in `line` share a row, left to right,
// between `from` and `to`, and make room for each other.
export interface PlayRoom {
  w: number;
  spots: Point[];
  line: number[];
  from: number;
  to: number;
}

// The hand to beat, for the name tag on it.
export interface TopPlay { seat: number; turn: number; x: number; foot: number }

// Room for a row of plays under the faces at the sides, clear of whatever
// is over the buttons, and how high those faces sit to leave it.
export function playRow(W: number, H: number, controls: number, lift: number, sides: number): { sideY: number; w: number; y: number; mine: number } {
  const low = H < 480;
  const floor = controls - (low ? 112 : 106) - lift;
  if (low) {
    const w = Math.min(64, W * 0.12, (floor - 12) / CARD_RATIO);
    const y = floor - (w * CARD_RATIO) / 2;
    return { sideY: Math.max(84, Math.min(H * sides, controls - 162)), w, y, mine: y };
  }
  const under = seatSize(H) / 2 + 34; // a face's middle to below its name
  const best = Math.min(W < 620 ? 72 : 92, W * 0.16);
  const sideY = Math.max(H * 0.155, Math.min(H * sides, floor - 4 - best * CARD_RATIO - under));
  const w = Math.min(best, (floor - sideY - under) / CARD_RATIO);
  const high = w * CARD_RATIO;
  const y = sideY + under + high / 2;
  return { sideY, w, y, mine: Math.min(floor - high / 2, y + high + 10) };
}

const PAST = 0.7; // how large a beaten play is, beside the one to beat

// Every play of the round under way, in front of whoever made it: the one to
// beat large and on top, the beaten ones small and dim. Once a round is won
// its cards are swept to the winner.
export function layoutPlays(turns: readonly Turn[], round: number, room: PlayRoom, seatAt: (seat: number) => Point, winner: number): { cards: PlacedCard[]; top: TopPlay | null } {
  const plays = turns.flatMap((t, turn) => (t.cards ? [{ seat: t.seat, cards: t.cards, turn, swept: turn < round }] : [])).slice(-8);
  const last = plays.at(-1);
  const top = last && !last.swept ? last : null;
  // (Not of anyone who has passed since: "Pass" is there instead.)
  const out = new Set(turns.flatMap((t, i) => (!t.cards && i > (last?.turn ?? -1) ? [t.seat] : [])));
  const latest = new Map(plays.filter((p) => !p.swept && !out.has(p.seat)).map((p) => [p.seat, p]));

  const size = (p: (typeof plays)[number]) => {
    const w = p === top ? room.w : room.w * PAST;
    const most = (room.to - room.from) * (p === top ? 1 : 0.42);
    const step = p.cards.length < 2 ? 0 : Math.min(w * 0.43, (most - w) / (p.cards.length - 1));
    return { w, step, wide: w + step * (p.cards.length - 1) };
  };

  // Along the row: the one to beat first, then outward from it, each clear
  // of the last as far as there's room.
  const x = new Map(room.spots.map((s, seat) => [seat, s.x]));
  const inRow = room.line.filter((s) => latest.has(s));
  const start = Math.max(0, inRow.indexOf(top?.seat ?? -1));
  const place = (i: number, side: -1 | 0 | 1) => {
    const seat = inRow[i];
    if (seat === undefined) return;
    const half = size(latest.get(seat)!).wide / 2;
    let at = x.get(seat)!;
    if (side) {
      const next = inRow[i - side]!;
      const clear = x.get(next)! + side * (size(latest.get(next)!).wide / 2 + 6 + half);
      at = side > 0 ? Math.max(at, clear) : Math.min(at, clear);
    }
    x.set(seat, Math.max(room.from + half, Math.min(room.to - half, at)));
    if (side >= 0) place(i + 1, 1);
    if (side <= 0) place(i - 1, -1);
  };
  place(start, 0);
  // (With no room left, plays overlap: each still shows its first card.)
  for (let i = inRow.length - 2; i > start; i--) x.set(inRow[i]!, Math.min(x.get(inRow[i]!)!, x.get(inRow[i + 1]!)! - room.w * 0.5));
  for (let i = 1; i < start; i++) x.set(inRow[i]!, Math.max(x.get(inRow[i]!)!, x.get(inRow[i - 1]!)! + room.w * 0.5));

  const home = seatAt(winner);
  const cards = plays.flatMap((p, i) => {
    const { w, step } = size(p);
    // Each play lies a little askew, the same way every time it's drawn.
    const lean = ((p.turn * 37) % 5) - 2;
    const at = { x: x.get(p.seat)!, y: room.spots[p.seat]!.y };
    const seat = seatAt(p.seat);
    const shown = latest.get(p.seat) === p;
    return row(p.cards.length, 0, step).map((dx, k): PlacedCard => ({
      ...(p.swept ? { x: home.x + dx * 0.2, y: home.y, w: w * 0.4, angle: lean * 4 } : { x: at.x + dx, y: at.y, w, angle: p.cards.length > 5 ? 0 : lean * 0.7 }),
      id: `c${p.cards[k]!}`,
      card: p.cards[k]!,
      z: (p === top ? 200 : 60) + i * 8 + k,
      opacity: shown ? 1 : 0,
      ...(p === top ? { best: true } : p.swept ? {} : { past: true }),
      from: { ...seat, w: 30, angle: lean * 5 },
      delay: k * 25,
    }));
  });
  return { cards, top: top && { seat: top.seat, turn: top.turn, x: x.get(top.seat)!, foot: room.spots[top.seat]!.y + (room.w * CARD_RATIO) / 2 } };
}
