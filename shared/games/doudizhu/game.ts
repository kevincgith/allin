// 鬥地主: three seats, 54 cards. Bid for landlord; the landlord takes the
// three cards set aside and plays alone against the other two.
//
// Rules as at pagat.com/climbing/doudizhu.html: bids of 1 to 3, each higher
// than the last; every bomb or rocket doubles the stake, and so does a win
// in which the other side never got going (春天, 反春天).
import type { Card } from "../../cards/card";
import { deal, deckWithJokers, shuffle, type Random } from "../../cards/deck";
import type { Rules } from "../rules";
import { beats, byPower, count, type Hand, isBomb, readings, shapes, cardsFor } from "./hands";

export const SEATS = 3;

export interface Settings {
  spring: boolean; // 春天 and 反春天 double the stake
}
export const DEFAULT_SETTINGS: Settings = { spring: true };

export type Move = { t: "bid"; n: 0 | 1 | 2 | 3 } | { t: "play"; cards: Card[] } | { t: "pass" };

export interface Result {
  winner: number; // who went out
  landlordWon: boolean;
  spring: boolean;
  stake: number; // what each peasant won or lost
  deltas: number[];
}

export type Event =
  | { t: "dealt" }
  | { t: "redealt" } // nobody bid
  | { t: "bid"; seat: number; n: number }
  | { t: "landlord"; seat: number }
  | { t: "played"; seat: number; cards: Card[]; bomb: boolean }
  | { t: "passed"; seat: number }
  | { t: "trick"; seat: number }
  | { t: "over"; result: Result };

export interface Turn {
  seat: number;
  cards: Card[] | null;
}

export interface State {
  settings: Settings;
  hands: Card[][];
  kitty: Card[]; // 底牌: the landlord's too, once there is one
  turn: number;
  bids: (number | null)[]; // by seat; null: not bid yet
  landlord: number | null; // null: still bidding
  bid: number; // the highest so far
  bombs: number;
  top: (Hand & { seat: number }) | null;
  passes: number; // in a row
  turns: Turn[];
  round: number;
  result: Result | null;
  scores: number[];
  hand: number;
  deal: number; // counts every deal, thrown-in ones too
}

export interface View extends Omit<State, "hands" | "kitty"> {
  seat: number | null;
  cards: Card[];
  counts: number[];
  kitty: Card[] | null; // face up once there's a landlord
  shown: Card[][] | null;
}

const after = (seat: number) => (seat + 1) % SEATS;
export const stake = (s: Pick<State, "bid" | "bombs">): number => Math.max(1, s.bid) * 2 ** s.bombs;

function dealt(settings: Settings, random: Random, scores: number[], hand: number, count: number): State {
  const { hands, rest } = deal(shuffle(deckWithJokers(), random), SEATS, 17);
  return {
    settings, hands: hands.map((h) => h.sort(byPower)), kitty: rest.sort(byPower), turn: Math.floor(random() * SEATS),
    bids: [null, null, null], landlord: null, bid: 0, bombs: 0, top: null, passes: 0, turns: [], round: 0, result: null, scores, hand, deal: count,
  };
}

// The reading of these cards that can be played now, or null.
export function reading(top: Hand | null, cards: readonly Card[]): Hand | null {
  return readings(cards).find((h) => !top || beats(h, top)) ?? null;
}

// Every hand that can be played now, one for each choice of ranks.
export function legalHands(top: Hand | null, cards: readonly Card[]): Hand[] {
  return shapes(count(cards), top ?? undefined)
    .filter((h) => !top || beats({ ...h, cards: [] }, top))
    .map(({ kind, len, power, used }) => ({ kind, len, power, cards: cardsFor({ used }, cards) }));
}

