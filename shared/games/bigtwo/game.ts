// Big Two (鋤大弟): four seats, 13 cards each, first to play them all wins.
//
// Turns go 0 -> 1 -> 2 -> 3. The leader plays any hand; each after must beat
// it with one of the same size or pass; when everyone else has passed, the
// last to play leads again. House rules that differ from table to table are
// in Settings.
import { cardCode, isCard, type Card } from "../../cards/card";
import { deal, fullDeck, shuffle, type Random } from "../../cards/deck";
import type { Rules } from "../rules";
import { allHands, beats, byValue, classify, value, type Hand, type HandRules } from "./hands";

export const SEATS = 4;
export const THREE_OF_DIAMONDS: Card = 8;

export interface Settings extends HandRules {
  // Who leads each hand after the first.
  lead: "winner" | "threeOfDiamonds";
  // After passing: play again if the turn comes back, or out till the next lead.
  passing: "again" | "out";
  // Cards left cost more the more there are: 8-9 double, 10-12 triple, 13 four times.
  multiply: boolean;
  // 頂大: with one card left in the next seat, a single must be your highest
  // (and you can't pass one you could beat): or, if they go out right then,
  // you pay for everyone.
  topCard: boolean;
}

export const DEFAULT_SETTINGS: Settings = { straights: "two", flushes: "suit", lead: "winner", passing: "again", multiply: true, topCard: true };

export type Move = { t: "play"; cards: Card[] } | { t: "pass" };

export interface Result {
  winner: number;
  left: number[]; // cards left, by seat
  deltas: number[]; // points won and lost: always adds up to 0
  paidFor: number | null; // the seat that paid for everyone (頂大)
}

export type Event =
  | { t: "dealt"; leader: number }
  | { t: "played"; seat: number; cards: Card[] }
  | { t: "passed"; seat: number }
  | { t: "trick"; seat: number } // everyone else passed: this seat leads
  | { t: "over"; result: Result };

// One turn taken: cards, or null for a pass.
export interface Turn {
  seat: number;
  cards: Card[] | null;
}

export interface State {
  settings: Settings;
  hands: Card[][];
  turn: number;
  top: { seat: number; cards: Card[] } | null; // to beat; null: lead anything
  passed: boolean[]; // out of this trick - or, playing "again", since the last play
  mustPlay: Card | null; // the hand's first play has to include it
  owes: number | null; // who pays for everyone if the seat to act goes out now
  turns: Turn[]; // the hand so far
  round: number; // where in `turns` the round under way began
  result: Result | null;
  scores: number[];
  hand: number; // 1 for the first
}

// (Not `owes`: it would tell everyone that seat still holds a higher card.)
export interface View extends Omit<State, "hands" | "owes"> {
  seat: number | null;
  cards: Card[]; // this seat's own
  counts: number[];
  shown: Card[][] | null; // everyone's cards, once the hand is over
}

const seatsFrom = (first: number): number[] => Array.from({ length: SEATS }, (_, i) => (first + i) % SEATS);
const fourOf = <T>(x: T): T[] => Array.from({ length: SEATS }, () => x);

export const multiplier = (left: number): number => (left >= 13 ? 4 : left >= 10 ? 3 : left >= 8 ? 2 : 1);
export const penalty = (left: number, s: Settings): number => left * (s.multiply ? multiplier(left) : 1);

type Table = Pick<State, "settings" | "top" | "mustPlay">;

// Why this hand can't be played now, or null when it can.
export function whyNot(t: Table, hand: Hand): "mustPlay" | "size" | "low" | null {
  if (t.mustPlay !== null && !hand.cards.includes(t.mustPlay)) return "mustPlay";
  if (!t.top) return null;
  if (t.top.cards.length !== hand.cards.length) return "size";
  return beats(hand, classify(t.top.cards, t.settings)!) ? null : "low";
}

// Every hand these cards can play now, weakest first.
export function legalHands(t: Table, cards: readonly Card[]): Hand[] {
  const top = t.top && classify(t.top.cards, t.settings);
  return allHands(cards, t.settings, top?.cards.length)
    .filter((h) => (t.mustPlay === null || h.cards.includes(t.mustPlay)) && (!top || beats(h, top)))
    .sort((a, b) => a.cards.length - b.cards.length || a.strength - b.strength);
}

export function nextSeat(seat: number, passed: readonly boolean[]): number {
  return seatsFrom(seat + 1).find((s) => !passed[s]) ?? seat;
}

