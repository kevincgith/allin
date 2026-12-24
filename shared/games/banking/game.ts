// Games where everyone plays against the banker (三公, 牛牛). A hand goes:
// some cards are seen; everyone bids to be banker (搶莊), or it goes round in
// turn; the others choose their stakes; the last card comes; and each hand is
// compared with the banker's alone. A win pays
//   base x stake x the banker's bid x what the winning hand is worth.
import type { Card } from "../../cards/card";
import { deal, fullDeck, shuffle, type Random } from "../../cards/deck";
import { topUp } from "../chips";
import type { Rules } from "../rules";

export const SEATS = 4;
export const BIDS = [0, 1, 2, 3] as const; // 0: not me
export const STAKES = [1, 2, 3, 5] as const;
export const BASES = [20, 100, 500] as const;

export interface Settings {
  bidding: boolean; // or each is banker in turn, and nobody sees a card before staking
  base: number;
  chips: number; // yours, to start with; the others match the usual start
}

// What a game of this kind has of its own.
export interface Kind {
  id: string;
  size: number; // cards each
  strength(cards: readonly Card[]): number; // greater wins, equal is nobody's
  times(cards: readonly Card[]): number; // what winning with it multiplies
}

export type Phase = "bid" | "stake" | "over";
export type Move = { t: "bid"; n: number } | { t: "stake"; n: number };

export interface Result {
  wins: number[]; // by seat, against the banker: 1, 0 or -1 (0 for the banker)
  times: number[]; // what each hand is worth
  deltas: number[];
}

export type Event =
  | { t: "dealt"; given: number[] } // who was handed more chips
  | { t: "ready"; seat: number } // chosen, not yet shown
  | { t: "banker"; seat: number }
  | { t: "over" };

export interface State {
  settings: Settings;
  phase: Phase;
  hands: Card[][];
  bids: (number | null)[];
  stakes: (number | null)[];
  banker: number | null;
  times: number; // the banker's bid
  result: Result | null;
  chips: number[];
  hand: number;
}

export interface View extends Omit<State, "hands"> {
  seat: number | null;
  cards: Card[]; // yours, those you may see
  hands: Card[][] | null; // everyone's, once over
  ready: boolean[];
}

const none = () => Array<null>(SEATS).fill(null);

function dealt(settings: Settings, random: Random, before: number[], hand: number, banker: number | null): { state: State; events: Event[] } {
  const { chips, given } = topUp(before, settings.base);
  const state: State = {
    settings, phase: settings.bidding ? "bid" : "stake", hands: [], bids: none(), stakes: none(),
    banker: settings.bidding ? null : banker, times: 1, result: null, chips, hand,
  };
  return { state: { ...state, hands: deal(shuffle(fullDeck(), random), SEATS, 5).hands }, events: [{ t: "dealt", given }] };
}

export function settle(kind: Kind, s: Pick<State, "hands" | "chips" | "stakes" | "times" | "settings">, banker: number): Result {
  const worth = s.hands.map((h) => kind.times(h));
  const mark = s.hands.map((h) => kind.strength(h));
  const wins = mark.map((v, i) => (i === banker ? 0 : Math.sign(v - mark[banker]!)));
  // Nobody pays more than they have: the banker collects first, then pays
  // out, sharing what there is if it falls short.
  const due = wins.map((w, i) => {
    const n = s.settings.base * s.times * (s.stakes[i] ?? 0) * worth[w > 0 ? i : banker]!;
    return w > 0 ? n : w < 0 ? -Math.min(n, s.chips[i]!) : 0;
  });
  const till = s.chips[banker]! - due.reduce((t, n) => t + Math.min(0, n), 0);
  const owed = due.reduce((t, n) => t + Math.max(0, n), 0);
  const deltas = due.map((n) => (n > 0 && owed > till ? Math.floor((n * till) / owed) : n));
  deltas[banker] = 0;
  deltas[banker] = 0 - deltas.reduce((a, b) => a + b, 0);
  return { wins, times: worth, deltas };
}

export function banking(kind: Kind): Rules<Settings, State, Move, Event, View> {
  const cut = (s: { state: State; events: Event[] }) => ({ ...s, state: { ...s.state, hands: s.state.hands.map((h) => h.slice(0, kind.size)) } });
  return {
    id: kind.id,
    seats: SEATS,
    least: (settings) => settings.base,
    start: (settings, random) => {
      const usual = topUp(Array(SEATS).fill(0), 1).chips;
      return cut(dealt(settings, random, usual.with(0, settings.chips), 1, Math.floor(random() * SEATS)));
    },
    next: (s, random) => cut(dealt(s.settings, random, s.chips, s.hand + 1, ((s.banker ?? 0) + 1) % SEATS)),

    // Everyone chooses at once: any seat yet to may, whoever this names.
    toAct(s) {
      if (s.phase === "over") return null;
      if (s.phase === "bid") return s.bids.lastIndexOf(null);
      return s.stakes.findLastIndex((n, i) => n === null && i !== s.banker);
    },

    play(s, seat, move, random) {
      if (s.phase === "over") return { ok: false, why: "over" };
      if (move.t !== s.phase) return { ok: false, why: "notNow" };
      if (move.t === "bid") {
        if (s.bids[seat] !== null) return { ok: false, why: "already" };
        if (!(BIDS as readonly number[]).includes(move.n)) return { ok: false, why: "notOffered" };
        const bids = s.bids.with(seat, move.n);
        const events: Event[] = [{ t: "ready", seat }];
        if (bids.includes(null)) return { ok: true, state: { ...s, bids }, events };
        // The highest bid; between equals, by lot.
        const top = Math.max(...(bids as number[]));
        const among = bids.flatMap((n, i) => (n === top ? [i] : []));
        const banker = among[Math.floor(random() * among.length)]!;
        return { ok: true, state: { ...s, bids, banker, times: Math.max(1, top), phase: "stake" }, events: [...events, { t: "banker", seat: banker }] };
      }
      if (seat === s.banker || s.stakes[seat] !== null) return { ok: false, why: "already" };
      if (!(STAKES as readonly number[]).includes(move.n)) return { ok: false, why: "notOffered" };
      const stakes = s.stakes.with(seat, move.n);
      const events: Event[] = [{ t: "ready", seat }];
      if (stakes.some((n, i) => n === null && i !== s.banker)) return { ok: true, state: { ...s, stakes }, events };
      const result = settle(kind, { ...s, stakes }, s.banker!);
      return { ok: true, state: { ...s, stakes, phase: "over", result, chips: s.chips.map((n, i) => n + result.deltas[i]!) }, events: [...events, { t: "over" }] };
    },

    viewFor(s, seat) {
      const over = s.phase === "over";
      const mine = <T,>(all: (T | null)[], open: boolean) => all.map((n, i) => (open || i === seat ? n : null));
      const seen = over ? kind.size : s.settings.bidding ? kind.size - 1 : 0;
      return {
        ...s,
        seat,
        cards: seat === null ? [] : s.hands[seat]!.slice(0, seen),
        hands: over ? s.hands : null,
        bids: mine(s.bids, s.phase !== "bid"),
        stakes: mine(s.stakes, over),
        ready: (s.phase === "bid" ? s.bids : s.stakes).map((n) => n !== null),
      };
    },
  };
}
