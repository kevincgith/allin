// No-limit Texas hold'em for four, for chips. Rules as at
// pagat.com/poker/variants/texasholdem.html and pagat.com/poker/rules/betting.html:
// a raise is at least the size of the last one; an all-in for less than that
// doesn't let those who've acted raise again; side pots go to whoever can win
// them; an odd chip goes to the first winner left of the button.
import type { Card } from "../../cards/card";
import { fullDeck, shuffle, type Random } from "../../cards/deck";
import { bestOf } from "../../cards/poker";
import { topUp } from "../chips";
import type { Rules } from "../rules";

export const SEATS = 4;
export const BLINDS = [20, 100, 200] as const;

export interface Settings {
  blind: number; // the big one; the small is half
  chips: number;
}

export type Move = { t: "fold" } | { t: "call" } | { t: "raise"; to: number }; // call: or check; `to`: your whole bet this round
export type Act = "fold" | "check" | "call" | "bet" | "raise" | "allIn";

export interface Pot {
  size: number;
  winners: number[];
}

export interface Result {
  pots: Pot[]; // what nobody matched is returned, and not here
  won: number[]; // what each took back in all
  deltas: number[];
  shown: boolean[]; // whose cards are turned up
}

export type Event = { t: "dealt"; given: number[] } | { t: "act"; seat: number; act: Act; to: number } | { t: "street" } | { t: "over" };

export interface State {
  settings: Settings;
  button: number;
  hole: Card[][];
  board: Card[]; // all five, from the start
  street: number; // 0 before the flop, 3 on the river
  bets: number[]; // this round's
  put: number[]; // before this round
  folded: boolean[];
  acted: boolean[]; // since the last full raise
  step: number; // the least a raise must add
  turn: number | null;
  last: ({ act: Act; to: number } | null)[]; // each one's last move this round
  raises: number[]; // how often each has bet or raised this hand
  result: Result | null;
  chips: number[]; // less what's on the table
  hand: number;
}

export interface View extends Omit<State, "hole"> {
  seat: number | null;
  hole: (Card[] | null)[]; // yours, and those shown at the end
  can: { raise: boolean; least: number; most: number }; // what you may raise to
}

export const cardsUp = (street: number): number => (street === 0 ? 0 : street + 2);

function start(settings: Settings, random: Random, before: number[], hand: number, button: number): { state: State; events: Event[] } {
  const { chips, given } = topUp(before, settings.blind);
  const deck = shuffle(fullDeck(), random);
  const bets = Array<number>(SEATS).fill(0);
  const [small, big] = [(button + 1) % SEATS, (button + 2) % SEATS];
  bets[small] = Math.min(chips[small]!, settings.blind / 2);
  bets[big] = Math.min(chips[big]!, settings.blind);
  const state: State = {
    settings, button, hole: Array.from({ length: SEATS }, (_, i) => [deck[i]!, deck[i + SEATS]!]), board: deck.slice(8, 13), street: 0,
    bets, put: Array(SEATS).fill(0), folded: Array(SEATS).fill(false), acted: Array(SEATS).fill(false), step: settings.blind,
    turn: null, last: Array(SEATS).fill(null), raises: Array(SEATS).fill(0), result: null, chips: chips.map((n, i) => n - bets[i]!), hand,
  };
  return { state: { ...state, turn: after(state, big) }, events: [{ t: "dealt", given }] };
}

const high = (s: State): number => Math.max(...s.bets, s.street === 0 ? s.settings.blind : 0);
const inPlay = (s: State): number[] => s.folded.flatMap((f, i) => (f ? [] : [i]));

// The next seat after this one that still has something to say.
function after(s: State, seat: number): number | null {
  const top = high(s);
  // (With nobody left to bet against, only whoever owes has a choice.)
  const able = inPlay(s).filter((i) => s.chips[i]! > 0);
  for (let k = 1; k <= SEATS; k++) {
    const i = (seat + k) % SEATS;
    if (s.folded[i] || s.chips[i] === 0) continue;
    if (s.bets[i]! < Math.min(top, Math.max(...s.bets)) || (!s.acted[i] && (able.length > 1 || s.bets[i]! < Math.max(...s.bets.filter((_, j) => j !== i))))) return i;
  }
  return null;
}

// Who gets what: each layer of the bets goes to the best hand among those in it.
export function share(put: readonly number[], folded: readonly boolean[], value: readonly number[], button: number): { pots: Pot[]; won: number[] } {
  const won = put.map(() => 0);
  const pots: Pot[] = [];
  const levels = [...new Set(put.filter((n, i) => n > 0 && !folded[i]))].sort((a, b) => a - b);
  let under = 0;
  for (const level of levels) {
    const size = put.reduce((t, n) => t + Math.max(0, Math.min(n, level) - under), 0) + (level === levels.at(-1) ? put.reduce((t, n) => t + Math.max(0, n - level), 0) : 0);
    const among = put.flatMap((n, i) => (n >= level && !folded[i] ? [i] : []));
    const others = put.filter((n, i) => n > under && i !== among[0]).length;
    if (among.length === 1 && others === 0) won[among[0]!]! += size; // unmatched: returned
    else {
      const top = Math.max(...among.map((i) => value[i]!));
      const order = (i: number) => (i - button - 1 + 2 * put.length) % put.length;
      const winners = among.filter((i) => value[i] === top).sort((a, b) => order(a) - order(b));
      const each = Math.floor(size / winners.length);
      winners.forEach((i, k) => (won[i]! += each + (k < size - each * winners.length ? 1 : 0)));
      const before = pots.at(-1);
      if (before && before.winners.join() === winners.join()) before.size += size;
      else pots.push({ size, winners });
    }
    under = level;
  }
  return { pots, won };
}

