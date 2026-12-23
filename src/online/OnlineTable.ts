// This phone's line to an online table: joins, keeps the connection up, and
// gives the game screens a Session like any other.
import { CLOSED, type TableView, type ToPhone, type ToServer, VERSION } from "@allin/shared/online/protocol";
import type { Session } from "../session/session";
import { load, save } from "../store";
import { SERVER } from "./server";

export type Trouble = "gone" | "full" | "version" | "elsewhere" | "left";
export interface Line {
  table: TableView | null;
  session: Session<unknown, unknown, unknown> | null;
  lost: boolean;
  trouble: Trouble | null; // it won't be trying again
  said: { seat: number; what: number; k: number } | null;
}

const isText = (x: unknown): x is string => typeof x === "string";
const PING_EVERY = 20_000;

// One game at the table, as the screens see it.
class OnlineSession implements Session<unknown, unknown, unknown> {
  private shown: object;
  private n: number;
  private readonly listeners = new Set<(events: unknown[], view: unknown) => void>();
  private readonly send: (m: ToServer) => void;
  readonly round: number;

  constructor(t: TableView, send: (m: ToServer) => void) {
    this.shown = t.view!;
    this.n = t.n;
    this.round = t.round;
    this.send = send;
  }
  update(t: TableView): void {
    if (t.n === this.n) return;
    // (Something missed while away: straight to how things are.)
    const events = t.n === this.n + 1 ? t.events : [];
    this.n = t.n;
    this.shown = t.view!;
    for (const tell of this.listeners) tell(events, this.shown);
  }
  view = () => this.shown;
  subscribe(listener: (events: unknown[], view: unknown) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  play(move: unknown): void {
    this.send({ t: "move", n: this.n, move: move as Record<string, unknown> });
  }
  nextHand(): void {
    this.send({ t: "ready" });
  }
}

export class OnlineTable {
  private line: Line = { table: null, session: null, lost: false, trouble: null, said: null };
  private game: OnlineSession | null = null;
  private ws: WebSocket | null = null;
  private tries = 0;
  private heard = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private quiet: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();
  readonly code: string;
  private readonly name: string;

  constructor(code: string, name: string) {
    this.code = code;
    this.name = name;
  }

  get = (): Line => this.line;
  subscribe = (tell: () => void): (() => void) => {
    this.listeners.add(tell);
    return () => this.listeners.delete(tell);
  };

  // Connect, and stay connected till the returned function is called.
  open(): () => void {
    this.connect();
    const ping = setInterval(() => {
      // (A line can die without saying so: no answer to the last ping, a new one.)
      if (this.ws?.readyState !== WebSocket.OPEN) return;
      if (Date.now() - this.heard > PING_EVERY * 2.5) this.again();
      else this.ws.send("ping");
    }, PING_EVERY);
    const wake = () => {
      if (document.hidden || this.line.trouble) return;
      if (this.ws?.readyState !== WebSocket.OPEN || Date.now() - this.heard > PING_EVERY * 1.5) this.again();
    };
    document.addEventListener("visibilitychange", wake);
    addEventListener("online", wake);
    return () => {
      clearInterval(ping);
      clearTimeout(this.timer);
      clearTimeout(this.quiet);
      document.removeEventListener("visibilitychange", wake);
      removeEventListener("online", wake);
      this.drop();
    };
  }

  send = (m: ToServer): void => {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  };

  leave(): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return; // (or the seat would be kept, and its key lost)
    this.send({ t: "leave" });
    save(`table.${this.code}`, null);
    save("online.last", null);
    this.over("left");
  }

  private set(change: Partial<Line>): void {
    this.line = { ...this.line, ...change };
    for (const tell of this.listeners) tell();
  }

  private over(trouble: Trouble): void {
    clearTimeout(this.timer);
    this.set({ trouble });
    // (Whatever's still to be sent goes first.)
    this.ws?.close();
  }

  private drop(): void {
    const old = this.ws;
    this.ws = null;
    old?.close();
  }

  private again(): void {
    clearTimeout(this.timer);
    this.drop();
    if (this.line.table) this.set({ lost: true });
    this.connect();
  }

  private connect(): void {
    const ws = new WebSocket(`${SERVER.replace(/^http/, "ws")}/tables/${this.code}/ws`);
    this.ws = ws;
    ws.addEventListener("open", () => {
      if (ws !== this.ws) return;
      this.heard = Date.now();
      const token = load(`table.${this.code}`, isText);
      this.send({ t: "hello", v: VERSION, name: this.name, ...(token ? { token } : {}) });
    });
    ws.addEventListener("message", (e: MessageEvent<string>) => {
      if (ws !== this.ws) return;
      this.heard = Date.now();
      if (e.data !== "pong") this.take(JSON.parse(e.data) as ToPhone);
    });
    ws.addEventListener("close", (e) => {
      if (ws !== this.ws || this.line.trouble) return;
      if (e.code === CLOSED.elsewhere) return this.over("elsewhere");
      if (e.code === CLOSED.left) return this.over("left");
      this.set({ lost: true });
      this.timer = setTimeout(() => void this.retry(), Math.min(8000, 400 * 2 ** this.tries++));
    });
  }

  // Before trying again: is there still such a table?
  private async retry(): Promise<void> {
    try {
      if ((await fetch(`${SERVER}/tables/${this.code}`)).status === 404) return this.over("gone");
    } catch {
      // No signal: keep trying.
    }
    if (!this.line.trouble && this.ws) this.again();
  }

  private take(m: ToPhone): void {
    if (m.t === "welcome") {
      this.tries = 0;
      save(`table.${this.code}`, m.token);
      save("online.last", { code: this.code, at: Date.now() });
    } else if (m.t === "table") {
      const { table } = m;
      if (table.phase === "lobby" || !table.view) this.game = null;
      else if (this.game?.round === table.round) this.game.update(table);
      else this.game = new OnlineSession(table, this.send);
      this.set({ table, session: this.game, lost: false });
    } else if (m.t === "said") {
      this.set({ said: { ...m, k: Date.now() } });
      clearTimeout(this.quiet);
      this.quiet = setTimeout(() => this.set({ said: null }), 3200);
    } else if (m.why === "full" || m.why === "version" || m.why === "gone") this.over(m.why);
  }
}
