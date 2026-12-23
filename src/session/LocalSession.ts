import type { Random } from "@allin/shared/cards/deck";
import type { Bot, Rules } from "@allin/shared/games/rules";
import type { Session } from "./session";

interface Options<Settings, State, Move, Event, View> {
  rules: Rules<Settings, State, Move, Event, View>;
  state: State;
  seat: number; // yours
  bot: () => Bot<View, Move>; // asked each turn: the level can change mid-game
  pause: (events: Event[]) => number; // ms before a bot moves, after these
  random: Random;
  onChange: (state: State) => void;
}

// A game against bots, played out in the page.
export class LocalSession<Settings, State, Move, Event, View> implements Session<View, Move, Event> {
  private state: State;
  private shown: View;
  private timer: ReturnType<typeof setTimeout> | undefined;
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
    this.wait([]);
    return () => clearTimeout(this.timer);
  }

  play(move: Move): void {
    this.take(this.o.seat, move);
  }

  nextHand(): void {
    if (this.o.rules.toAct(this.state) !== null) return;
    const { state, events } = this.o.rules.next(this.state, this.o.random);
    this.changed(state, events);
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
    if (seat === null || seat === this.o.seat) return;
    this.timer = setTimeout(() => this.take(seat, this.o.bot()(this.o.rules.viewFor(this.state, seat), this.o.random)), this.o.pause(events));
  }
}
