import type { Random } from "@allin/shared/cards/deck";
import type { Rules } from "@allin/shared/games/rules";
import type { Session } from "./session";

interface Options<Settings, State, Move, Event, View> {
  rules: Rules<Settings, State, Move, Event, View>;
  state: State;
  seat: number; // yours
  think: (view: View) => Promise<Move>; // a bot's move, worked out elsewhere (thinker.ts)
  pause: (events: Event[]) => number; // ms before a bot moves, after these
  random: Random;
  onChange: (state: State) => void;
  // Asked before each new hand: null to wait, as when you're out of chips.
  ready?: (state: State) => State | null;
}

// A game against bots, played out in the page.
export class LocalSession<Settings, State, Move, Event, View> implements Session<View, Move, Event> {
  private state: State;
  private shown: View;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  private rushed = false;
  private listeners = new Set<(events: Event[], view: View) => void>();
  private readonly o: Options<Settings, State, Move, Event, View>;

  constructor(o: Options<Settings, State, Move, Event, View>) {
    this.o = o;
    this.state = o.state;
    this.shown = o.rules.viewFor(o.state, o.seat);
  }

  view(): View {
    return this.shown;
  }

  subscribe(listener: (events: Event[], view: View) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // Start the bots moving, and stop them: a session left behind does nothing.
  run(): () => void {
    this.running = true;
    this.wait([]);
    return () => {
      this.running = false;
      clearTimeout(this.timer);
    };
  }

  play(move: Move): void {
    this.take(this.o.seat, move);
  }

  nextHand(): void {
    if (this.o.rules.toAct(this.state) !== null) return;
    const from = this.o.ready ? this.o.ready(this.state) : this.state;
    if (!from) return;
    this.rushed = false;
    const { state, events } = this.o.rules.next(from, this.o.random);
    this.changed(state, events);
  }

  // The rest of this hand without the waits, once you've no part in it.
  hurry(): void {
    this.rushed = true;
    this.wait([]);
  }

  private take(seat: number, move: Move): void {
    const r = this.o.rules.play(this.state, seat, move, this.o.random);
    if (r.ok) this.changed(r.state, r.events);
  }

  private changed(state: State, events: Event[]): void {
    this.state = state;
    this.shown = this.o.rules.viewFor(state, this.o.seat);
    this.o.onChange(state);
    for (const tell of this.listeners) tell(events, this.shown);
    this.wait(events);
  }

  private wait(events: Event[]): void {
    clearTimeout(this.timer);
    const seat = this.o.rules.toAct(this.state);
    if (!this.running || seat === null || seat === this.o.seat) return;
    // It thinks while the last move is still being shown.
    const state = this.state;
    const thought = this.o.think(this.o.rules.viewFor(state, seat));
    this.timer = setTimeout(async () => {
      const move = await thought;
      if (this.state === state && this.running) this.take(seat, move);
    }, this.rushed ? 0 : this.o.pause(events));
  }
}
