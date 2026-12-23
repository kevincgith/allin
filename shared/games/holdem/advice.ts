// What a careful player would do, and how likely your hand is to win: from
// your own view only, like the bots.
import type { Random } from "../../cards/deck";
import { BOTS, chances, reading } from "./bots";
import type { Move, View } from "./game";

export function advise(v: View, random: Random): { win: number; move: Move } {
  const me = v.seat!;
  const win = chances(v, random, 800, (s) => reading(v, s));
  // (Before the flop: by the cards and the place. An even hand leaves nothing to luck.)
  if (v.street === 0) return { win, move: BOTS.normal(v, () => 0.5) };
  const top = Math.max(...v.bets);
  const owed = Math.min(top - v.bets[me]!, v.chips[me]!);
  const pot = [...v.put, ...v.bets].reduce((a, b) => a + b, 0);
  const fair = 1 / v.folded.filter((f) => !f).length;
  if (v.can.raise && win > fair + (1 - fair) * (owed ? 0.33 : 0.24)) {
    const to = Math.max(v.can.least, Math.min(v.can.most, top + Math.round(((pot + owed) * 0.6) / 10) * 10));
    return { win, move: { t: "raise", to: to - v.bets[me]! > v.chips[me]! * 0.6 ? v.can.most : to } };
  }
  return { win, move: owed === 0 || win > owed / (pot + owed) + 0.02 ? { t: "call" } : { t: "fold" } };
}