// 頂大: would this move (null: a pass) leave `seat` paying for everyone if
// the next seat goes out?
export function fallsShort(v: Pick<State, "settings" | "top" | "passed"> & { counts: number[] }, seat: number, own: readonly Card[], move: Card[] | null): boolean {
  if (!v.settings.topCard || (move ? move.length !== 1 : v.top?.cards.length !== 1)) return false;
  // A pass is judged against whoever is up next, the trick's top player included.
  if (v.counts[nextSeat(seat, v.settings.passing === "again" ? fourOf(false) : v.passed)] !== 1) return false;
  const best = Math.max(...own.map(value));
  return move ? value(move[0]!) < best : best > value(v.top!.cards[0]!);
}

function dealt(settings: Settings, random: Random, scores: number[], hand: number, leader: number | null): { state: State; events: Event[] } {
  const hands = deal(shuffle(fullDeck(), random), SEATS, 13).hands.map((h) => h.sort(byValue));
  const holder = hands.findIndex((h) => h.includes(THREE_OF_DIAMONDS));
  const turn = leader ?? holder;
  return {
    state: { settings, hands, turn, top: null, passed: fourOf(false), mustPlay: leader === null ? THREE_OF_DIAMONDS : null, owes: null, turns: [], round: 0, result: null, scores, hand },
    events: [{ t: "dealt", leader: turn }],
  };
}

function settle(s: State, winner: number, left: number[]): Result {
  const cost = left.map((n) => (n ? penalty(n, s.settings) : 0));
  const total = cost.reduce((a, b) => a + b, 0);
  const paidFor = s.owes;
  const deltas = cost.map((c, seat) => (seat === winner ? total : paidFor === null ? 0 - c : seat === paidFor ? -total : 0));
  return { winner, left, deltas, paidFor };
}

export const bigTwo: Rules<Settings, State, Move, Event, View> = {
  id: "bigtwo",
  seats: SEATS,

  start: (settings, random) => dealt(settings, random, fourOf(0), 1, null),

  next(s, random) {
    if (!s.result) throw new Error("The hand isn't over");
    return dealt(s.settings, random, s.scores, s.hand + 1, s.settings.lead === "winner" ? s.result.winner : null);
  },

  toAct: (s) => (s.result ? null : s.turn),

  play(s, seat, move) {
    if (s.result) return { ok: false, why: "over" };
    if (seat !== s.turn) return { ok: false, why: "notYourTurn" };
    const own = s.hands[seat]!;
    const counts = s.hands.map((h) => h.length);

    if (move.t === "pass") {
      if (!s.top) return { ok: false, why: "mustLead" };
      const passed = s.passed.with(seat, true);
      const next = nextSeat(seat, passed);
      const owes = fallsShort({ ...s, counts }, seat, own, null) ? seat : null;
      const turns = [...s.turns, { seat, cards: null }];
      const events: Event[] = [{ t: "passed", seat }];
      if (next !== s.top.seat) return { ok: true, state: { ...s, turn: next, passed, owes, turns }, events };
      events.push({ t: "trick", seat: next });
      return { ok: true, state: { ...s, turn: next, top: null, passed: fourOf(false), owes, turns, round: turns.length }, events };
    }

    if (!Array.isArray(move.cards) || !move.cards.every((c) => isCard(c) && own.includes(c))) return { ok: false, why: "notYours" };
    const hand = classify(move.cards, s.settings);
    if (!hand) return { ok: false, why: "notAHand" };
    const why = whyNot(s, hand);
    if (why) return { ok: false, why };

    const cards = hand.cards;
    const hands = s.hands.with(seat, own.filter((c) => !cards.includes(c)));
    const turns = [...s.turns, { seat, cards }];
    const events: Event[] = [{ t: "played", seat, cards }];
    const top = { seat, cards };
    if (hands[seat]!.length === 0) {
      const result = settle(s, seat, hands.map((h) => h.length));
      const scores = s.scores.map((p, i) => p + result.deltas[i]!);
      events.push({ t: "over", result });
      return { ok: true, state: { ...s, hands, top, turns, mustPlay: null, owes: null, result, scores }, events };
    }
    const passed = s.settings.passing === "again" ? fourOf(false) : s.passed;
    const owes = fallsShort({ ...s, counts }, seat, own, cards) ? seat : null;
    return { ok: true, state: { ...s, hands, top, turns, passed, mustPlay: null, owes, turn: nextSeat(seat, passed) }, events };
  },

  viewFor(s, seat) {
    const { hands, owes: _, ...open } = s;
    return { ...open, seat, cards: seat === null ? [] : hands[seat]!, counts: hands.map((h) => h.length), shown: s.result ? hands : null };
  },
};

// "3D 3S": for tests and logs.
export const codes = (cards: readonly Card[]): string => cards.map(cardCode).join(" ");
