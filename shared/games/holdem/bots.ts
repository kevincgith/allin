// Bots for hold'em. Each sees only its own cards, the board and the betting.
//
// Before the flop they go by how good their two cards are, and where they
// sit. After it they judge a hand by how often it wins when the rest is
// dealt out at random, and a call by its price against that. What differs is
// how well:
//
// - easy: takes everyone to hold anything at all, looks at its chances
//   hazily, and calls far too much.
// - normal: sees its chances clearly, and bets its good hands.
// - strong: also takes those who bet and raise to hold better cards, bets by
//   size, and now and then with nothing, so its bets can't be read.
import type { Card } from "../../cards/card";
import { fullDeck, type Random } from "../../cards/deck";
import { bestOf } from "../../cards/poker";
import type { Bot } from "../rules";
import { type Move, SEATS, type View } from "./game";

export const LEVELS = ["easy", "normal", "strong"] as const;
export type Level = (typeof LEVELS)[number];

const rank = (c: Card): number => ((c >> 2) + 12) % 13; // 0 for a two, 12 for an ace

// How good two cards are before the flop, roughly (Chen's count).
export function start(a: Card, b: Card): number {
  const [hi, lo] = rank(a) > rank(b) ? [rank(a), rank(b)] : [rank(b), rank(a)];
  const worth = (r: number) => (r === 12 ? 10 : r === 11 ? 8 : r === 10 ? 7 : r === 9 ? 6 : (r + 2) / 2);
  if (hi === lo) return Math.max(5, worth(hi) * 2);
  const gap = hi - lo - 1;
  return worth(hi) + ((a & 3) === (b & 3) ? 2 : 0) - (gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5) + (gap < 2 && hi < 10 ? 1 : 0);
}

// The share of the pot this hand should win from those still in, over many
// deals. `tight` is how many hands each of them picks the best from: 1 for
// any cards at all, more for someone who's shown strength.
export function chances(v: View, random: Random, deals: number, tight: (seat: number) => number): number {
  const own = v.hole[v.seat!]!;
  const deck = fullDeck().filter((c) => !own.includes(c) && !v.board.includes(c));
  const rivals = v.folded.flatMap((f, i) => (f || i === v.seat ? [] : [i]));
  const need = 5 - v.board.length;
  let won = 0;
  for (let d = 0; d < deals; d++) {
    // The first few of the deck, shuffled as far as they're needed.
    let n = 0;
    const draw = (): Card => {
      const j = n + Math.floor(random() * (deck.length - n));
      [deck[n], deck[j]] = [deck[j]!, deck[n]!];
      return deck[n++]!;
    };
    const theirs = rivals.map((s) => {
      let best: [Card, Card] = [draw(), draw()];
      const hands = tight(s);
      const judge = (h: [Card, Card]) => (v.board.length ? bestOf([...h, ...v.board]) + start(...h) : start(...h));
      let value = hands > 1 ? judge(best) : 0;
      for (let k = 1; k < hands; k++) {
        if (random() > hands - k) break; // (part of a hand: some of the time)
        const other: [Card, Card] = [draw(), draw()];
        const w = judge(other);
        if (w > value) [best, value] = [other, w];
      }
      return best;
    });
    const board = [...v.board];
    for (let k = 0; k < need; k++) board.push(draw());
    const mine = bestOf([...own, ...board]);
    let [ties, beaten] = [1, false];
    for (const h of theirs) {
      const w = bestOf([...h, ...board]);
      if (w > mine) {
        beaten = true;
        break;
      }
      if (w === mine) ties++;
    }
    if (!beaten) won += 1 / ties;
  }
  return won / deals;
}

interface Style {
  deals: number;
  tight: (v: View, seat: number) => number;
  haze: number; // how far off its reading can be
  call: number; // how much better than the price a call must be
  bet: number; // with this much more than a fair share, it bets
  bluff: number; // how often it bets with little
  // Before the flop, the least cards (see `start`) to raise with, to just
  // call the blind with, to raise a raise with, and to stay in against one.
  open: number;
  limp: number;
  again: number;
  stay: number;
}

