// 升級's cards: two packs, so each card comes twice. A card is a whole number
// from 0 to 107, and what's printed on it is that number over 54.
//
// Which are trumps changes with every hand: the jokers, every card of the
// level being played, and the suit that was called.
import { BLACK_JOKER, type Card, isJoker, rankOf, RED_JOKER, type Suit, suitOf } from "../../cards/card";

export const PACK = 54;
export const ALL = PACK * 2;
export const print = (c: Card): Card => c % PACK; // the card as printed

// A level, or how high a card is: 0 for a 2, up to 12 for an ace.
export const pip = (c: Card): number => (rankOf(print(c)) + 11) % 13;
export const TOP = 12;

export interface Trump {
  level: number;
  suit: Suit | null; // null: no trump suit (無主)
}
// The suits a trick can be led in: 0-3, or trumps.
export type Group = Suit | 4;
export const TRUMPS: Group = 4;

export const isTrump = (c: Card, t: Trump): boolean => isJoker(print(c)) || pip(c) === t.level || suitOf(print(c)) === t.suit;
export const groupOf = (c: Card, t: Trump): Group => (isTrump(c, t) ? TRUMPS : suitOf(print(c)));

// How high a card is among its own group. One apart is next to each other,
// for 拖拉機: the level's own rank is left out of every suit, so its
// neighbours meet, and trumps run on through the level cards to the jokers.
export function power(c: Card, t: Trump): number {
  const face = print(c);
  const over = t.suit === null ? 13 : 14;
  if (face === BLACK_JOKER) return over;
  if (face === RED_JOKER) return over + 1;
  const p = pip(c);
  if (p === t.level) return suitOf(face) === t.suit ? 13 : 12;
  return p < t.level ? p : p - 1;
}

