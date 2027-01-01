// 升級 (拖拉機, 八十分): two against two with two packs, playing for levels
// from 2 up to ace.
//
// Rules as at zh.wikipedia.org/zh-hk/升級_(撲克牌) and pagat.com/kt5/tractor.html.
// Where they differ: a throw that fails leads its smallest beatable part and
// costs nothing more; when nobody calls, the first card of the kitty sets the
// suit (or, in the first hand, it's dealt again); and the kitty counts twice
// over for each card of the longest run that won the last trick.
import { BLACK_JOKER, type Card, isJoker, RED_JOKER, type Suit, suitOf } from "../../cards/card";
import { type Random, shuffle } from "../../cards/deck";
import type { Rules } from "../rules";
import { ALL, beaten, follows, groupOf, partsOf, pip, points, print, sizeOf, sorted, TOP, type Trump, winnerOf } from "./hands";

export const SEATS = 4;
export const KITTY = 8;
export const EACH = 25;
const BATCH = 5; // cards each between chances to call

export const STARTS = [0, 4, 8] as const; // from 2, 6 or 10
export interface Settings {
  from: number; // the level both sides start at
  noTrump: boolean; // a pair of jokers may call no trump suit
  stops: boolean; // 5, 10 and K can't be skipped
}
export const DEFAULT_SETTINGS: Settings = { from: 0, noTrump: true, stops: false };

export type Move = { t: "call"; cards: Card[] } | { t: "wait" } | { t: "bury"; cards: Card[] } | { t: "play"; cards: Card[] };

export interface Call { seat: number; cards: Card[]; strength: number }
export interface Play { seat: number; cards: Card[] }

export interface Result {
  points: number; // what the other side took, the kitty included
  kitty: number; // what was in it
  times: number; // how many times over it counted: 0 if the dealer's side kept it
  held: boolean; // the dealer's side kept the deal
  up: number; // levels gained by whoever deals next
  levels: [number, number]; // from here on
  champion: number | null; // the side that has gone all the way
  deltas: number[];
}

export type Event =
  | { t: "dealt" }
  | { t: "batch" } // a few more cards each
  | { t: "redealt" }
  | { t: "called"; seat: number; cards: Card[] }
  | { t: "waited" }
  | { t: "trump"; dealer: number; suit: Suit | null }
  | { t: "buried"; seat: number }
  | { t: "played"; seat: number; cards: Card[] }
  | { t: "thrown"; seat: number; tried: Card[] } // and only part of it led
  | { t: "taken"; seat: number; points: number }
  | { t: "over"; result: Result };

export interface State {
  settings: Settings;
  phase: "deal" | "bury" | "play" | "over";
  levels: [number, number]; // seats 0 and 2, seats 1 and 3
  level: number; // the one this hand is played at
  dealer: number | null; // null: whoever calls, in the first hand
  deck: Card[]; // still to be dealt
  hands: Card[][]; // (in the order they came, until all have)
  kitty: Card[]; // and then what the dealer buried
  call: Call | null;
  said: (string | null)[]; // what each has let pass
  suit: Suit | null; // the trumps
  turned: Card | null; // the card that set them, if nobody called
  turn: number;
  turns: Play[];
  round: number; // where the trick under way starts in `turns`
  points: number; // taken by the side without the deal
  result: Result | null;
  hand: number;
  deal: number;
}

export interface View extends Omit<State, "hands" | "deck" | "kitty" | "said"> {
  seat: number | null;
  cards: Card[];
  counts: number[];
  left: number; // cards still to be dealt
  kitty: Card[] | null; // the dealer's own secret until the end
}

const after = (seat: number): number => (seat + 1) % SEATS;
export const sideOf = (seat: number): 0 | 1 => (seat % 2) as 0 | 1;
export const trumpOf = (s: Pick<State, "level" | "suit">): Trump => ({ level: s.level, suit: s.suit });

// Everything a seat could call now. One card of the level names its suit; a
// pair of them is stronger, then a pair of black jokers, then of red ones.
export function calls(s: Pick<State, "settings" | "level" | "call">, seat: number, hand: readonly Card[]): Call[] {
  const out: Call[] = [];
  const now = s.call?.strength ?? 0;
  const mine = s.call?.seat === seat;
  for (const suit of [3, 2, 1, 0] as const) {
    const own = hand.filter((c) => !isJoker(print(c)) && pip(c) === s.level && suitOf(print(c)) === suit);
    if (mine && suitOf(print(s.call!.cards[0]!)) !== suit) continue; // (your own call can only be made stronger)
    if (own.length && now < 1) out.push({ seat, cards: own.slice(0, 1), strength: 1 });
    if (own.length === 2 && now < 2) out.push({ seat, cards: own, strength: 2 });
  }
  if (s.settings.noTrump && !mine)
    for (const [joker, strength] of [[BLACK_JOKER, 3], [RED_JOKER, 4]] as const) {
      const own = hand.filter((c) => print(c) === joker);
      if (own.length === 2 && now < strength) out.push({ seat, cards: own, strength });
    }
  return out;
}

