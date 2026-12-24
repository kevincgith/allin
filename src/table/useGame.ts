import { useEffect, useState } from "react";
import { botPause, has, showFor } from "@allin/shared/games/pause";
import type { Rules } from "@allin/shared/games/rules";
import { secureRandom } from "../lib";
import { useOnline } from "../online/context";
import { LocalSession } from "../session/LocalSession";
import { think } from "../session/thinker";
import { pace, type savedGame, wallet } from "../settings";
import type { Session } from "../session/session";
import { ME } from "../ui/players";
import { enough } from "./purse";

interface HasType { t: string }
export { has };
export const hold = (e: readonly HasType[]): number => showFor(e) * pace();
const pause = (e: readonly HasType[]): number => botPause(e, pace());

// Where a game is played for chips, yours are the wallet's: what's on the
// table has left it, and it follows every win and loss.
const hasChips = (s: object): s is { chips: number[] } => "chips" in s && Array.isArray(s.chips);

// The game to play: the online table's, at one; otherwise against bots, the
// one in progress or a new one, and how to start another. `id` changes with
// each new game.
export function useGame<Settings, State extends object, Move, Event extends HasType, View>(
  rules: Rules<Settings, State, Move, Event, View>,
  saved: ReturnType<typeof savedGame<State>>,
  chosen: () => Settings,
  level: () => string, // asked each turn: it can change mid-game
): { session: Session<View, Move, Event>; id: number; startNew: () => void } {
  const online = useOnline();
  const make = (fresh: boolean) => {
    const onChange = (s: State) => {
      saved.save(s);
      if (hasChips(s)) wallet.set({ chips: s.chips[ME]! });
    };
    const old = fresh ? null : saved.load();
    // (Another table may have changed the wallet since.)
    const filled = (s: State): State => (hasChips(s) ? { ...s, chips: s.chips.with(ME, wallet.get().chips) } : s);
    const state = filled(old ?? rules.start(chosen(), secureRandom).state);
    // Out of chips, with no hand here that they're already in: it waits.
    const least = rules.least?.(old ? (old as State & { settings: Settings }).settings : chosen()) ?? 0;
    const short = wallet.get().chips < least && (!old || (rules.toAct(old) !== null && hasChips(old) && old.chips[ME] !== wallet.get().chips));
    const session: LocalSession<Settings, State, Move, Event, View> = new LocalSession({
      rules, state, seat: ME, think: (view) => think(rules.id, level(), view), pause, random: secureRandom, onChange,
      ready: (s) => (!hasChips(s) || enough(least, () => session.nextHand()) ? filled(s) : null),
    });
    return { short: short ? least : null, keep: () => onChange(state), session };
  };
  const [game, setGame] = useState(() => (online ? null : { ...make(false), id: 0 }));
  // (Kept once it's on the table: the lobby may still be showing the wallet.)
  useEffect(() => {
    if (!game) return;
    if (game.short !== null) return void enough(game.short, () => setGame({ ...make(false), id: game.id + 1 }), true);
    game.keep();
    return game.session.run();
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps
  if (online) return { session: online.session as Session<View, Move, Event>, id: online.table.round, startNew: () => {} };
  const startNew = () => {
    if (enough(rules.least?.(chosen()) ?? 0, startNew)) setGame({ ...make(true), id: game!.id + 1 });
  };
  return { session: game!.session, id: game!.id, startNew };
}
