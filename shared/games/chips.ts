// Play chips: never money. Anyone out of them is given more.
export const START_CHIPS = 10_000;

// Before a hand: whoever can't cover the least bet starts again.
export function topUp(chips: readonly number[], least: number): { chips: number[]; given: number[] } {
  const given = chips.flatMap((n, i) => (n < least ? [i] : []));
  return { chips: chips.map((n) => (n < least ? START_CHIPS : n)), given };
}
