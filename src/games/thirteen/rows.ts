import type { Card } from "@allin/shared/cards/card";
import { KINDS, pokerKind, pokerValue } from "@allin/shared/cards/poker";
import { inOrder, type Rows } from "@allin/shared/games/thirteen/hands";

const SIZE = [3, 5, 5] as const;

// Whether these cards can all go to a row, and aren't all there already.
export const canSend = (rows: Rows, cards: readonly Card[], to: number): boolean =>
  cards.length > 0 && cards.length <= SIZE[to]! && cards.some((c) => !rows[to]!.includes(c));

const swapAll = (rows: Rows, pairs: readonly (readonly [Card, Card])[]): Rows => {
  const other = new Map(pairs.flatMap(([a, b]) => [[a, b], [b, a]] as const));
  return rows.map((r) => r.map((c) => other.get(c) ?? c)) as Rows;
};

export const swapped = (rows: Rows, a: Card, b: Card): Rows => swapAll(rows, [[a, b]]);

// Sends cards to a row together. Rows are always full, so as many others
// leave it, for the places the new ones came from: whichever leave the best
// hand there, then rows in the right order, then the most in all three.
export function send(rows: Rows, cards: readonly Card[], to: number): Rows {
  if (!canSend(rows, cards, to)) return rows;
  const coming = cards.filter((c) => !rows[to]!.includes(c));
  const may = rows[to]!.filter((c) => !cards.includes(c));
  let best = rows;
  let mark: number[] | null = null;
  const better = (m: number[]) => {
    const at = mark ? m.findIndex((n, i) => n !== mark![i]) : 0;
    return at >= 0 && (!mark || m[at]! > mark[at]!);
  };
  const go = (pairs: [Card, Card][]) => {
    if (pairs.length < coming.length) {
      for (const c of may) if (!pairs.some((p) => p[1] === c)) go([...pairs, [coming[pairs.length]!, c]]);
      return;
    }
    const next = swapAll(rows, pairs);
    const values = next.map(pokerValue);
    const m = [KINDS.indexOf(pokerKind(values[to]!)), inOrder(next) ? 1 : 0, values[to]!, values.reduce((a, b) => a + b, 0)];
    if (better(m)) [best, mark] = [next, m];
  };
  go([]);
  return best;
}
