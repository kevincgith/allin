import { worth } from "./hands";

// What a row of this value should win against one opponent, going by what
// others usually hold there: how often it wins, and for how much.
export function rowScore(table: readonly (readonly number[])[]): (row: number, value: number) => number {
  // Points lost to everything from here up.
  const lost = table.map((t, row) => {
    const out = [...t, 0].fill(0);
    for (let i = t.length - 1; i >= 0; i--) out[i] = out[i + 1]! + worth(row, t[i]!);
    return out;
  });
  return (row, value) => {
    const t = table[row]!;
    const find = (over: (v: number) => boolean) => {
      let [lo, hi] = [0, t.length];
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (over(t[mid]!)) hi = mid;
        else lo = mid + 1;
      }
      return lo;
    };
    const below = find((v) => v >= value);
    const above = find((v) => v > value);
    // (A hair for the value itself, so of two sure winners the better is laid.)
    return (below * worth(row, value) - lost[row]![above]!) / t.length + value * 1e-10;
  };
}