// (Asked again only when there's something new to say, or it's the last chance.)
const saying = (s: State, seat: number): string | null => {
  const all = calls(s, seat, s.hands[seat]!);
  return all.length ? `${all.map((c) => c.cards.join("+")).join()}|${s.call?.strength ?? 0}|${!s.deck.length && !s.call ? "last" : ""}` : null;
};

function dealt(settings: Settings, random: Random, from: Pick<State, "levels" | "dealer" | "hand" | "deal">, events: Event[]): State {
  const pack = shuffle(Array.from({ length: ALL }, (_, i) => i), random);
  const first = from.dealer ?? Math.floor(random() * SEATS);
  events.push({ t: "dealt" });
  return deal({
    settings, phase: "deal", levels: from.levels, level: from.levels[sideOf(first)], dealer: from.dealer, deck: pack.slice(KITTY), hands: [[], [], [], []], kitty: pack.slice(0, KITTY),
    call: null, said: [null, null, null, null], suit: null, turned: null, turn: first, turns: [], round: 0, points: 0, result: null, hand: from.hand, deal: from.deal,
  }, random, events);
}

// Deals on until someone has something they could call, or it's all out.
function deal(s: State, random: Random, events: Event[]): State {
  for (;;) {
    for (let i = 0; i < SEATS; i++) {
      const seat = (s.turn + i) % SEATS;
      const now = saying(s, seat);
      if (now && now !== s.said[seat]) return { ...s, turn: seat };
    }
    if (!s.deck.length) break;
    const n = BATCH * SEATS;
    s = { ...s, hands: s.hands.map((h, i) => [...h, ...s.deck.slice(0, n).filter((_, k) => k % SEATS === i)]), deck: s.deck.slice(n) };
    events.push({ t: "batch" });
  }
  if (!s.call && s.dealer === null) {
    events.splice(0, events.length, ...events.filter((e) => e.t !== "batch"), { t: "redealt" });
    return dealt(s.settings, random, { ...s, deal: s.deal + 1 }, events);
  }
  const turned = s.call ? null : s.kitty.find((c) => !isJoker(print(c)))!;
  const shown = print(s.call ? s.call.cards[0]! : turned!);
  const suit = isJoker(shown) ? null : suitOf(shown);
  const dealer = s.dealer ?? s.call!.seat;
  events.push({ t: "trump", dealer, suit });
  const t = { level: s.level, suit };
  return { ...s, phase: "bury", suit, turned, dealer, turn: dealer, hands: s.hands.map((h, i) => sorted(i === dealer ? [...h, ...s.kitty] : h, t)) };
}

const STOPS = [3, 8, 11]; // 5, 10 and K
// Up so many levels, but never past one that has to be played.
export function climb(level: number, up: number, stops: boolean, deals: boolean): number {
  const stop = (l: number) => l === TOP || (stops && STOPS.includes(l));
  if (!deals && stop(level)) return level; // (it has to be won with the deal)
  for (let i = 0; i < up; i++) {
    level++;
    if (stop(level)) break;
  }
  return level;
}

// What the side without the deal took, as levels: who deals next, and how far they go up.
export function worth(taken: number): { held: boolean; up: number } {
  if (taken >= 80) return { held: false, up: Math.min(3, Math.floor((taken - 80) / 40)) };
  return { held: true, up: taken === 0 ? 3 : taken < 40 ? 2 : 1 };
}

function finish(s: State, last: Play[], winner: number): Result {
  const dealers = sideOf(s.dealer!);
  const kitty = points(s.kitty);
  const times = sideOf(winner) === dealers ? 0 : 2 * sizeOf(partsOf(last[0]!.cards, trumpOf(s))[0]!.len);
  const total = s.points + kitty * times;
  const { held, up } = worth(total);
  const side = held ? dealers : ((1 - dealers) as 0 | 1);
  const to = climb(s.levels[side], up, s.settings.stops, held);
  const champion = to > TOP ? side : null;
  const levels: [number, number] = [...s.levels];
  levels[side] = Math.min(to, TOP);
  return { points: total, kitty, times, held, up: to - s.levels[side], levels, champion, deltas: s.hands.map((_, i) => (sideOf(i) === side ? 1 : -1) * Math.max(1, up)) };
}

