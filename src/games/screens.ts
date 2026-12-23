import { type ComponentType, createElement, lazy, type ReactElement } from "react";
import { GAMES } from "./registry";

type Loaded = { default: ComponentType };
const loaded = new Map<string, Loaded>();
const fetchScreen = (id: string, load: () => Promise<Loaded>) => load().then((m) => (loaded.set(id, m), m));

// Each game's screen, its code fetched when first opened. Fetched already, it
// shows at once: `lazy` is handed an answer that doesn't keep it waiting.
export const SCREENS = new Map<string, ReactElement>(
  GAMES.flatMap((g) => {
    if (!g.load) return [];
    const load = g.load;
    const at = () => {
      const m = loaded.get(g.id);
      return m ? ({ then: (ok: (m: Loaded) => void) => ok(m) } as unknown as Promise<Loaded>) : fetchScreen(g.id, load);
    };
    return [[g.id, createElement(lazy(at))] as const];
  }),
);

// Every game's code, once the lobby has nothing better to do.
export function fetchAhead(): void {
  const all = () => { for (const g of GAMES) if (g.load && !loaded.has(g.id)) void fetchScreen(g.id, g.load).catch(() => {}); };
  if ("requestIdleCallback" in window) requestIdleCallback(all, { timeout: 2000 });
  else setTimeout(all, 600);
}
