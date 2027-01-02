import { START_CHIPS } from "@allin/shared/games/chips";
import { useSyncExternalStore } from "react";
import { load, save } from "./store";

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

// Settings kept on this device, the same for every screen that uses them.
// Anything missing from what was saved, or of another type, is as it starts.
export function kept<T extends object>(key: string, start: () => T) {
  let now: T | null = null;
  const listeners = new Set<() => void>();
  const get = (): T => {
    if (now) return now;
    const saved = load(key, isObject) ?? {};
    now = start();
    for (const k of Object.keys(now) as (keyof T & string)[]) {
      const [a, b] = [now[k], saved[k]];
      if (isObject(a) && isObject(b)) now[k] = { ...a, ...b } as T[typeof k];
      else if (typeof a === typeof b) now[k] = b as T[typeof k];
    }
    return now;
  };
  const set = (change: Partial<T>) => {
    now = { ...get(), ...change };
    save(key, now);
    for (const tell of listeners) tell();
  };
  const subscribe = (tell: () => void) => {
    listeners.add(tell);
    return () => listeners.delete(tell);
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}

// For the whole app.
const SPEEDS = { slow: 1.5, medium: 1, fast: 0.55, still: 0 };
export type Speed = keyof typeof SPEEDS;
export const TABLES = ["walnut", "rosewood", "jade", "midnight", "newyear"] as const;
export type TableStyle = (typeof TABLES)[number];
export const LOOKS = ["king", "beret", "beats", "scarf", "sage", "lion"] as const;
export type Look = (typeof LOOKS)[number];
export const settings = kept("settings", () => ({
  speed: (matchMedia("(prefers-reduced-motion: reduce)").matches ? "still" : "medium") as Speed,
  sound: true,
  table: "walnut" as TableStyle,
  you: "king" as Look,
}));
// What every pause and movement is multiplied by: 0 for no motion.
export const pace = (): number => SPEEDS[settings.get().speed] ?? 1;

// Whether the first visit is over.
export const visited = kept("visited", () => ({ yes: false }));

// A game in progress. `v` goes up when its State changes shape: an older one
// is then let go, not misread.
export function savedGame<State extends object>(id: string, v: number) {
  const is = (x: unknown): x is { v: number; state: State } => isObject(x) && x.v === v && isObject(x.state);
  return { load: (): State | null => load(`${id}.game`, is)?.state ?? null, save: (state: State) => save(`${id}.game`, { v, state }) };
}

// Your play chips, the same at every table that uses them.
export const wallet = kept("wallet", () => ({ chips: START_CHIPS }));
