// Blackjack: everyone against the dealer, each hand from a fresh six-deck
// shoe. The dealer looks for blackjack first and stands on 17; blackjack pays
// 3 to 2; double on any two cards, after a split too; split up to four hands,
// aces once and with one card each; insurance pays 2 to 1. See
// bicyclecards.com/how-to-play/blackjack and wizardofodds.com/games/blackjack.
import { fullDeck, shuffle, type Random } from "../../cards/deck";
import { rankOf, type Card } from "../../cards/card";
import { topUp } from "../chips";
import type { Rules } from "../rules";

export const LEAST = 10;
export const MOST = 5000;
const DECKS = 6;
const MAX_HANDS = 4;

export interface Settings {
  softHit: boolean; // the dealer draws to a 17 with an ace counting 11
  chips: number;
}

export interface Hand {
  cards: Card[];
  bet: number;
  done: boolean;
  split: boolean; // made by splitting: 21 in two cards is then no blackjack
}

export interface Seat {
  bet: number | null;
  insured: number | null; // what was put on it; 0 for no
  hands: Hand[];
}

export type Phase = "bet" | "insure" | "play" | "over";
export type Move = { t: "bet"; n: number } | { t: "insure"; yes: boolean } | { t: "hit" } | { t: "stand" } | { t: "double" } | { t: "split" };
export type Outcome = "blackjack" | "win" | "push" | "lose" | "bust";

export interface Result {
  hands: { outcome: Outcome; won: number }[][]; // by seat and hand
  insurance: number[];
  deltas: number[];
}

export type Event = { t: "dealt"; given: number[] } | { t: "bet"; seat: number } | { t: "cards" } | { t: "card"; seat: number } | { t: "stood"; seat: number } | { t: "over" };

export interface State {
  settings: Settings;
  phase: Phase;
  seats: Seat[];
  turn: { seat: number; hand: number } | null;
  dealer: Card[];
  shoe: Card[]; // what's to come, last first
  chips: number[]; // less what's on the table
  result: Result | null;
  hand: number;
}

export interface View extends Omit<State, "shoe"> {
  seat: number | null;
  can: { double: boolean; split: boolean }; // when it's your turn
}

export const count = (c: Card): number => Math.min(10, rankOf(c)); // aces 1
export function total(cards: readonly Card[]): { n: number; soft: boolean } {
  const n = cards.reduce((t, c) => t + count(c), 0);
  const soft = n <= 11 && cards.some((c) => rankOf(c) === 1);
  return { n: soft ? n + 10 : n, soft };
}
export const isBlackjack = (h: Pick<Hand, "cards" | "split">): boolean => !h.split && h.cards.length === 2 && total(h.cards).n === 21;

