import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { pace } from "./settings";

// The address after "#/", in parts: "#/bigtwo/ABCD" -> ["bigtwo", "ABCD"].
export const parseRoute = (hash: string): string[] => hash.replace(/^#?\/?/, "").split("/").filter(Boolean);

// One screen opens out of the place that was tapped, where the browser can do
// that; the way back closes. Elsewhere, and with no motion, it just changes.
function subscribe(tell: () => void): () => void {
  const root = document.documentElement;
  // (Set on the page only as it changes: it restyles every card there is.)
  let from: PointerEvent | null = null;
  const pressed = (e: PointerEvent) => {
    from = e;
  };
  const changed = () => {
    if (!("startViewTransition" in document) || !pace() || document.hidden) return tell();
    if (from) {
      root.style.setProperty("--from-x", `${from.clientX}px`);
      root.style.setProperty("--from-y", `${from.clientY}px`);
    }
    root.dataset.going = parseRoute(location.hash).length ? "in" : "out";
    const going = document.startViewTransition(() => flushSync(tell));
    going.ready.catch(() => {}); // (interrupted: the change itself still happens)
    // A phone too busy to finish it would be left with an empty page.
    setTimeout(() => going.skipTransition(), 1500);
  };
  addEventListener("pointerdown", pressed, { capture: true, passive: true });
  addEventListener("hashchange", changed);
  return () => {
    removeEventListener("pointerdown", pressed, { capture: true });
    removeEventListener("hashchange", changed);
  };
}

export const useRoute = (): string[] => parseRoute(useSyncExternalStore(subscribe, () => location.hash));