export const doudizhu: Rules<Settings, State, Move, Event, View> = {
  id: "doudizhu",
  seats: SEATS,

  start: (settings, random) => ({ state: dealt(settings, random, [0, 0, 0], 1, 1), events: [{ t: "dealt" }] }),
  next: (s, random) => {
    if (!s.result) throw new Error("The hand isn't over");
    return { state: dealt(s.settings, random, s.scores, s.hand + 1, s.deal + 1), events: [{ t: "dealt" }] };
  },

  toAct: (s) => (s.result ? null : s.turn),

  play(s, seat, move, random) {
    if (s.result) return { ok: false, why: "over" };
    if (seat !== s.turn) return { ok: false, why: "notYourTurn" };

    if (s.landlord === null) {
      if (move.t !== "bid" || ![0, 1, 2, 3].includes(move.n)) return { ok: false, why: "bidFirst" };
      if (move.n !== 0 && move.n <= s.bid) return { ok: false, why: "bidHigher" };
      const bids = s.bids.with(seat, move.n);
      const bid = Math.max(s.bid, move.n);
      const events: Event[] = [{ t: "bid", seat, n: move.n }];
      if (bid < 3 && bids.includes(null)) return { ok: true, state: { ...s, bids, bid, turn: after(seat) }, events };
      if (bid === 0) {
        events.push({ t: "redealt" });
        return { ok: true, state: dealt(s.settings, random, s.scores, s.hand, s.deal + 1), events };
      }
      const landlord = bids.indexOf(bid);
      events.push({ t: "landlord", seat: landlord });
      const hands = s.hands.with(landlord, [...s.hands[landlord]!, ...s.kitty].sort(byPower));
      return { ok: true, state: { ...s, bids, bid, landlord, hands, turn: landlord }, events };
    }

    if (move.t === "pass") {
      if (!s.top) return { ok: false, why: "mustLead" };
      const turns = [...s.turns, { seat, cards: null }];
      const events: Event[] = [{ t: "passed", seat }];
      const next = after(seat);
      if (s.passes + 1 < SEATS - 1) return { ok: true, state: { ...s, turn: next, passes: s.passes + 1, turns }, events };
      events.push({ t: "trick", seat: next });
      return { ok: true, state: { ...s, turn: next, top: null, passes: 0, turns, round: turns.length }, events };
    }
    if (move.t !== "play") return { ok: false, why: "bidding is over" };

    const own = s.hands[seat]!;
    if (!Array.isArray(move.cards) || !move.cards.every((c) => own.includes(c))) return { ok: false, why: "notYours" };
    if (readings(move.cards).length === 0) return { ok: false, why: "notAHand" };
    const hand = reading(s.top, move.cards);
    if (!hand) return { ok: false, why: "low" };

    const hands = s.hands.with(seat, own.filter((c) => !hand.cards.includes(c)));
    const turns = [...s.turns, { seat, cards: hand.cards }];
    const bomb = isBomb(hand);
    const events: Event[] = [{ t: "played", seat, cards: hand.cards, bomb }];
    const state: State = { ...s, hands, turns, top: { ...hand, seat }, passes: 0, bombs: s.bombs + (bomb ? 1 : 0), turn: after(seat) };
    if (hands[seat]!.length > 0) return { ok: true, state, events };

    // Out. 春天: no peasant ever played; 反春天: the landlord never did again.
    const landlordWon = seat === s.landlord;
    const landlordPlays = turns.filter((t) => t.cards && t.seat === s.landlord).length;
    const plays = turns.filter((t) => t.cards).length;
    const spring = s.settings.spring && (landlordWon ? plays === landlordPlays : landlordPlays === 1);
    const each = stake(state) * (spring ? 2 : 1);
    const deltas = hands.map((_, i) => (i === s.landlord ? 2 : -1) * (landlordWon ? each : -each));
    const result: Result = { winner: seat, landlordWon, spring, stake: each, deltas };
    events.push({ t: "over", result });
    return { ok: true, state: { ...state, turn: seat, result, scores: s.scores.map((p, i) => p + deltas[i]!) }, events };
  },

  viewFor(s, seat) {
    const { hands, kitty, ...open } = s;
    return { ...open, seat, cards: seat === null ? [] : hands[seat]!, counts: hands.map((h) => h.length), kitty: s.landlord === null ? null : kitty, shown: s.result ? hands : null };
  },
};
