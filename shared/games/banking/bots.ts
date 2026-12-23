// Bots for the banker games. Each sees only its own cards and what's public.
//
// - easy: goes by a feeling for its cards, and not a good one.
// - normal: works out what its cards should win against any other hand, and
//   bids and stakes in step with that.
// - strong: only wants the bank with good cards, and then for the most; and
//   takes a high bid for what it is: a banker who holds good ones.
import type { Card } from "../../cards/card";
import { fullDeck, seededRandom, shuffle, type Random } from "../../cards/deck";
import type { Bot } from "../rules";
import { BIDS, type Kind, type Move, STAKES, type View } from "./game";

const MOST = STAKES.at(-1)!;
const HIGH = BIDS.at(-1)!;

export function bankingBots(kind: Kind): Record<"easy" | "normal" | "strong", Bot<View, Move>> {
  const seen = kind.size - 1;
  const mark = (h: readonly Card[]) => ({ v: kind.strength(h), x: kind.times(h) });

  // How a hand from the whole pack turns out: what each strength wins on
  // average. Worked out once.
  let field: { v: number[]; x: number[] } | null = null; // (x: summed from here up)
  const against = (m: { v: number; x: number }): number => {
    if (!field) {
      const random = seededRandom(7);
      const all = Array.from({ length: 6000 }, () => mark(shuffle(fullDeck(), random).slice(0, kind.size))).sort((a, b) => a.v - b.v);
      const x = [...all.map((h) => h.x), 0];
      for (let i = all.length - 1; i >= 0; i--) x[i]! += x[i + 1]!;
      field = { v: all.map((h) => h.v), x };
    }
    let [lo, hi] = [0, field.v.length];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (field.v[mid]! >= m.v) hi = mid;
      else lo = mid + 1;
    }
    return (lo * m.x - field.x[lo]!) / field.v.length;
  };
  // What these cards should win from anyone, over every last card.
  const worth = (cards: readonly Card[]): number => {
    if (cards.length < seen) return 0;
    const last = fullDeck().filter((c) => !cards.includes(c));
    return last.reduce((t, c) => t + against(mark([...cards, c])), 0) / last.length;
  };
  // Where a bid is worth making, by how good the cards are among all there
  // are: the top quarter bids most, and so on down.
  let sorted: number[] | null = null;
  const quantile = (q: number): number => {
    if (!sorted) {
      const random = seededRandom(8);
      sorted = Array.from({ length: 400 }, () => worth(shuffle(fullDeck(), random).slice(0, seen))).sort((a, b) => a - b);
    }
    return sorted[Math.floor(sorted.length * q)]!;
  };
  const bidFor = (value: number): number => [0.45, 0.6, 0.78].filter((q) => value > quantile(q)).length;

  const act = (bid: (v: View, random: Random) => number, stake: (v: View, random: Random) => number): Bot<View, Move> => (v, random) =>
    v.phase === "bid" ? { t: "bid", n: bid(v, random) } : { t: "stake", n: stake(v, random) };
  const some = <T,>(of: readonly T[], random: Random): T => of[Math.floor(random() * of.length)]!;
  // With nothing seen, a stake is only a matter of nerve.
  const blind = (random: Random): number => some([1, 2, 2, 3], random);

  // Bids only the most or nothing, on this share of hands; and stakes the most
  // when the cards are worth more than a banker who bid that much needs.
  const sharp = (from: number, over: readonly number[]): Bot<View, Move> =>
    act((v) => (worth(v.cards) > quantile(from) ? HIGH : 0), (v, random) => (!v.cards.length ? blind(random) : worth(v.cards) > over[v.bids[v.banker!]!]! ? MOST : 1));

  return {
    easy: act(
      (v, random) => (random() < 0.5 ? some(BIDS, random) : bidFor(worth(v.cards))),
      (v, random) => (!v.cards.length ? blind(random) : random() < 0.6 ? some(STAKES, random) : worth(v.cards) > 0 ? 3 : 2),
    ),
    normal: act((v) => bidFor(worth(v.cards)), (v, random) => {
      if (!v.cards.length) return blind(random);
      const w = worth(v.cards);
      return w > quantile(0.75) ? 5 : w > quantile(0.5) ? 3 : w > quantile(0.3) ? 2 : 1;
    }),
    strong: sharp(0.65, [0, 0.2, 0.4, 0.6]),
  };
}
