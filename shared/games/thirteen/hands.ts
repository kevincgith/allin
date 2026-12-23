// 十三張's arrangements: 13 cards in three rows (頭, 中, 尾墩) of 3, 5 and 5,
// each at least as good as the one above it.
import { rankOf, suitOf, type Card } from "../../cards/card";
import { leastOf, pokerValue } from "../../cards/poker";

export type Rows = [front: Card[], middle: Card[], back: Card[]];

export const inOrder = (r: Rows): boolean => {
  const [f, m, b] = r.map(pokerValue) as [number, number, number];
  return f <= m && m <= b;
};

// What winning a row is worth: more for a strong hand where it's rare.
const [TRIPLE, FULL, FOUR, STRAIGHT_FLUSH] = (["threeKind", "fullHouse", "fourKind", "straightFlush"] as const).map(leastOf) as [number, number, number, number];
export function worth(row: number, value: number): number {
  if (row === 0) return value >= TRIPLE ? 3 : 1;
  const k = value >= STRAIGHT_FLUSH ? 5 : value >= FOUR ? 4 : 0;
  if (row === 1) return k ? k * 2 : value >= FULL ? 2 : 1;
  return k || 1;
}

// ---- 報到: whole hands that win at once ------------------------------------------

export const SPECIALS = { sixPairs: 3, threeStraights: 3, threeFlushes: 3, dragon: 13 } as const;
export type Special = keyof typeof SPECIALS;
const ORDER = Object.keys(SPECIALS) as Special[];
export const outranks = (a: Special, b: Special): boolean => ORDER.indexOf(a) > ORDER.indexOf(b);

const byRank = (a: Card, b: Card) => ((rankOf(b) + 11) % 13) - ((rankOf(a) + 11) % 13) || b - a;

// The special hand these 13 make, if any, laid out in rows.
export function special(cards: readonly Card[]): { kind: Special; rows: Rows } | null {
  const sorted = [...cards].sort(byRank);
  const rows = (c: Card[]): Rows => [c.slice(0, 3), c.slice(3, 8), c.slice(8)];
  const n = Array<number>(14).fill(0);
  for (const c of cards) n[rankOf(c)]!++;
  if (n.slice(1).every((k) => k === 1)) return { kind: "dragon", rows: rows(sorted) };

  const suits = [0, 1, 2, 3].map((s) => sorted.filter((c) => suitOf(c) === s));
  if (suits.every((s) => [0, 3, 5, 8, 10].includes(s.length))) {
    const out: Card[][] = [];
    for (const s of suits) for (let rest = s; rest.length; ) {
      const k = rest.length % 5 === 3 ? 3 : 5;
      out.push(rest.slice(0, k));
      rest = rest.slice(k);
    }
    return { kind: "threeFlushes", rows: out.sort((a, b) => a.length - b.length || pokerValue(a) - pokerValue(b)) as Rows };
  }

  const runs = straights(n);
  if (runs) {
    const left = [...sorted];
    const take = (run: number[]) => run.map((r) => left.splice(left.findIndex((c) => rankOf(c) === r), 1)[0]!);
    return { kind: "threeStraights", rows: runs.map(take).sort((a, b) => a.length - b.length || pokerValue(a) - pokerValue(b)) as Rows };
  }
  if (n.reduce((t, k) => t + (k >> 1), 0) === 6) return { kind: "sixPairs", rows: rows(sorted) };
  return null;
}

// Runs of 3, 5 and 5 using every card, by rank; an ace may end one either way.
function straights(have: readonly number[]): number[][] | null {
  const n = [...have];
  const found: number[][] = [];
  const try_ = (sizes: number[]): boolean => {
    if (sizes.length === 0) return true;
    const [size, ...rest] = sizes;
    for (let from = 1; from + size! <= 15; from++) {
      const run = Array.from({ length: size! }, (_, i) => ((from + i - 1) % 13) + 1);
      if (!run.every((r) => n[r]! > 0)) continue;
      for (const r of run) n[r]!--;
      found.push(run);
      if (try_(rest)) return true;
      found.pop();
      for (const r of run) n[r]!++;
    }
    return false;
  };
  return try_([3, 5, 5]) ? found : null;
}

// ---- Arranging ----------------------------------------------------------------------

// Every way to choose 5 of 13 (and 3), as bit masks.
const FIVES: number[] = [];
const THREES: number[] = [];
for (let m = 0; m < 1 << 13; m++) {
  let k = 0;
  for (let x = m; x; x &= x - 1) k++;
  if (k === 5) FIVES.push(m);
  if (k === 3) THREES.push(m);
}

const ALL = (1 << 13) - 1;
// For each choice of back row, every middle row left to it.
const MIDDLES: [back: number, middles: Int16Array][] = FIVES.map((b) => {
  const free = Array.from({ length: 13 }, (_, i) => i).filter((i) => !(b & (1 << i)));
  const out: number[] = [];
  // (The three cards of the eight that go in front.)
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 7; j++) for (let k = j + 1; k < 8; k++) out.push(ALL ^ b ^ (1 << free[i]!) ^ (1 << free[j]!) ^ (1 << free[k]!));
  return [b, Int16Array.from(out)];
});

export interface Way {
  rows: Rows;
  score: number;
}

// The best ways to lay out a hand, by a score for each row's value. One per
// set of values, so they all differ in a way that matters.
export function arrange(cards: readonly Card[], score: (row: number, value: number) => number, keep: number): Way[] {
  const of = (mask: number) => cards.filter((_, i) => mask & (1 << i));
  const value = new Float64Array(1 << 13);
  const mid = new Float64Array(1 << 13);
  const last = new Float64Array(1 << 13);
  for (const m of FIVES) {
    const v = pokerValue(of(m));
    value[m] = v;
    mid[m] = score(1, v);
    last[m] = score(2, v);
  }
  const first = new Float64Array(1 << 13);
  for (const m of THREES) {
    const v = pokerValue(of(m));
    value[m] = v;
    first[m] = score(0, v);
  }
  const best: { b: number; m: number; f: number; score: number }[] = [];
  let bar = -Infinity;
  for (const [b, middles] of MIDDLES) {
    for (const m of middles) {
      if (value[m]! > value[b]!) continue;
      const f = ALL ^ b ^ m;
      if (value[f]! > value[m]!) continue;
      const s = first[f]! + mid[m]! + last[b]!;
      if (s <= bar) continue;
      const same = best.findIndex((x) => value[x.b] === value[b] && value[x.m] === value[m] && value[x.f] === value[f]);
      if (same >= 0) continue;
      best.push({ b, m, f, score: s });
      best.sort((x, y) => y.score - x.score);
      if (best.length > keep) best.pop();
      if (best.length === keep) bar = best[keep - 1]!.score;
    }
  }
  return best.map((x) => ({ rows: [of(x.f), of(x.m), of(x.b)], score: x.score }));
}
