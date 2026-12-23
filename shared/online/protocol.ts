// What a phone and the server say to each other.
import { type GameId, isGame, type Level, LEVELS, type Settings } from "./games";

// One higher whenever a message changes shape: an older page is told to reload.
export const VERSION = 1;

// Table codes: nothing that reads like something else (no 0/O, 1/I/L, 5/S, 2/Z, 8/B).
export const CODE_LETTERS = "34679ACDEFGHJKMNPQRTUVWXY";
export const CODE_LENGTH = 4;
export function readCode(x: string): string | null {
  const code = x.trim().toUpperCase();
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
}

// Names: up to 12 characters, one line, nothing invisible.
export const NAME_LENGTH = 12;
export function readName(x: unknown): string | null {
  if (typeof x !== "string" || x.length > 100) return null;
  const clean = x.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/gu, " ").trim();
  return clean ? [...clean].slice(0, NAME_LENGTH).join("").trimEnd() : null;
}

export const TIMERS = [15, 30, 60, 0] as const; // seconds a turn; 0: as long as you like
export const PHRASES = 8; // the quick things to say, by number

export interface Setup {
  game: GameId;
  settings: Settings;
  level: Level; // the bots'
  timer: number;
}

export type ToServer =
  | { t: "hello"; v: number; name: string; token?: string }
  | ({ t: "setup" } & Partial<Setup>) // host, before a game: only what's changed
  | { t: "start" } // host: empty seats are played by bots
  | { t: "stop" } // host: back to choosing a game
  | { t: "move"; n: number; move: Record<string, unknown> } // `n`: the change it answers
  | { t: "ready" } // for the next hand
  | { t: "back" } // you'll play for yourself again
  | { t: "say"; what: number }
  | { t: "leave" };

export interface SeatView {
  name: string | null; // null: a bot
  here: boolean;
  host: boolean;
  auto: boolean; // a bot is playing for them
  ready: boolean;
}

export interface TableView extends Setup {
  code: string;
  phase: "lobby" | "playing";
  seats: SeatView[];
  you: number; // your seat
  round: number; // one higher each game started
  n: number; // one higher each change to the game
  events: { t: string }[]; // what the last change was
  view: object | null; // none before a game, or till the next deal if you sat down mid-hand
  waiting: number[]; // seats yet to act
  left: number | null; // ms till a bot acts for them (or deals the next hand)
  total: number; // out of this many
}

export type Refused = "version" | "badMessage" | "tooFast" | "notHost" | "tooMany" | "full" | "gone" | "notNow" | "late" | "notAllowed" | "server";
export type ToPhone =
  | { t: "welcome"; token: string }
  | { t: "table"; table: TableView }
  | { t: "said"; seat: number; what: number }
  | { t: "error"; why: Refused };

// How the server closes a line that isn't to be opened again.
export const CLOSED = { elsewhere: 4001, left: 4002 } as const;

const MAX_FRAME = 4000;
const TOKEN = /^[0-9a-f]{32}$/;

// One message from a phone, checked and rebuilt; null if it isn't one.
export function readMessage(frame: unknown): ToServer | null {
  if (typeof frame !== "string" || frame.length > MAX_FRAME) return null;
  let x: Record<string, unknown>;
  try {
    x = JSON.parse(frame) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (typeof x !== "object" || x === null) return null;
  switch (x.t) {
    case "hello": {
      const name = readName(x.name);
      if (!name || typeof x.v !== "number" || (x.token !== undefined && !(typeof x.token === "string" && TOKEN.test(x.token)))) return null;
      return { t: "hello", v: x.v, name, ...(x.token === undefined ? {} : { token: x.token as string }) };
    }
    case "setup":
      if ((x.game !== undefined && !isGame(x.game)) || (x.level !== undefined && !LEVELS.includes(x.level as Level)) || (x.timer !== undefined && !TIMERS.includes(x.timer as 0))) return null;
      return {
        t: "setup",
        ...(x.game === undefined ? {} : { game: x.game as GameId }),
        ...(x.settings === undefined ? {} : { settings: x.settings as Settings }),
        ...(x.level === undefined ? {} : { level: x.level as Level }),
        ...(x.timer === undefined ? {} : { timer: x.timer as number }),
      };
    case "move":
      if (!Number.isSafeInteger(x.n) || typeof x.move !== "object" || x.move === null) return null;
      return { t: "move", n: x.n as number, move: x.move as Record<string, unknown> };
    case "say":
      return Number.isInteger(x.what) && (x.what as number) >= 0 && (x.what as number) < PHRASES ? { t: "say", what: x.what as number } : null;
    case "start":
    case "stop":
    case "ready":
    case "back":
    case "leave":
      return { t: x.t };
    default:
      return null;
  }
}
