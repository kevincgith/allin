import type { Card } from "@allin/shared/cards/card";
import { type PlacedCard, row, type Spot } from "./place";

interface Turn {
  seat: number;
  cards: Card[] | null;
}

// The plays in the middle, for games where each beats the last: the latest
// on top, the one before showing behind it. Once a round is won its cards
// are swept toward the winner.
export function layoutPile(turns: readonly Turn[], round: number, middle: Spot, w: number, wide: number, seatAt: (seat: number) => { x: number; y: number }, winner: number): PlacedCard[] {
  const plays = turns.map((t, at) => ({ ...t, swept: at < round })).filter((t) => t.cards);
  const recent = plays.slice(-3);
  const to = seatAt(winner);
  return recent.flatMap((t, i) => {
    const age = recent.length - 1 - i;
    const cards = t.cards!;
    // Each play lies a little askew, the same way every time it's drawn.
    const lean = (((plays.length - recent.length + i) * 37) % 7) - 3;
    const step = Math.min(w * 0.58, (wide - w) / Math.max(4, cards.length - 1));
    const seat = seatAt(t.seat);
    return row(cards.length, 0, step).map((dx, k): PlacedCard => ({
      ...(t.swept
        ? { x: to.x + dx * 0.2, y: to.y, w: w * 0.4, angle: lean * 4 }
        : { x: middle.x + dx + lean, y: middle.y - age * w * 0.42, w: w * (age ? 0.86 : 1), angle: lean * 0.7 }),
      id: `c${cards[k]!}`,
      card: cards[k]!,
      z: 100 + i * 25 + k,
      opacity: t.swept || age > 1 ? 0 : age ? 0.55 : 1,
      from: { ...seat, w: 30, angle: lean * 5 },
      delay: k * 25,
    }));
  });
}
