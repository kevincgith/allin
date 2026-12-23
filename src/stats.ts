import { useEffect } from "react";
import { kept } from "./settings";

// How you've done, over every game on this device.
export const EMPTY = () => ({ hands: 0, won: 0, streak: 0, best: 0, last: "", kept: false, by: {} as Record<string, { hands: number; won: number }> });
export const stats = kept("stats", EMPTY);

// Counts a finished hand, once, however often it's seen (after a reload, say).
// A tie, or a hand you sat out for nothing, leaves the streak alone.
export function useRecord(game: string, result: object | null, delta: number): void {
  useEffect(() => {
    if (!result) return;
    const key = `${game}${JSON.stringify(result)}`;
    const s = stats.get();
    if (s.last === key) return;
    const streak = delta > 0 ? s.streak + 1 : delta < 0 ? 0 : s.streak;
    const { hands, won } = s.by[game] ?? { hands: 0, won: 0 };
    const by = { ...s.by, [game]: { hands: hands + 1, won: won + (delta > 0 ? 1 : 0) } };
    stats.set({ by, hands: s.hands + 1, won: s.won + (delta > 0 ? 1 : 0), streak, best: Math.max(s.best, streak), last: key });
  }, [game, result, delta]);
}
