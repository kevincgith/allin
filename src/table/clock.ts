import { useEffect, useState } from "react";
import { useOnline } from "../online/context";
import { sounds } from "./sound";

// Whose turn it is and how long they have. Online the time is real. On your
// own it only reminds you: nothing is ever played for you.
export interface TurnTime { key: string; seats: number[]; left: number; total: number }
const REMIND = 30_000;

export function useTurnTime(turn: number | null, me: number, key: string): TurnTime | null {
  const online = useOnline();
  if (online) {
    const { left, total, waiting, round, n } = online.table;
    return left !== null && waiting.length ? { key: `${round}-${n}-${left}`, seats: waiting, left, total } : null;
  }
  return turn === me ? { key, seats: [me], left: REMIND, total: REMIND } : null;
}

// The whole seconds left, counting down. (Mounted afresh for each turn.)
export function useSeconds(ms: number, chime: boolean): number {
  const [end] = useState(() => performance.now() + ms);
  const [n, setN] = useState(Math.ceil(ms / 1000));
  useEffect(() => {
    if (n <= 0) {
      if (chime) sounds.turn();
      return;
    }
    const timer = setTimeout(() => setN(Math.max(0, Math.ceil((end - performance.now()) / 1000))), Math.max(20, end - performance.now() - (n - 1) * 1000 + 5));
    return () => clearTimeout(timer);
  }, [n, end, chime]);
  return n;
}
