// The games that can be played online, and how to read what a phone sends
// about them: nothing from outside reaches the rules but through here.
import type { Card } from "../cards/card";
import { BASES, type Move as BankMove, type State as BankState } from "../games/banking/game";
import { BOTS as bigtwoBots } from "../games/bigtwo/bots";
import { bigTwo, DEFAULT_SETTINGS as bigtwoSettings, type Move as BigTwoMove } from "../games/bigtwo/game";
import { START_CHIPS } from "../games/chips";
import { BOTS as doudizhuBots } from "../games/doudizhu/bots";
import { DEFAULT_SETTINGS as doudizhuSettings, doudizhu, type Move as DouDizhuMove } from "../games/doudizhu/game";
import { BOTS as holdemBots } from "../games/holdem/bots";
import { BLINDS, holdem, type Move as HoldemMove } from "../games/holdem/game";
import { BOTS as niuniuBots, rules as niuniu } from "../games/niuniu/index";
import { BOTS as paigowBots } from "../games/paigow/bots";
import { BASES as PAIGOW_BASES, type Move as PaigowMove, paigow, type State as PaigowState } from "../games/paigow/game";
import type { Bot, Rules } from "../games/rules";
import { BOTS as shengjiBots } from "../games/shengji/bots";
import { DEFAULT_SETTINGS as shengjiSettings, type Move as ShengjiMove, shengji, STARTS } from "../games/shengji/game";
import { ALL } from "../games/shengji/hands";
import { BOTS as samgongBots, rules as samgong } from "../games/samgong/index";
import { BOTS as thirteenBots } from "../games/thirteen/bots";
import { DEFAULT_SETTINGS as thirteenSettings, type Move as ThirteenMove, thirteen } from "../games/thirteen/game";
import type { Rows } from "../games/thirteen/hands";

export const LEVELS = ["easy", "normal", "strong"] as const;
export type Level = (typeof LEVELS)[number];
export type Settings = Record<string, string | number | boolean>;

interface Entry<S, State, Move, Event, View> {
  rules: Rules<S, State, Move, Event, View>;
  bots: Record<Level, Bot<View, Move>>;
  settings: Settings; // to start with
  options: Record<string, readonly (string | number | boolean)[]>; // what each may be
  readMove(x: Record<string, unknown>): Move | null;
  waiting?(s: State): number[]; // where several choose at once: everyone still to
  slow?: number; // a turn takes this many times as long
}

const cards = (x: unknown, pack = 54, most = 20): Card[] | null =>
  Array.isArray(x) && x.length > 0 && x.length <= most && x.every((c) => Number.isInteger(c) && c >= 0 && c < pack) && new Set(x).size === x.length ? (x as Card[]) : null;
const whole = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const either = [true, false];
const missing = (all: readonly unknown[]): number[] => all.flatMap((x, i) => (x === null ? [i] : []));

const play = (x: Record<string, unknown>): { t: "play"; cards: Card[] } | { t: "pass" } | null => {
  if (x.t === "pass") return { t: "pass" };
  const c = x.t === "play" ? cards(x.cards) : null;
  return c && { t: "play", cards: c };
};

const bank = (rules: typeof samgong, bots: typeof samgongBots): Entry<never, BankState, BankMove, never, never> => ({
  rules: rules as never,
  bots: bots as never,
  settings: { bidding: false, base: 20 },
  options: { bidding: either, base: BASES },
  readMove: (x) => ((x.t === "bid" || x.t === "stake") && whole(x.n) ? { t: x.t, n: x.n } : null),
  waiting: (s) => (s.phase === "over" ? [] : s.phase === "bid" ? missing(s.bids) : missing(s.stakes).filter((i) => i !== s.banker)),
});

