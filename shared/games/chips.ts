// Play chips: never money. Bots, and anyone at an online table, are given more
// when they run out. Against bots you top up your own, when you choose to
// (src/table/purse.ts).
export const START_CHIPS = 10_000;

// Before a hand: whoever can't cover the least bet starts again.
export function topUp(chips: readonly number[], least: number): { chips: number[]; given: number[] } {
  const given = chips.flatMap((n, i) => (n < least ? [i] : []));
  return { chips: chips.map((n) => (n < least ? START_CHIPS : n)), given };
}

// Who pays what at the end of a hand against the banker. `owed` is what each
// seat should win (or lose, below 0). Nobody pays more than they have: the
// banker collects first, then pays out, sharing what there is if it falls
// short.
export function settleUp(chips: readonly number[], banker: number, owed: readonly number[]): number[] {
  const due = owed.map((n, i) => (i === banker ? 0 : n < 0 ? -Math.min(-n, chips[i]!) : n));
  const till = chips[banker]! - due.reduce((t, n) => t + Math.min(0, n), 0);
  const out = due.reduce((t, n) => t + Math.max(0, n), 0);
  const deltas = due.map((n) => (n > 0 && out > till ? Math.floor((n * till) / out) : n + 0));
  deltas[banker] = 0 - deltas.reduce((a, b) => a + b, 0);
  return deltas;
}
