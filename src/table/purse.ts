import { START_CHIPS } from "@allin/shared/games/chips";
import { useSyncExternalStore } from "react";
import { wallet } from "../settings";

// Your chips are never refilled for you. When you haven't enough for the next
// hand, the table asks (ui/TopUp.tsx) and goes on once you've topped up.
// `leave`: there's nothing at this table to go back to without them.
interface Asked { least: number; then: () => void; leave: boolean }
let asked: Asked | null = null;
const listeners = new Set<() => void>();
const say = (next: Asked | null) => {
  asked = next;
  for (const tell of listeners) tell();
};

export const addChips = () => wallet.set({ chips: wallet.get().chips + START_CHIPS });

// Whether there's enough to go on. If not, asks, and does `then` once there is.
export function enough(least: number, then: () => void, leave = false): boolean {
  if (wallet.get().chips >= least) return true;
  say({ least, then, leave });
  return false;
}

export const useAsked = () => useSyncExternalStore((tell) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
}, () => asked);

export const forget = () => asked && say(null);