const all = {
  bigtwo: {
    rules: bigTwo, bots: bigtwoBots, settings: { ...bigtwoSettings },
    options: { straights: ["two", "ace"], flushes: ["suit", "rank"], lead: ["winner", "threeOfDiamonds"], passing: ["again", "out"], multiply: either, topCard: either },
    readMove: (x: Record<string, unknown>): BigTwoMove | null => play(x),
  },
  doudizhu: {
    rules: doudizhu, bots: doudizhuBots, settings: { ...doudizhuSettings }, options: { spring: either },
    readMove: (x: Record<string, unknown>): DouDizhuMove | null => (x.t === "bid" ? (whole(x.n) && x.n <= 3 ? { t: "bid", n: x.n as 0 | 1 | 2 | 3 } : null) : play(x)),
  },
  thirteen: {
    rules: thirteen, bots: thirteenBots, settings: { ...thirteenSettings }, options: { gun: either, homeRun: either, specials: either }, slow: 3,
    readMove(x: Record<string, unknown>): ThirteenMove | null {
      if (x.t === "special") return { t: "special" };
      if (x.t !== "set" || !Array.isArray(x.rows) || x.rows.length !== 3) return null;
      const rows = x.rows.map((r) => cards(r));
      return rows.some((r) => !r) ? null : { t: "set", rows: rows as Rows };
    },
    waiting: (s: { laid: unknown[] }) => missing(s.laid),
  },
  samgong: bank(samgong, samgongBots),
  holdem: {
    rules: holdem, bots: holdemBots, settings: { blind: 100 }, options: { blind: BLINDS },
    readMove: (x: Record<string, unknown>): HoldemMove | null => (x.t === "fold" || x.t === "call" ? { t: x.t } : x.t === "raise" && whole(x.to) ? { t: "raise", to: x.to } : null),
  },
  niuniu: bank(niuniu, niuniuBots),
  paigow: {
    rules: paigow, bots: paigowBots, settings: { small: false, base: 20 }, options: { small: either, base: PAIGOW_BASES }, slow: 2,
    readMove(x: Record<string, unknown>): PaigowMove | null {
      if (x.t === "stake") return whole(x.n) ? { t: "stake", n: x.n } : null;
      const [low, high] = [cards(x.low), cards(x.high)];
      return x.t === "set" && low?.length === 2 && high?.length === 2 ? { t: "set", low: [low[0]!, low[1]!], high: [high[0]!, high[1]!] } : null;
    },
    waiting: (s: PaigowState) => (s.phase === "over" ? [] : s.phase === "set" ? missing(s.sets) : missing(s.bets).filter((i) => i !== s.banker)),
  },
  shengji: {
    rules: shengji, bots: shengjiBots, settings: { ...shengjiSettings }, options: { from: STARTS, noTrump: either, stops: either }, slow: 2,
    readMove(x: Record<string, unknown>): ShengjiMove | null {
      if (x.t === "wait") return { t: "wait" };
      const c = cards(x.cards, ALL, 25);
      return c && (x.t === "call" || x.t === "bury" || x.t === "play") ? { t: x.t, cards: c } : null;
    },
  },
};

export type GameId = keyof typeof all;
export const ONLINE = all as unknown as Record<GameId, Entry<Settings, object, unknown, { t: string }, object>>;
export const GAME_IDS = Object.keys(all) as GameId[];
export const isGame = (x: unknown): x is GameId => typeof x === "string" && Object.hasOwn(all, x);

// Whatever was sent, as settings this game has: anything odd is as it starts.
export function readSettings(game: GameId, x: unknown): Settings {
  const { settings, options } = ONLINE[game];
  const from = (typeof x === "object" && x !== null ? x : {}) as Settings;
  return Object.fromEntries(Object.entries(settings).map(([k, usual]) => [k, options[k]!.includes(from[k]!) ? from[k]! : usual]));
}

// (Online, everyone starts with the same chips: the table's, not their own.)
export const startOf = (settings: Settings): Settings => ({ ...settings, chips: START_CHIPS });