export const shengji: Rules<Settings, State, Move, Event, View> = {
  id: "shengji",
  seats: SEATS,

  start(settings, random) {
    const events: Event[] = [];
    return { state: dealt(settings, random, { levels: [settings.from, settings.from], dealer: null, hand: 1, deal: 1 }, events), events };
  },
  next(s, random) {
    if (!s.result) throw new Error("The hand isn't over");
    const { levels, held, champion } = s.result;
    const on = { hand: s.hand + 1, deal: s.deal + 1 };
    const events: Event[] = [];
    const { from } = s.settings;
    const state = dealt(s.settings, random, champion === null ? { levels, dealer: (s.dealer! + (held ? 2 : 1)) % SEATS, ...on } : { levels: [from, from], dealer: null, ...on }, events);
    return { state, events };
  },

  toAct: (s) => (s.result ? null : s.turn),

  play(s, seat, move, random) {
    if (s.result) return { ok: false, why: "over" };
    if (seat !== s.turn) return { ok: false, why: "notYourTurn" };
    const own = s.hands[seat]!;

    if (s.phase === "deal") {
      if (move.t === "wait") {
        const events: Event[] = [{ t: "waited" }];
        return { ok: true, state: deal({ ...s, said: s.said.with(seat, saying(s, seat)), turn: after(seat) }, random, events), events };
      }
      if (move.t !== "call" || !Array.isArray(move.cards)) return { ok: false, why: "callFirst" };
      const key = [...move.cards].map(print).sort().join();
      const call = calls(s, seat, own).find((c) => c.cards.map(print).sort().join() === key);
      if (!call) return { ok: false, why: "low" };
      const events: Event[] = [{ t: "called", seat, cards: call.cards }];
      return { ok: true, state: deal({ ...s, call, turn: after(seat) }, random, events), events };
    }

    if ((move.t !== "bury" && move.t !== "play") || !Array.isArray(move.cards)) return { ok: false, why: "notNow" };
    const { cards } = move;
    if (!cards.length || new Set(cards).size !== cards.length || !cards.every((c) => own.includes(c))) return { ok: false, why: "notYours" };
    const rest = (gone: readonly Card[]) => s.hands.with(seat, own.filter((c) => !gone.includes(c)));

    if (s.phase === "bury") {
      if (move.t !== "bury") return { ok: false, why: "buryFirst" };
      if (cards.length !== KITTY) return { ok: false, why: "buryEight" };
      return { ok: true, state: { ...s, phase: "play", kitty: [...cards], hands: rest(cards) }, events: [{ t: "buried", seat }] };
    }
    if (move.t !== "play") return { ok: false, why: "notNow" };

    const t = trumpOf(s);
    const trick = s.turns.slice(s.round);
    const events: Event[] = [];
    let led = cards;
    if (!trick.length) {
      const g = groupOf(cards[0]!, t);
      if (cards.some((c) => groupOf(c, t) !== g)) return { ok: false, why: "oneSuit" };
      const parts = partsOf(cards, t);
      if (parts.length > 1) {
        const short = parts.filter((p) => s.hands.some((h, i) => i !== seat && beaten(p, g, h, t)));
        if (short.length) {
          led = short.sort((a, b) => a.len - b.len || a.top - b.top)[0]!.cards;
          events.push({ t: "thrown", seat, tried: [...cards] });
        }
      }
    } else if (!follows(own, trick[0]!.cards, cards, t)) return { ok: false, why: cards.length === trick[0]!.cards.length ? "mustFollow" : "sameCount" };

    events.push({ t: "played", seat, cards: [...led] });
    const play: Play = { seat, cards: [...led] };
    const state: State = { ...s, hands: rest(led), turns: [...s.turns, play], turn: after(seat) };
    if (trick.length + 1 < SEATS) return { ok: true, state, events };

    const all = [...trick, play];
    const winner = all[winnerOf(all, t)]!.seat;
    const won = points(all.flatMap((p) => p.cards));
    events.push({ t: "taken", seat: winner, points: won });
    state.turn = winner;
    state.round = state.turns.length;
    if (sideOf(winner) !== sideOf(s.dealer!)) state.points += won;
    if (state.hands[winner]!.length) return { ok: true, state, events };
    const result = finish(state, all, winner);
    events.push({ t: "over", result });
    return { ok: true, state: { ...state, phase: "over", result }, events };
  },

  viewFor(s, seat) {
    const { hands, deck, kitty, said: _, ...open } = s;
    const secret = s.result || (seat !== null && seat === s.dealer && s.phase !== "deal");
    return { ...open, seat, cards: seat === null ? [] : hands[seat]!, counts: hands.map((h) => h.length), left: deck.length, kitty: secret ? kitty : null };
  },
};