export function blackjack(size: number): Rules<Settings, State, Move, Event, View> {
  const start = (settings: Settings, random: Random, before: number[], hand: number): { state: State; events: Event[] } => {
    const { chips, given } = topUp(before, LEAST);
    // (Far more than a table can use, and quick to keep.)
    const shoe = shuffle(Array.from({ length: DECKS }, fullDeck).flat(), random).slice(0, 60 + 50 * size);
    return {
      state: { settings, phase: "bet", seats: Array.from({ length: size }, () => ({ bet: null, insured: null, hands: [] })), turn: null, dealer: [], shoe, chips, result: null, hand },
      events: [{ t: "dealt", given }],
    };
  };

  const draw = (s: State): [Card, Card[]] => [s.shoe.at(-1)!, s.shoe.slice(0, -1)];
  const spend = (s: State, seat: number, n: number): number[] => s.chips.with(seat, s.chips[seat]! - n);

  // The first hand from here on that still needs playing.
  const nextTurn = (s: State): State["turn"] => {
    for (let seat = 0; seat < size; seat++) {
      const hand = s.seats[seat]!.hands.findIndex((h) => !h.done);
      if (hand >= 0) return { seat, hand };
    }
    return null;
  };

  const finish = (s: State): State => {
    let { dealer, shoe } = s;
    const alive = s.seats.some((x) => x.hands.some((h) => total(h.cards).n <= 21 && !isBlackjack(h)));
    const natural = isBlackjack({ cards: dealer, split: false });
    if (alive && !natural)
      for (let t = total(dealer); t.n < 17 || (t.n === 17 && t.soft && s.settings.softHit); t = total(dealer)) {
        dealer = [...dealer, shoe.at(-1)!];
        shoe = shoe.slice(0, -1);
      }
    const d = total(dealer).n;
    const hands = s.seats.map((x) =>
      x.hands.map((h): Result["hands"][number][number] => {
        const n = total(h.cards).n;
        if (n > 21) return { outcome: "bust", won: -h.bet };
        if (isBlackjack(h)) return natural ? { outcome: "push", won: 0 } : { outcome: "blackjack", won: Math.floor(h.bet * 1.5) };
        if (natural || (d <= 21 && d > n)) return { outcome: "lose", won: -h.bet };
        return d === n ? { outcome: "push", won: 0 } : { outcome: "win", won: h.bet };
      }),
    );
    const insurance = s.seats.map((x) => (natural ? 2 : -1) * (x.insured ?? 0) || 0);
    const deltas = hands.map((all, i) => all.reduce((t, h) => t + h.won, insurance[i]!));
    const staked = s.seats.map((x) => x.hands.reduce((t, h) => t + h.bet, x.insured ?? 0));
    return { ...s, phase: "over", turn: null, dealer, shoe, result: { hands, insurance, deltas }, chips: s.chips.map((n, i) => n + staked[i]! + deltas[i]!) };
  };

  // Once everyone's bet, or insured: on to whoever plays, or straight to the end.
  const onward = (s: State): State => {
    if (isBlackjack({ cards: s.dealer, split: false })) return finish(s);
    const turn = nextTurn(s);
    return turn ? { ...s, phase: "play", turn } : finish(s);
  };
  const after = (state: State, events: Event[]) => ({ ok: true as const, state, events: state.phase === "over" ? [...events, { t: "over" as const }] : events });

  return {
    id: "blackjack",
    seats: size,
    least: () => LEAST,
    start: (settings, random) => start(settings, random, topUp(Array(size).fill(0), 1).chips.with(0, settings.chips), 1),
    next: (s, random) => start(s.settings, random, s.chips, s.hand + 1),

    toAct(s) {
      if (s.phase === "bet") return s.seats.findLastIndex((x) => x.bet === null);
      if (s.phase === "insure") return s.seats.findLastIndex((x) => x.insured === null);
      return s.turn?.seat ?? null;
    },

    play(s, seat, move) {
      const mine = s.seats[seat]!;
      const seats = (x: Partial<Seat>) => s.seats.with(seat, { ...mine, ...x });
      if (move.t === "bet") {
        if (s.phase !== "bet" || mine.bet !== null) return { ok: false, why: "notNow" };
        if (!Number.isInteger(move.n) || move.n < LEAST || move.n > MOST || move.n > s.chips[seat]!) return { ok: false, why: "badBet" };
        const next: State = { ...s, seats: seats({ bet: move.n }), chips: spend(s, seat, move.n) };
        const events: Event[] = [{ t: "bet", seat }];
        if (next.seats.some((x) => x.bet === null)) return after(next, events);
        const shoe = [...next.shoe];
        const hands = next.seats.map((x): Hand => ({ cards: [shoe.pop()!, shoe.pop()!], bet: x.bet!, done: false, split: false }));
        const dealer = [shoe.pop()!, shoe.pop()!];
        const dealt: State = { ...next, shoe, dealer, seats: next.seats.map((x, i) => ({ ...x, hands: [{ ...hands[i]!, done: isBlackjack(hands[i]!) }] })) };
        return after(rankOf(dealer[0]!) === 1 ? { ...dealt, phase: "insure" } : onward(dealt), [...events, { t: "cards" }]);
      }
      if (move.t === "insure") {
        if (s.phase !== "insure" || mine.insured !== null) return { ok: false, why: "notNow" };
        const n = move.yes ? Math.floor(mine.bet! / 2) : 0;
        if (n > s.chips[seat]!) return { ok: false, why: "notEnough" };
        const next: State = { ...s, seats: seats({ insured: n }), chips: spend(s, seat, n) };
        return after(next.seats.some((x) => x.insured === null) ? next : onward(next), []);
      }

      if (s.phase !== "play" || s.turn?.seat !== seat) return { ok: false, why: "notNow" };
      const at = s.turn.hand;
      const h = mine.hands[at]!;
      const put = (hands: Hand[], more: Partial<State>): State => {
        const next: State = { ...s, seats: seats({ hands }), ...more };
        const turn = nextTurn(next);
        return turn ? { ...next, turn } : finish(next);
      };
      if (move.t === "stand") return after(put(mine.hands.with(at, { ...h, done: true }), {}), [{ t: "stood", seat }]);
      const can = options(s, seat);
      if (move.t === "split") {
        if (!can.split) return { ok: false, why: "cannotSplit" };
        const shoe = [...s.shoe];
        const aces = rankOf(h.cards[0]!) === 1;
        const two = h.cards.map((c): Hand => {
          const cards = [c, shoe.pop()!];
          return { cards, bet: h.bet, done: aces || total(cards).n === 21, split: true };
        });
        return after(put(mine.hands.toSpliced(at, 1, ...two), { shoe, chips: spend(s, seat, h.bet) }), [{ t: "card", seat }]);
      }
      if (move.t === "double" && !can.double) return { ok: false, why: "cannotDouble" };
      const [c, shoe] = draw(s);
      const cards = [...h.cards, c];
      const double = move.t === "double";
      const next: Hand = { ...h, cards, bet: double ? h.bet * 2 : h.bet, done: double || total(cards).n >= 21 };
      return after(put(mine.hands.with(at, next), { shoe, chips: double ? spend(s, seat, h.bet) : s.chips }), [{ t: "card", seat }]);
    },

    viewFor(s, seat) {
      const { shoe: _, ...rest } = s;
      return { ...rest, seat, dealer: s.phase === "over" ? s.dealer : s.dealer.slice(0, 1), can: seat !== null && s.turn?.seat === seat ? options(s, seat) : { double: false, split: false } };
    },
  };
}

function options(s: State, seat: number): { double: boolean; split: boolean } {
  const { hands } = s.seats[seat]!;
  const h = hands[s.turn!.hand]!;
  const two = h.cards.length === 2 && s.chips[seat]! >= h.bet;
  return { double: two, split: two && hands.length < MAX_HANDS && count(h.cards[0]!) === count(h.cards[1]!) && !(h.split && rankOf(h.cards[0]!) === 1) };
}