function finish(s: State): State {
  const put = s.put.map((n, i) => n + s.bets[i]!);
  const left = inPlay(s);
  const showdown = left.length > 1;
  const value = s.hole.map((h, i) => (showdown && !s.folded[i] ? bestOf([...h, ...s.board]) : 0));
  const { pots, won } = share(put, s.folded, value, s.button);
  return {
    ...s, put, bets: s.bets.map(() => 0), turn: null, street: showdown ? 3 : s.street,
    result: { pots, won, deltas: won.map((n, i) => n - put[i]!), shown: s.folded.map((f) => showdown && !f) },
    chips: s.chips.map((n, i) => n + won[i]!),
  };
}

// Whose turn next; or the next card; or the end.
function onward(s: State, seat: number, events: Event[]): { ok: true; state: State; events: Event[] } {
  if (inPlay(s).length === 1) return { ok: true, state: finish(s), events: [...events, { t: "over" }] };
  const turn = after(s, seat);
  if (turn !== null) return { ok: true, state: { ...s, turn }, events };
  if (s.street === 3 || inPlay(s).filter((i) => s.chips[i]! > 0).length < 2) return { ok: true, state: finish(s), events: [...events, { t: "over" }] };
  const next: State = {
    ...s, street: s.street + 1, put: s.put.map((n, i) => n + s.bets[i]!), bets: s.bets.map(() => 0),
    acted: s.acted.map(() => false), step: s.settings.blind, last: s.last.map(() => null),
  };
  return { ok: true, state: { ...next, turn: after(next, s.button) }, events: [...events, { t: "street" }] };
}

function raising(s: State, seat: number): View["can"] {
  const most = s.bets[seat]! + s.chips[seat]!;
  const top = high(s);
  // Someone else must have chips left to answer with.
  const others = inPlay(s).some((i) => i !== seat && s.chips[i]! > 0);
  return { raise: !s.acted[seat] && others && most > top, least: Math.min(most, top + s.step), most };
}

export const holdem: Rules<Settings, State, Move, Event, View> = {
  id: "holdem",
  seats: SEATS,
  least: (settings) => settings.blind,
  start: (settings, random) => start(settings, random, topUp(Array(SEATS).fill(0), 1).chips.with(0, settings.chips), 1, Math.floor(random() * SEATS)),
  next: (s, random) => start(s.settings, random, s.chips, s.hand + 1, (s.button + 1) % SEATS),
  toAct: (s) => s.turn,

  play(s, seat, move) {
    if (s.turn !== seat) return { ok: false, why: "notNow" };
    const mine = s.bets[seat]!;
    const top = high(s);
    const done = (act: Act, to: number, more: Partial<State>) => {
      const paid = to - mine;
      const chips = s.chips.with(seat, s.chips[seat]! - paid);
      const shown: Act = paid > 0 && chips[seat] === 0 ? "allIn" : act;
      const next: State = { ...s, bets: s.bets.with(seat, to), chips, acted: s.acted.with(seat, true), last: s.last.with(seat, { act: shown, to }), ...more };
      return onward(next, seat, [{ t: "act", seat, act: shown, to }]);
    };
    if (move.t === "fold") return done("fold", mine, { folded: s.folded.with(seat, true) });
    if (move.t === "call") {
      const to = Math.min(mine + s.chips[seat]!, Math.max(mine, top));
      return done(to === mine ? "check" : "call", to, {});
    }
    const can = raising(s, seat);
    if (!can.raise) return { ok: false, why: "cannotRaise" };
    if (!Number.isInteger(move.to) || move.to > can.most || move.to < can.least) return { ok: false, why: "badRaise" };
    const full = move.to - top >= s.step;
    return done(top === 0 ? "bet" : "raise", move.to, {
      raises: s.raises.with(seat, s.raises[seat]! + 1),
      ...(full ? { step: move.to - top, acted: s.acted.map((_, i) => i === seat) } : {}),
    });
  },

  viewFor(s, seat) {
    return {
      ...s, seat, board: s.board.slice(0, cardsUp(s.street)),
      hole: s.hole.map((h, i) => (i === seat || s.result?.shown[i] ? h : null)),
      can: seat !== null && s.turn === seat ? raising(s, seat) : { raise: false, least: 0, most: 0 },
    };
  },
};
