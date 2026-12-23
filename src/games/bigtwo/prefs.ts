import { LEVELS, type Level } from "@allin/shared/games/bigtwo/bots";
import { DEFAULT_SETTINGS, type Settings, type State } from "@allin/shared/games/bigtwo/game";
import { load, save } from "../../store";

export const SPEEDS = { slow: 1.5, medium: 1, fast: 0.55, still: 0 } as const;
export type Speed = keyof typeof SPEEDS;

export interface Prefs {
  level: Level;
  speed: Speed;
  sound: boolean;
  autoPass: boolean;
  sort: "rank" | "suit";
  rules: Settings; // for the next new game
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

export function loadPrefs(): Prefs {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start: Prefs = { level: "normal", speed: calm ? "still" : "medium", sound: true, autoPass: false, sort: "rank", rules: DEFAULT_SETTINGS };
  const saved = load("bigtwo.prefs", isObject);
  if (!saved) return start;
  // Anything missing or no longer offered falls back to its default.
  const p = { ...start, ...saved, rules: { ...start.rules, ...(isObject(saved.rules) ? saved.rules : {}) } } as Prefs;
  if (!LEVELS.includes(p.level)) p.level = start.level;
  if (!(p.speed in SPEEDS)) p.speed = start.speed;
  return p;
}

// The latest, for the bots: a change of level counts from their next turn.
let now: Prefs | null = null;
export const currentPrefs = (): Prefs => (now ??= loadPrefs());
export function savePrefs(p: Prefs): void {
  now = p;
  save("bigtwo.prefs", p);
}

// The game in progress. `v` goes up if State ever changes shape: an older
// one is then let go, not misread.
const V = 1;
const isSaved = (x: unknown): x is { v: number; state: State } =>
  isObject(x) && x.v === V && isObject(x.state) && Array.isArray(x.state.hands) && x.state.hands.length === 4 && Array.isArray(x.state.scores);

export const loadGame = (): State | null => load("bigtwo.game", isSaved)?.state ?? null;
export const saveGame = (state: State) => save("bigtwo.game", { v: V, state });