// Trumps highest first, then each other suit, colours taking turns.
const ORDER: readonly Suit[] = [3, 2, 1, 0];
const TURNS: readonly (readonly Suit[])[] = [[3, 2, 1, 0], [2, 3, 0, 1], [3, 0, 1, 2], [2, 1, 0, 3]]; // (by what's trumps)
export function sorted(cards: readonly Card[], t: Trump): Card[] {
  const order = t.suit === null ? ORDER : TURNS[t.suit]!;
  const place = (c: Card) => {
    const g = groupOf(c, t);
    return (g === TRUMPS ? 0 : order.indexOf(g as Suit) + 1) * 10_000 - power(c, t) * 100 + ORDER.indexOf(suitOf(print(c))) * 4 + (c < PACK ? 0 : 1);
  };
  return cards.map((c) => [place(c), c] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

export const points = (cards: readonly Card[]): number =>
  cards.reduce((n, c) => {
    const face = print(c);
    if (isJoker(face)) return n;
    const r = rankOf(face);
    return n + (r === 5 ? 5 : r === 10 || r === 13 ? 10 : 0);
  }, 0);

// Part of a lead: `len` pairs one after another (0: a single card), the
// highest of them at `top`.
export interface Part { len: number; top: number; cards: Card[] }
export const sizeOf = (len: number): number => (len === 0 ? 1 : len * 2);

export function pairsOf(cards: readonly Card[]): [Card, Card][] {
  const first = new Map<Card, Card>();
  const out: [Card, Card][] = [];
  for (const c of cards) {
    const other = first.get(print(c));
    if (other === undefined) first.set(print(c), c);
    else out.push([other, c]);
  }
  return out;
}

// The pairs in these cards (all of one group) at each height.
export type Ladder = [Card, Card][][];
export function ladder(cards: readonly Card[], t: Trump): Ladder {
  const out: Ladder = Array.from({ length: 16 }, () => []);
  for (const p of pairsOf(cards)) out[power(p[0], t)]!.push(p);
  return out;
}
// Every run of `len` pairs there, lowest first, as the height it tops out at.
export function runs(l: Ladder, len: number): number[] {
  const out: number[] = [];
  let n = 0;
  for (let p = 0; p < 16; p++) {
    n = l[p]!.length ? n + 1 : 0;
    if (n >= len) out.push(p);
  }
  return out;
}
export function longest(l: Ladder): number {
  let [n, most] = [0, 0];
  for (const at of l) {
    n = at.length ? n + 1 : 0;
    if (n > most) most = n;
  }
  return most;
}
// Takes one pair at each height of a run out of the ladder.
export const take = (l: Ladder, len: number, top: number): Card[] => Array.from({ length: len }, (_, i) => l[top - i]!.pop()!).flat();

// What a set of cards of one group is, as a lead: its longest 拖拉機 first,
// then pairs, then singles, each kind highest first.
export function partsOf(cards: readonly Card[], t: Trump): Part[] {
  const l = ladder(cards, t);
  const out: Part[] = [];
  for (let len = longest(l); len > 0; len = longest(l)) {
    const top = runs(l, len).at(-1)!;
    out.push({ len, top, cards: take(l, len, top) });
  }
  const used = new Set(out.flatMap((p) => p.cards));
  const singles = cards.filter((c) => !used.has(c)).map((c): Part => ({ len: 0, top: power(c, t), cards: [c] }));
  return [...out, ...singles.sort((a, b) => b.top - a.top)];
}

// What has to be followed: how many pairs in a row, longest first.
export const shapeOf = (parts: readonly Part[]): number[] => parts.map((p) => p.len).filter((n) => n > 0);

// How much of that shape a hand can give, longest runs first: what's owed.
// (Where there's a choice, `pick` says which run to give.)
export function owed(cards: readonly Card[], shape: readonly number[], t: Trump, pick: (tops: number[], l: Ladder, len: number) => number = (tops) => tops[0]!): { shape: number[]; cards: Card[] } {
  const l = ladder(cards, t);
  const need = [...shape];
  const got: number[] = [];
  const given: Card[] = [];
  while (need.length) {
    need.sort((a, b) => b - a);
    const want = need.shift()!;
    const len = Math.min(want, longest(l));
    if (!len) break;
    given.push(...take(l, len, pick(runs(l, len), l, len)));
    got.push(len);
    if (want > len) need.push(want - len);
  }
  return { shape: got, cards: given };
}

// Whether a seat holding `hand` may follow `lead` with `cards`: the suit led
// as far as it goes, and the same shape as far as that can be made.
export function follows(hand: readonly Card[], lead: readonly Card[], cards: readonly Card[], t: Trump): boolean {
  if (cards.length !== lead.length) return false;
  const g = groupOf(lead[0]!, t);
  const own = hand.filter((c) => groupOf(c, t) === g);
  const given = cards.filter((c) => groupOf(c, t) === g);
  if (given.length !== Math.min(own.length, lead.length)) return false;
  if (own.length <= lead.length) return true;
  const shape = shapeOf(partsOf(lead, t));
  if (!shape.length) return true;
  return owed(given, shape, t).shape.join() === owed(own, shape, t).shape.join();
}

// How high a play stands against a lead of these parts: the top of its
// longest run, if it has the lead's whole shape; otherwise null.
export function height(cards: readonly Card[], parts: readonly Part[], t: Trump): number | null {
  const shape = shapeOf(parts);
  if (!shape.length) return Math.max(...cards.map((c) => power(c, t)));
  const [first, ...rest] = shape as [number, ...number[]];
  for (const top of runs(ladder(cards, t), first).reverse()) {
    const l = ladder(cards, t);
    take(l, first, top);
    let ok = true;
    for (const len of rest) {
      const at = runs(l, len);
      if (!at.length) {
        ok = false;
        break;
      }
      take(l, len, at[0]!);
    }
    if (ok) return top;
  }
  return null;
}

// Which of the plays of a trick wins it. The first of equals does.
export function winnerOf(plays: readonly { cards: readonly Card[] }[], t: Trump): number {
  const lead = plays[0]!.cards;
  const parts = partsOf(lead, t);
  const led = groupOf(lead[0]!, t);
  let best = { i: 0, trump: led === TRUMPS, top: height(lead, parts, t)! };
  for (let i = 1; i < plays.length; i++) {
    const { cards } = plays[i]!;
    const g = groupOf(cards[0]!, t);
    if ((g !== led && g !== TRUMPS) || cards.some((c) => groupOf(c, t) !== g)) continue;
    if (parts.length > 1 && g === led) continue; // (several at once: only led if nothing in the suit beats them)
    const trump = g === TRUMPS;
    if (best.trump && !trump) continue;
    const top = height(cards, parts, t);
    if (top === null) continue;
    if (trump && !best.trump ? true : top > best.top) best = { i, trump, top };
  }
  return best.i;
}

// Whether any of these cards beats a part of a lead in its own suit.
export function beaten(part: Part, group: Group, hand: readonly Card[], t: Trump): boolean {
  const own = hand.filter((c) => groupOf(c, t) === group);
  return part.len === 0 ? own.some((c) => power(c, t) > part.top) : runs(ladder(own, t), part.len).some((top) => top > part.top);
}
