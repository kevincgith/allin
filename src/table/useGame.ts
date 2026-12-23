import { useEffect, useState } from "react";
import type { Rules } from "@allin/shared/games/rules";
import { secureRandom } from "../lib";
import { LocalSession } from "../session/LocalSession";
import { think } from "../session/thinker";
import { pace, type savedGame, wallet } from "../settings";
import { ME } from "../ui/players";

interface HasType { t: string }
export const has = (events: readonly HasType[], t: string): boolean => events.some((e) => e.t === t);

// How long each thing is shown before the next. Bots wait a little longer
// than it takes to see what came before them.
const showFor = (e: readonly HasType[]): number => (has(e, "dealt") || has(e, "redealt") ? 1000 : has(e, "banker") ? 1300 : has(e, "street") ? 900 : has(e, "ready") ? 130 : has(e, "landlord") ? 900 : has(e, "trick") ? 560 : has(e, "played") ? 440 : 320);
export const hold = (e: readonly HasType[]): number => showFor(e) * pace();
const pause = (e: readonly HasType[]): number => (showFor(e) * 1.1 + 400) * pace() || 350;

// Where a game is played for chips, yours are the wallet's: what's on the
// table has left it, and it follows every win and loss.
const hasChips = (s: object): s is { chips: number[] } => "chips" in s && Array.isArray(s.chips);

// A game against bots: the one in progress, or a new one, and how to start
// another. `id` changes with each new game.
export function useGame<Settings, State extends object, Move, Event extends HasType, View>(
  rules: Rules<Settings, State, Move, Event, View>,
  saved: ReturnType<typeof savedGame<State>>,
  chosen: () => Settings,
  level: () => string, // asked each turn: it can change mid-game
) {
  const make = (fresh: boolean) => {
    const onChange = (s: State) => {
      saved.save(s);
      if (hasChips(s)) wallet.set({ chips: s.chips[ME]! });
    };
    const old = fresh ? null : saved.load();
    // (Another table may have changed the wallet since.)
    const state = old ? (hasChips(old) ? { ...old, chips: old.chips.with(ME, wallet.get().chips) } : old) : rules.start(chosen(), secureRandom).state;
    onChange(state);
    return new LocalSession({ rules, state, seat: ME, think: (view) => think(rules.id, level(), view), pause, random: secureRandom, onChange });
  };
  const [game, setGame] = useState(() => ({ session: make(false), id: 0 }));
  useEffect(() => game.session.run(), [game]);
  return { ...game, startNew: () => setGame({ session: make(true), id: game.id + 1 }) };
}
