// The best play in blackjack: what each choice should win, worked out over
// every card that could come (as if the shoe never ran down, which with six
// decks makes next to no difference).
import type { Card } from "../../cards/card";
import type { Bot } from "../rules";
import { count, LEAST, type Move, total, type View } from "./game";

const CARDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const chance = (c: number): number => (c === 10 ? 4 : 1) / 13;
type Sum = readonly [hard: number, ace: boolean]; // aces counted 1
const add = ([n, a]: Sum, c: number): Sum => [n + c, a || c === 1];
const best = ([n, a]: Sum): number => (a && n <= 11 ? n + 10 : n);

const memo = <T,>(f: (...of: never[]) => T, store = new Map<string, T>()) =>
  ((...of: never[]) => {
    const k = of.join();
    if (!store.has(k)) store.set(k, f(...of));
    return store.get(k)!;
  });

// Where the dealer ends up: chances of 17 to 21, then of going over.
const dealerFrom = memo((n: number, a: boolean, softHit: boolean): number[] => {
  const t = best([n, a]);
  if (t > 21) return [0, 0, 0, 0, 0, 1];
  if (t > 17 || (t === 17 && !(softHit && a && n <= 11))) return [17, 18, 19, 20, 21, 22].map((x) => Number(x === t));
  return mix(CARDS.map((c) => [chance(c), dealerFrom(...(add([n, a], c) as [number, boolean]), softHit)]));
}) as (n: number, a: boolean, softHit: boolean) => number[];
const mix = (parts: [number, number[]][]): number[] => [0, 1, 2, 3, 4, 5].map((i) => parts.reduce((t, [p, d]) => t + p * d[i]!, 0));

// From the card they show, knowing they don't have blackjack.
const dealer = memo((up: number, softHit: boolean): number[] => {
  const not = up === 1 ? 10 : up === 10 ? 1 : 0;
  const left = 1 - (not ? chance(not) : 0);
  return mix(CARDS.filter((c) => c !== not).map((c) => [chance(c) / left, dealerFrom(...(add([up, up === 1], c) as [number, boolean]), softHit)]));
}) as (up: number, softHit: boolean) => number[];

const stand = (h: Sum, up: number, soft: boolean): number => {
  const n = best(h);
  if (n > 21) return -1;
  return dealer(up, soft).reduce((t, p, i) => t + p * (i === 5 ? 1 : Math.sign(n - 17 - i)), 0);
};
const go = memo((n: number, a: boolean, up: number, soft: boolean): number => (n > 21 ? -1 : Math.max(stand([n, a], up, soft), hit([n, a], up, soft)))) as (n: number, a: boolean, up: number, soft: boolean) => number;
const hit = (h: Sum, up: number, soft: boolean): number => CARDS.reduce((t, c) => t + chance(c) * go(...(add(h, c) as [number, boolean]), up, soft), 0);
const double = (h: Sum, up: number, soft: boolean): number => 2 * CARDS.reduce((t, c) => t + chance(c) * stand(add(h, c), up, soft), 0);
const split = (card: number, up: number, soft: boolean): number =>
  2 * CARDS.reduce((t, c) => {
    const h = add([card, card === 1], c);
    return t + chance(c) * (card === 1 ? stand(h, up, soft) : Math.max(stand(h, up, soft), hit(h, up, soft), double(h, up, soft)));
  }, 0);

export type Choice = "stand" | "hit" | "double" | "split";

// What each choice is worth, per chip bet; the best first.
export function weigh(cards: readonly Card[], up: Card, can: View["can"], softHit: boolean): [Choice, number][] {
  const h: Sum = [cards.reduce((t, c) => t + count(c), 0), cards.some((c) => count(c) === 1)];
  const u = count(up);
  const all: [Choice, number][] = [["stand", stand(h, u, softHit)], ["hit", hit(h, u, softHit)]];
  if (can.double) all.push(["double", double(h, u, softHit)]);
  if (can.split) all.push(["split", split(count(cards[0]!), u, softHit)]);
  return all.sort((a, b) => b[1] - a[1]);
}

export const advise = (v: View): Choice => {
  const { cards } = v.seats[v.turn!.seat]!.hands[v.turn!.hand]!;
  return total(cards).n >= 21 ? "stand" : weigh(cards, v.dealer[0]!, v.can, v.settings.softHit)[0]![0];
};

// Plays it for real: for tests, and seats nobody's in.
export const player: Bot<View, Move> = (v) => (v.phase === "bet" ? { t: "bet", n: LEAST * 10 } : v.phase === "insure" ? { t: "insure", yes: false } : { t: advise(v) });
export const BOTS = { easy: player, normal: player, strong: player };