function preflop(v: View, z: Style, random: Random): Move {
  const me = v.seat!;
  const own = v.hole[me]!;
  const blind = v.settings.blind;
  const top = Math.max(blind, ...v.bets);
  const owed = Math.min(top - v.bets[me]!, v.chips[me]!);
  const pot = v.bets.reduce((a, b) => a + b, 0);
  // (Close ones go either way, so nothing's certain from outside.)
  const score = start(own[0]!, own[1]!) + (random() - 0.5) * (1 + z.haze * 8);
  const raised = v.raises.reduce((a, b) => a + b, 0);
  const pass: Move = owed === 0 ? { t: "call" } : { t: "fold" };
  const raise = (to: number): Move => {
    if (!v.can.raise) return { t: "call" };
    const n = Math.max(v.can.least, Math.min(v.can.most, Math.round(to / 10) * 10));
    return { t: "raise", to: n > v.can.most * 0.45 ? v.can.most : n };
  };
  if (raised === 0) {
    const late = me === v.button || me === (v.button + 1) % SEATS ? 1.5 : 0;
    const limpers = v.last.filter((l) => l?.act === "call").length;
    if (score >= z.open - late + limpers * 0.7) return raise(blind * (2.5 + limpers));
    return score >= z.limp - (me === (v.button + 1) % SEATS ? 1 : 0) ? { t: "call" } : pass;
  }
  // Each raise more asks for better cards, and so does a dear one; a good
  // price, or being in already, for a little less.
  const dear = owed / v.settings.blind;
  const more = (raised - 1) * 2.5 + Math.max(0, dear - 4) * 0.22;
  const price = owed / (pot + owed);
  if (score >= z.again + more) return raise(top * 3 + (pot - top - v.bets[me]!));
  if (score >= Math.min(13.5, z.stay + more - (price < 0.27 ? 1.5 : 0))) return { t: "call" };
  return pass;
}

const bot = (z: Style): Bot<View, Move> => (v, random) => {
  if (v.street === 0) return preflop(v, z, random);
  const me = v.seat!;
  const rivals = v.folded.filter((f, i) => !f && i !== me).length;
  const p = chances(v, random, z.deals, (s) => z.tight(v, s)) + (random() - 0.5) * z.haze;
  const top = Math.max(...v.bets);
  // (More than you can match isn't yours to win or lose.)
  const owed = Math.min(top - v.bets[me]!, v.chips[me]!);
  const pot = v.put.reduce((a, b) => a + b, 0) + v.bets.reduce((a, b) => a + b, 0);
  const fair = 1 / (rivals + 1);
  const later = me === v.button || v.street === 3 ? 0 : 0.01; // acting early is worth a little less

  const raise = (part: number): Move => {
    const want = top + Math.max(v.settings.blind, Math.round(((pot + owed) * part) / 10) * 10);
    const to = Math.max(v.can.least, Math.min(v.can.most, want));
    // Most of it in anyway: all of it.
    return { t: "raise", to: to - v.bets[me]! > v.chips[me]! * 0.6 ? v.can.most : to };
  };
  const times = v.raises[me]!;
  // Each raise already made asks for a better hand to make another.
  const edge = z.bet * (owed > 0 ? 1.35 : 1) + (v.raises.reduce((a, b) => a + b, 0) - times) * 0.03 + times * 0.03;
  if (v.can.raise) {
    if (p > fair + (1 - fair) * edge) {
      if (random() < 0.88) return raise(p > 0.8 ? 0.9 : 0.6);
    } else if (z.bluff > 0 && rivals < 3 && times < 2) {
      // With little to show but some way to win, and few to get past.
      if (random() < z.bluff * (owed > 0 ? 0.35 : 1) * (rivals === 1 ? 1.5 : 0.6) * (v.street === 3 ? (p < 0.25 ? 1 : 0) : p > 0.25 ? 1.3 : 0.5)) return raise(0.6);
    }
  }
  if (owed === 0) return { t: "call" };
  return p > owed / (pot + owed) + z.call + later ? { t: "call" } : { t: "fold" };
};

// Bets and raises tell of better cards; so does staying in after a raise.
export const reading = (v: View, seat: number): number => {
  const raised = v.raises[seat]!;
  const paid = (v.put[seat]! + v.bets[seat]!) / v.settings.blind;
  return Math.min(6, 1 + raised * 1.3 + (paid > 1 ? 0.7 : 0) + Math.min(1.5, paid / 25));
};

export const STYLES: Record<Level, Style> = {
  easy: { deals: 60, tight: () => 1, haze: 0.3, call: -0.12, bet: 0.42, bluff: 0.05, open: 11, limp: 2.5, again: 15, stay: 5 },
  normal: { deals: 200, tight: () => 1, haze: 0.05, call: 0.02, bet: 0.24, bluff: 0.06, open: 8, limp: 4.5, again: 12.5, stay: 6.5 },
  strong: { deals: 400, tight: reading, haze: 0, call: 0.0, bet: 0.16, bluff: 0.16, open: 5, limp: 99, again: 10.5, stay: 6.5 },
};
export const styled = bot;
export const BOTS: Record<Level, Bot<View, Move>> = { easy: bot(STYLES.easy), normal: bot(STYLES.normal), strong: bot(STYLES.strong) };
