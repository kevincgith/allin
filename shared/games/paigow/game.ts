// 牌九 (Pai Gow) with tiles, everyone against the banker. The bank passes
// round. The others stake, dice say who is dealt first, and then:
//
// - 大牌九: four tiles each, split into two hands of two. Beat both of the
//   banker's and you win your stake, lose both and you lose it; one each and
//   nothing changes hands.
// - 小牌九: two tiles each, and that is your hand.
//
// The banker takes ties. Nobody takes a cut.
import { shuffle, type Random } from "../../cards/deck";
import { settleUp, topUp } from "../chips";
import type { Rules } from "../rules";
import { against, type Pair, type Split, splitOf, strength } from "./hands";
import { allTiles, type Tile } from "./tiles";

export const SEATS = 4;
export const STAKES = [1, 2, 3, 5] as const;
export const BASES = [20, 100, 500] as const;

export interface Settings {
  small: boolean; // 小牌九
  base: number;
  chips: number; // yours, to start with; the others match the usual start
}

export type Phase = "stake" | "set" | "over";
export type Move = { t: "stake"; n: number } | { t: "set"; low: Pair; high: Pair };

export interface Result {
  wins: number[]; // by seat, against the banker: 1, 0 or -1 (0 for the banker)
  deltas: number[];
}

export type Event =
  | { t: "dealt"; given: number[] } // a new hand: who was handed more chips
  | { t: "ready"; seat: number } // staked
  | { t: "rolled" } // the dice, and the tiles after them
  | { t: "placed"; seat: number } // split, face down
  | { t: "over" };

export interface State {
  settings: Settings;
  phase: Phase;
  hands: Tile[][]; // none till the dice are thrown
  bets: (number | null)[];
  sets: (Split | null)[];
  banker: number;
  dice: number[] | null;
  result: Result | null;
  chips: number[];
  hand: number;
}

export interface View extends Omit<State, "hands" | "sets"> {
  seat: number | null;
  tiles: Tile[]; // yours
  mine: Split | null;
  ready: boolean[]; // done with what's being asked now
  hands: Tile[][] | null; // everyone's, once over
  sets: (Split | null)[] | null;
}

const none = () => Array<null>(SEATS).fill(null);

function dealt(settings: Settings, before: number[], hand: number, banker: number): { state: State; events: Event[] } {
  const { chips, given } = topUp(before, settings.base);
  return {
    state: { settings, phase: "stake", hands: [], bets: none(), sets: none(), banker, dice: null, result: null, chips, hand },
    events: [{ t: "dealt", given }],
  };
}

// Whoever the dice point at, counting round from the banker, is dealt first.
export const firstDealt = (banker: number, dice: readonly number[]): number => (banker + dice.reduce((a, b) => a + b, 0) - 1) % SEATS;

// Who beat the banker.
export function compare(s: Pick<State, "settings" | "hands" | "sets" | "banker">): number[] {
  return s.hands.map((h, i) => {
    if (i === s.banker) return 0;
    if (!s.settings.small) return against(s.sets[i]!, s.sets[s.banker]!).all;
    const bank = s.hands[s.banker]!;
    return strength(h[0]!, h[1]!) > strength(bank[0]!, bank[1]!) ? 1 : -1;
  });
}

function finish(s: State): State {
  const wins = compare(s);
  const deltas = settleUp(s.chips, s.banker, wins.map((w, i) => w * s.settings.base * (s.bets[i] ?? 0)));
  return { ...s, phase: "over", result: { wins, deltas }, chips: s.chips.map((n, i) => n + deltas[i]!) };
}

const isPair = (p: unknown): p is Pair => Array.isArray(p) && p.length === 2;

export const paigow: Rules<Settings, State, Move, Event, View> = {
  id: "paigow",
  seats: SEATS,
  least: (settings) => settings.base,
  start: (settings, random) => dealt(settings, topUp(Array(SEATS).fill(0), 1).chips.with(0, settings.chips), 1, Math.floor(random() * SEATS)),
  next: (s) => dealt(s.settings, s.chips, s.hand + 1, (s.banker + 1) % SEATS),

  // Everyone chooses at once: any seat yet to may, whoever this names.
  toAct(s) {
    if (s.phase === "over") return null;
    if (s.phase === "set") return s.sets.lastIndexOf(null);
    return s.bets.findLastIndex((n, i) => n === null && i !== s.banker);
  },

  play(s, seat, move, random: Random) {
    if (s.phase === "over") return { ok: false, why: "over" };
    if (move.t !== s.phase) return { ok: false, why: "notNow" };
    if (move.t === "stake") {
      if (seat === s.banker || s.bets[seat] !== null) return { ok: false, why: "already" };
      if (!(STAKES as readonly number[]).includes(move.n)) return { ok: false, why: "notOffered" };
      const bets = s.bets.with(seat, move.n);
      const events: Event[] = [{ t: "ready", seat }];
      if (bets.some((n, i) => n === null && i !== s.banker)) return { ok: true, state: { ...s, bets }, events };
      const each = s.settings.small ? 2 : 4;
      const wall = shuffle(allTiles(), random);
      const hands = none().map((_, i) => wall.slice(i * each, (i + 1) * each));
      const state: State = { ...s, bets, hands, dice: [0, 0, 0].map(() => 1 + Math.floor(random() * 6)), phase: "set" };
      events.push({ t: "rolled" });
      return s.settings.small ? { ok: true, state: finish(state), events: [...events, { t: "over" }] } : { ok: true, state, events };
    }
    if (s.sets[seat]) return { ok: false, why: "already" };
    if (!isPair(move.low) || !isPair(move.high)) return { ok: false, why: "notYours" };
    const all = [...move.low, ...move.high];
    if (new Set(all).size !== 4 || !all.every((t) => s.hands[seat]!.includes(t))) return { ok: false, why: "notYours" };
    const sets = s.sets.with(seat, splitOf(move.low, move.high));
    const events: Event[] = [{ t: "placed", seat }];
    if (sets.includes(null)) return { ok: true, state: { ...s, sets }, events };
    return { ok: true, state: finish({ ...s, sets }), events: [...events, { t: "over" }] };
  },

  viewFor(s, seat) {
    const { hands, sets, ...open } = s;
    const over = s.phase === "over";
    return {
      ...open,
      seat,
      // (What each has staked shows once everyone has.)
      bets: s.phase === "stake" ? s.bets.map((n, i) => (i === seat ? n : null)) : s.bets,
      tiles: seat === null ? [] : (hands[seat] ?? []),
      mine: seat === null ? null : sets[seat]!,
      ready: (s.phase === "stake" ? s.bets : sets).map((x) => x !== null),
      hands: over ? hands : null,
      sets: over ? sets : null,
    };
  },
};
