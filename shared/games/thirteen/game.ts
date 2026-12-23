// 十三張 (Chinese poker): everyone lays 13 cards out in three rows, then each
// two players compare row by row.
//
// Hong Kong rules, as at zh.wikipedia.org/wiki/十三張 and
// pagat.com/partition/pusoy.html: a row won is worth 1; three of a kind in
// front 3; a full house in the middle 2; four of a kind 4 at the back, 8 in
// the middle; a straight flush 5 and 10. Special hands (報到) win at once.
import type { Card } from "../../cards/card";
import { deal, fullDeck, shuffle, type Random } from "../../cards/deck";
import { pokerValue } from "../../cards/poker";
import type { Rules } from "../rules";
import { inOrder, outranks, type Rows, SPECIALS, special, type Special, worth } from "./hands";

export const SEATS = 4;

export interface Settings {
  gun: boolean; // 打槍: winning all three rows off someone counts double
  homeRun: boolean; // 全壘打: doing it to all three doubles it again
  specials: boolean; // 報到
}
export const DEFAULT_SETTINGS: Settings = { gun: true, homeRun: false, specials: true };

export type Move = { t: "set"; rows: Rows } | { t: "special" };

export interface Laid {
  rows: Rows;
  special: Special | null;
}

export interface Result {
  rows: number[][]; // [seat][row]: points won or lost on it, before any doubling
  guns: [by: number, at: number][];
  homeRun: number | null;
  deltas: number[];
}

export type Event = { t: "dealt" } | { t: "placed"; seat: number } | { t: "over"; result: Result };

export interface State {
  settings: Settings;
  hands: Card[][];
  laid: (Laid | null)[];
  result: Result | null;
  scores: number[];
  hand: number;
}

export interface View {
  settings: Settings;
  seat: number | null;
  cards: Card[];
  mine: Laid | null;
  ready: boolean[]; // by seat: laid out, face down
  laid: Laid[] | null; // everyone's, once all are
  result: Result | null;
  scores: number[];
  hand: number;
}

const dealt = (settings: Settings, random: Random, scores: number[], hand: number): State => ({
  settings, hands: deal(shuffle(fullDeck(), random), SEATS, 13).hands, laid: [null, null, null, null], result: null, scores, hand,
});

// What `a` wins off `b`, row by row; and whether it was all three.
export function compare(a: Laid, b: Laid): { rows: [number, number, number]; swept: boolean } {
  const rows = a.rows.map((r, i) => {
    const [x, y] = [pokerValue(r), pokerValue(b.rows[i]!)];
    return x > y ? worth(i, x) : x < y ? -worth(i, y) : 0;
  }) as [number, number, number];
  return { rows, swept: rows.every((n) => n > 0) };
}

export function settle(laid: readonly Laid[], s: Settings): Result {
  const rows = laid.map(() => [0, 0, 0]);
  const deltas = laid.map(() => 0);
  const guns: [number, number][] = [];
  const pays: number[][] = laid.map(() => laid.map(() => 0));
  laid.forEach((a, i) => laid.forEach((b, j) => {
    if (i === j) return;
    if (a.special || b.special) {
      if (a.special && (!b.special || outranks(a.special, b.special))) pays[i]![j] = SPECIALS[a.special];
      return;
    }
    const c = compare(a, b);
    c.rows.forEach((n, r) => (rows[i]![r]! += n));
    const sum = c.rows.reduce((x, y) => x + y, 0);
    if (c.swept && s.gun) guns.push([i, j]);
    if (sum > 0) pays[i]![j] = sum * (c.swept && s.gun ? 2 : 1);
  }));
  const all = s.gun && s.homeRun ? laid.findIndex((_, i) => guns.filter(([by]) => by === i).length === SEATS - 1) : -1;
  pays.forEach((to, i) => to.forEach((n, j) => {
    const p = i === all ? n * 2 : n;
    deltas[i]! += p;
    deltas[j]! -= p;
  }));
  return { rows, guns, homeRun: all < 0 ? null : all, deltas };
}

export const thirteen: Rules<Settings, State, Move, Event, View> = {
  id: "thirteen",
  seats: SEATS,
  start: (settings, random) => ({ state: dealt(settings, random, [0, 0, 0, 0], 1), events: [{ t: "dealt" }] }),
  next: (s, random) => ({ state: dealt(s.settings, random, s.scores, s.hand + 1), events: [{ t: "dealt" }] }),

  // Everyone lays out at once: any seat yet to may, whoever this names.
  toAct: (s) => (s.result ? null : s.laid.lastIndexOf(null)),

  play(s, seat, move) {
    if (s.result) return { ok: false, why: "over" };
    if (s.laid[seat]) return { ok: false, why: "alreadyLaid" };
    const own = s.hands[seat]!;
    let mine: Laid;
    if (move.t === "special") {
      const found = s.settings.specials ? special(own) : null;
      if (!found) return { ok: false, why: "notSpecial" };
      mine = { rows: found.rows, special: found.kind };
    } else {
      const rows = move.rows;
      const cards = Array.isArray(rows) ? rows.flat() : [];
      if (rows.length !== 3 || rows[0].length !== 3 || rows[1].length !== 5 || rows[2].length !== 5 || new Set(cards).size !== 13 || !cards.every((c) => own.includes(c))) return { ok: false, why: "notYours" };
      if (!inOrder(rows)) return { ok: false, why: "outOfOrder" };
      mine = { rows, special: null };
    }
    const laid = s.laid.with(seat, mine);
    const events: Event[] = [{ t: "placed", seat }];
    if (laid.includes(null)) return { ok: true, state: { ...s, laid }, events };
    const result = settle(laid as Laid[], s.settings);
    events.push({ t: "over", result });
    return { ok: true, state: { ...s, laid, result, scores: s.scores.map((p, i) => p + result.deltas[i]!) }, events };
  },

  viewFor: (s, seat) => ({
    settings: s.settings, seat, cards: seat === null ? [] : s.hands[seat]!, mine: seat === null ? null : s.laid[seat]!,
    ready: s.laid.map((l) => l !== null), laid: s.result ? (s.laid as Laid[]) : null, result: s.result, scores: s.scores, hand: s.hand,
  }),
};
