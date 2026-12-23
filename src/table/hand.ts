import type { Card } from "@allin/shared/cards/card";
import { CARD_RATIO, type PlacedCard, row, type Spot } from "./place";

export interface HandLayout {
  size: number; // a card's width: the largest on the table
  cards: PlacedCard[];
  controls: number; // the bottom edge of the buttons, clear of the hand
}

// Your hand along the bottom: in two rows on a narrow screen, so each card
// shows enough to read and tap.
export function layoutHand(own: readonly Card[], W: number, H: number, picked: readonly Card[], from: Spot | null): HandLayout {
  const narrow = W < 620 && H >= 480;
  const size = narrow ? Math.min(W * 0.235, H * 0.145) : Math.min(112, W / 9, H * 0.19);
  const high = size * CARD_RATIO;
  const half = Math.floor(own.length / 2);
  const rows = narrow && own.length > 7 ? [own.slice(0, half), own.slice(half)] : [own];
  const rise = high * 0.6; // of the back row over the front one
  const cards = rows.flatMap((line, r) => {
    const step = Math.min((W - 16 - size) / Math.max(1, line.length - 1), size * (narrow ? 0.72 : 0.6));
    const y = H - high / 2 - 6 - (rows.length - 1 - r) * rise;
    return row(line.length, W / 2, step).map((x, i): PlacedCard => {
      const c = line[i]!;
      const lifted = picked.includes(c);
      return { id: `c${c}`, card: c, x, y: y - (lifted ? high * 0.16 : 0), w: size, angle: 0, z: 300 + r * 20 + i, tap: true, lifted, ...(from ? { from, flips: true, delay: (r * rows[0]!.length + i) * 45 } : {}) };
    });
  });
  // (Room for two rows is kept as the hand shrinks: the buttons stay put.)
  return { size, cards, controls: H - high - (narrow ? rise : 0) - high * 0.16 - 14 };
}
