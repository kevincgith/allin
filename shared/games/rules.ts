// The shape every game's rules take, so a session (in the page now, on a
// server later) can run any of them. See ARCHITECTURE.md.
import type { Random } from "../cards/deck";

export type Played<State, Event> = { ok: true; state: State; events: Event[] } | { ok: false; why: string };

export interface Rules<Settings, State, Move, Event, View> {
  id: string;
  seats: number;
  start(settings: Settings, random: Random): { state: State; events: Event[] };
  // At games played for chips, the fewest a hand can be played with.
  least?(settings: Settings): number;
  // The next hand, once one is over: scores carried on.
  next(state: State, random: Random): { state: State; events: Event[] };
  // The seat to act; null when the hand is over.
  toAct(state: State): number | null;
  // The only way a state changes. Anything not allowed is refused, never thrown.
  // (`random` for the few moves that need a deal, such as a hand nobody wants.)
  play(state: State, seat: number, move: Move, random: Random): Played<State, Event>;
  // What a seat may see (null: someone watching). Events hold only what
  // everyone may see; anything private comes in the view.
  viewFor(state: State, seat: number | null): View;
}

export type Bot<View, Move> = (view: View, random: Random) => Move;
