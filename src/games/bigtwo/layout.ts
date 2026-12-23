// Where everything on the Big Two table goes, for a table of any size. No
// drawing here: just places.
import { suitOf, type Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/bigtwo/game";
import { byValue, power } from "@allin/shared/games/bigtwo/hands";
import { CARD_RATIO, fan, row, type PlacedCard, type Spot } from "../../table/place";

export interface TableLayout {
  size: number; // the width of a card in your hand: the largest there is
  cards: PlacedCard[];
  seats: { x: number; y: number }[]; // the middle of each player's picture; yours isn't drawn there
  controls: number; // the bottom edge of the buttons
}

export const sortCards = (cards: readonly Card[], by: "rank" | "suit"): Card[] =>
  [...cards].sort(by === "rank" ? byValue : (a, b) => suitOf(a) - suitOf(b) || power(a) - power(b));

export function layoutTable(v: View, W: number, H: number, picked: readonly Card[], sort: "rank" | "suit", dealing: boolean): TableLayout {
  const me = v.seat ?? 0;
  const narrow = W < 620;
  const low = H < 480; // a phone on its side
  const cards: PlacedCard[] = [];

  // ---- Seats: you at the bottom, then on round to your right.
  const sideY = low ? H * 0.36 : H * 0.27;
  const edge = narrow ? 42 : Math.max(60, W / 2 - 400);
  const places = [
    { x: W / 2, y: H },
    { x: W - edge, y: sideY },
    low ? { x: W * 0.3, y: 36 } : { x: W / 2, y: 44 },
    { x: edge, y: sideY },
  ];
  const seats = [0, 1, 2, 3].map((s) => places[(s - me + 4) % 4]!);

  // ---- Your hand: in two rows on a narrow screen, so each card is wide
  // enough to read and tap.
  const own = sortCards(v.cards, sort);
  const size = narrow ? Math.min(W * 0.235, H * 0.145) : Math.min(112, W / 9, H * 0.19);
  const high = size * CARD_RATIO;
  const rows = narrow && own.length > 7 ? [own.slice(0, Math.floor(own.length / 2)), own.slice(Math.floor(own.length / 2))] : [own];
  const rise = high * 0.6; // of the back row over the front one
  // (Room for two rows is kept as the hand shrinks: the buttons stay put.)
  const controls = H - high - (narrow ? rise : 0) - high * 0.16 - 14;
  const w = Math.min(size * 0.92, 92); // of a card in the middle
  const middle: Spot = { x: low ? W * 0.56 : W / 2, y: Math.max(w * 0.7 + 14, Math.min(H * 0.45, controls - 106 - w * 0.7)), w: 40, angle: 0 };
  const front = H - high / 2 - 6;
  rows.forEach((line, r) => {
    const step = Math.min((W - 16 - size) / Math.max(1, line.length - 1), size * (narrow ? 0.72 : 0.6));
    const y = front - (rows.length - 1 - r) * rise;
    row(line.length, W / 2, step).forEach((x, i) => {
      const c = line[i]!;
      const up = picked.includes(c);
      cards.push({ id: `c${c}`, card: c, x, y: y - (up ? high * 0.16 : 0), w: size, angle: 0, z: 300 + r * 20 + i, tap: true, lifted: up, ...(dealing ? { from: middle, delay: (r * rows[0]!.length + i) * 45 } : {}) });
    });
  });

  // ---- The others' cards, held in a fan toward the middle.
  const back = narrow ? 30 : 38;
  seats.forEach((at, s) => {
    if (s === me || v.result) return;
    const facing = [0, 270, 180, 90][(s - me + 4) % 4]!;
    fan(v.counts[s]!, at, narrow ? 42 : 52, back, facing).forEach((spot, i) =>
      cards.push({ ...spot, id: `b${s}-${i}`, card: null, z: 10 + i, ...(dealing ? { from: middle, delay: i * 45 + s * 12 } : {}) }),
    );
  });

  // ---- The middle: the last few plays, the latest on top. Once a round is
  // won they're swept toward the winner.
  const plays = v.turns.map((t, at) => ({ ...t, swept: at < v.round })).filter((t) => t.cards);
  const recent = plays.slice(-3);
  recent.forEach((t, i) => {
    const age = recent.length - 1 - i;
    const n = plays.length - recent.length + i;
    const { swept } = t;
    const step = Math.min(w * 0.58, (W - 190) / 5);
    const to = seats[v.turn]!;
    const seat = seats[t.seat]!;
    // Each play lies a little askew, the same way every time it's drawn.
    const lean = ((n * 37) % 7) - 3;
    row(t.cards!.length, 0, step).forEach((dx, k) => {
      const rest: Spot = { x: middle.x + dx + lean, y: middle.y - age * w * 0.42, w: w * (age ? 0.86 : 1), angle: lean * 0.7 };
      cards.push({
        ...(swept ? { x: to.x + dx * 0.2, y: v.turn === me ? H * 0.62 : to.y, w: w * 0.4, angle: lean * 4 } : rest),
        id: `c${t.cards![k]!}`,
        card: t.cards![k]!,
        z: 100 + i * 10 + k,
        opacity: swept || age > 1 ? 0 : age ? 0.55 : 1,
        from: { x: seat.x, y: seat.y, w: back, angle: lean * 5 },
        delay: k * 25,
      });
    });
  });

  return { size, cards, seats, controls };
}
