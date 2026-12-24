// Big Two's hands: what a set of cards is, and which beats which.
import { rankOf, suitOf, type Card } from "../../cards/card";

export type Kind = "single" | "pair" | "triple" | "straight" | "flush" | "fullHouse" | "fourOfAKind" | "straightFlush";
export const KINDS: readonly Kind[] = ["single", "pair", "triple", "straight", "flush", "fullHouse", "fourOfAKind", "straightFlush"];
const FIVES: readonly Kind[] = ["straight", "flush", "fullHouse", "fourOfAKind", "straightFlush"];

export interface HandRules {
  // Which straight is highest. "two": A2345, then 23456, then 10JQKA down to
  // 34567. "ace": 10JQKA down to 34567, then 23456, then A2345.
  straights: "two" | "ace";
  // Flushes compare by suit first, or by their highest card first.
  flushes: "suit" | "rank";
}

// One playable hand. Higher `strength` beats lower among hands of one size.
export interface Hand {
  kind: Kind;
  cards: Card[]; // low to high
  strength: number;
}

// 3 is lowest (0), 2 highest (12).
export const power = (c: Card): number => (rankOf(c) + 10) % 13;
// Every card's place among singles, 0 (3 of diamonds) to 51 (2 of spades).
export const value = (c: Card): number => power(c) * 4 + suitOf(c);
export const byValue = (a: Card, b: Card): number => value(a) - value(b);
export const beats = (a: Hand, b: Hand): boolean => a.cards.length === b.cards.length && a.strength > b.strength;

const CLASS = 10_000_000; // above any strength within a kind (13^5 x 4)

// The ten straights as sets of ranks, lowest first for "two"; each starts at
// a rank 1 (A2345) to 10 (10JQKA).
const starts = (rules: HandRules): number[] => (rules.straights === "two" ? [3, 4, 5, 6, 7, 8, 9, 10, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const straightRanks = (start: number): number[] => [0, 1, 2, 3, 4].map((i) => ((start + i - 1) % 13) + 1);

// Which straight five cards make: its place in the order, or -1.
function straightOrder(cards: Card[], rules: HandRules): number {
  const ranks = cards.map(rankOf).sort((a, b) => a - b);
  for (let i = 1; i < 5; i++) if (ranks[i] === ranks[i - 1]) return -1;
  const run = ranks[4]! - ranks[0]! === 4;
  const toAce = ranks[0] === 1 && ranks[1] === 10;
  if (!run && !toAce) return -1;
  return starts(rules).indexOf(toAce ? 10 : ranks[0]!);
}

// What these cards are, or null when they aren't a hand.
export function classify(given: readonly Card[], rules: HandRules): Hand | null {
  const cards = [...given].sort(byValue);
  const top = cards[cards.length - 1];
  if (top === undefined || new Set(cards).size !== cards.length) return null;
  const same = cards.every((c) => power(c) === power(top));
  if (cards.length === 1) return { kind: "single", cards, strength: value(top) };
  if (cards.length === 2) return same ? { kind: "pair", cards, strength: value(top) } : null;
  if (cards.length === 3) return same ? { kind: "triple", cards, strength: power(top) } : null;
  if (cards.length !== 5) return null;
  const five = (kind: Kind, within: number): Hand => ({ kind, cards, strength: FIVES.indexOf(kind) * CLASS + within });

  const counts = new Map<number, number>();
  for (const c of cards) counts.set(power(c), (counts.get(power(c)) ?? 0) + 1);
  if (counts.size === 2) {
    const [main, n] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
    return five(n === 4 ? "fourOfAKind" : "fullHouse", main);
  }
  const suit = suitOf(top);
  const flush = cards.every((c) => suitOf(c) === suit);
  // Two of the same straight: the suit of the highest card (a 2 over an ace).
  const order = straightOrder(cards, rules);
  if (order >= 0) return five(flush ? "straightFlush" : "straight", order * 4 + suit);
  if (!flush) return null;
  const ranks = cards.reduceRight((t, c) => t * 13 + power(c), 0);
  return five("flush", rules.flushes === "suit" ? suit * 13 ** 5 + ranks : ranks * 4 + suit);
}

// Every way to take `n` of the items.
export function choose<T>(items: readonly T[], n: number): T[][] {
  if (n === 0) return [[]];
  return items.flatMap((x, i) => choose(items.slice(i + 1), n - 1).map((rest) => [x, ...rest]));
}

// Every hand that can be made from these cards, of `size` cards if given.
export function allHands(cards: readonly Card[], rules: HandRules, size?: number): Hand[] {
  const out: Hand[] = [];
  const add = (cs: Card[]) => {
    const h = classify(cs, rules);
    if (h) out.push(h);
  };
  const want = (n: number) => size === undefined || size === n;
  const byRank: Card[][] = Array.from({ length: 14 }, () => []);
  const bySuit: Card[][] = [[], [], [], []];
  for (const c of cards) {
    byRank[rankOf(c)]!.push(c);
    bySuit[suitOf(c)]!.push(c);
  }
  const groups = byRank.filter((g) => g.length > 0);
  if (want(1)) for (const c of cards) add([c]);
  if (want(2)) for (const g of groups) choose(g, 2).forEach(add);
  if (want(3)) for (const g of groups) choose(g, 3).forEach(add);
  if (want(5) && cards.length >= 5) {
    for (let start = 1; start <= 10; start++) {
      let runs: Card[][] = [[]];
      for (const r of straightRanks(start)) runs = runs.flatMap((run) => byRank[r]!.map((c) => [...run, c]));
      runs.forEach(add);
    }
    // (A flush that's a straight too is among the straights already.)
    for (const g of bySuit) for (const cs of choose(g, 5)) if (straightOrder(cs, rules) < 0) add(cs);
    for (const g of groups) {
      if (g.length >= 3)
        for (const three of choose(g, 3)) for (const other of groups) if (other !== g) for (const two of choose(other, 2)) add([...three, ...two]);
      if (g.length === 4) for (const c of cards) if (!g.includes(c)) add([...g, c]);
    }
  }
  return out;
}
