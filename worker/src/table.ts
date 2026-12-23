// One table: the shell round shared/online/table.ts. It holds the sockets,
// keeps the room in storage and sets the alarm for whatever's due next. The
// sockets hibernate, so a table where nothing's happening costs nothing.
import { DurableObject } from "cloudflare:workers";
import type { Random } from "@allin/shared/cards/deck";
import { CLOSED, readMessage, type Refused, type ToPhone, VERSION } from "@allin/shared/online/protocol";
import { act, arrive, drop, due, newRoom, Refusal, type Room, tick, viewOf } from "@allin/shared/online/table";
import type { Env } from "./index";

const STRANGERS = 8; // sockets yet to say hello: one more, and the oldest goes
const BURST = 20; // messages at once
const PER_SECOND = 5;
const HELLO = 10_000; // a socket that says nothing this long is closed
const QUIET = 60_000; // pages ping every 20s: one that's stopped has gone
const SWEEP = 30_000;
const PING = "ping";
const PONG = "pong";

interface Conn {
  person: string | null;
  opened: number;
  at: number;
  tokens: number;
  said: number;
}

const random: Random = () => {
  const [a, b] = crypto.getRandomValues(new Uint32Array(2)) as unknown as [number, number];
  return ((a >>> 5) * 2 ** 26 + (b >>> 6)) / 2 ** 53;
};
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
// (People are known by their token's hash: the token itself is never kept.)
const idOf = async (token: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))).slice(0, 32);

export class Table extends DurableObject<Env> {
  private room: Room | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    void ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>("room")) ?? null;
    });
  }

  async create(code: string): Promise<boolean> {
    if (this.room) return false;
    this.room = newRoom(code, Date.now());
    await this.saved();
    return true;
  }

  exists(): boolean {
    return this.room !== null;
  }

  override async fetch(): Promise<Response> {
    if (!this.room) return new Response("no such table", { status: 404 });
    const strangers = this.sockets().filter(([, c]) => !c.person).sort(([, a], [, b]) => a.opened - b.opened);
    for (const [ws] of strangers.slice(0, Math.max(0, strangers.length - STRANGERS + 1))) ws.close(1008, "no hello");
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ person: null, opened: Date.now(), at: Date.now(), tokens: BURST, said: 0 } satisfies Conn);
    await this.wake();
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, frame: string | ArrayBuffer) {
    const now = Date.now();
    const conn = ws.deserializeAttachment() as Conn;
    conn.tokens = Math.min(BURST, conn.tokens + ((now - conn.at) / 1000) * PER_SECOND) - 1;
    conn.at = now;
    ws.serializeAttachment(conn);
    if (conn.tokens < 0) {
      if (conn.tokens < -BURST) ws.close(1008, "too many messages");
      else this.refuse(ws, "tooFast");
      return;
    }
    const m = readMessage(frame);
    if (!m) return this.refuse(ws, "badMessage");
    if (!this.room) return this.refuse(ws, "gone");
    try {
      if (m.t === "hello") {
        if (m.v !== VERSION) throw new Refusal("version");
        if (conn.person) throw new Refusal("badMessage");
        const token = m.token ?? hex(crypto.getRandomValues(new Uint8Array(16)));
        const id = await idOf(token);
        if (ws.readyState !== WebSocket.OPEN) return;
        if (!this.room) throw new Refusal("gone");
        if (!arrive(this.room, id, m.name, Date.now())) throw new Refusal("full");
        // One screen each: the newest. (The pages don't come back after these codes.)
        const old = this.sockets().filter(([, c]) => c.person === id);
        ws.serializeAttachment({ ...conn, person: id });
        for (const [o] of old) o.close(CLOSED.elsewhere, "opened elsewhere");
        this.send(ws, { t: "welcome", token });
      } else {
        const id = conn.person;
        if (!id) throw new Refusal("gone");
        if (m.t === "say") {
          const seat = this.room.seats.findIndex((p) => p?.id === id);
          if (seat < 0 || now - conn.said < 1000) return;
          ws.serializeAttachment({ ...conn, said: now });
          for (const [to, c] of this.sockets()) if (c.person) this.send(to, { t: "said", seat, what: m.what });
          return;
        }
        act(this.room, id, m, now, random);
        if (m.t === "leave") for (const [to, c] of this.sockets()) if (c.person === id) {
          to.serializeAttachment({ ...c, person: null });
          to.close(CLOSED.left, "left");
        }
      }
    } catch (e) {
      if (e instanceof Refusal) return this.refuse(ws, e.why);
      console.error("Message failed", JSON.stringify({ code: this.room?.code, t: m.t, error: e instanceof Error ? (e.stack ?? e.message) : String(e) }));
      return this.refuse(ws, "server");
    }
    this.tell();
    await this.saved();
  }

  override async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // Closed already.
    }
    await this.gone(ws);
  }

  override async webSocketError(ws: WebSocket) {
    await this.gone(ws);
  }

  private async gone(ws: WebSocket) {
    const { person } = ws.deserializeAttachment() as Conn;
    if (!person || !this.room || this.sockets().some(([o, c]) => o !== ws && c.person === person)) return;
    drop(this.room, person, Date.now());
    this.tell();
    await this.saved();
  }

  override async alarm() {
    const now = Date.now();
    for (const [ws, c] of this.sockets()) {
      const heard = Math.max(c.at, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
      if (c.person ? now - heard > QUIET : now - c.opened > HELLO) {
        ws.close(1000, "quiet");
        await this.gone(ws);
      }
    }
    const { room } = this;
    if (!room) return;
    let lost = false;
    // (After a restart, sockets may have gone without a word.)
    const open = new Set(this.sockets().map(([, c]) => c.person));
    for (const p of room.seats) if (p?.here && !open.has(p.id)) {
      drop(room, p.id, now);
      lost = true;
    }
    const before = JSON.stringify([room.n, room.host, room.seats]);
    try {
      if (!tick(room, now, random)) {
        this.room = null;
        for (const [ws] of this.sockets()) ws.close(1000, "over");
        await this.ctx.storage.deleteAll();
        return;
      }
    } catch (e) {
      // (Try again at the next sweep, not at once and for ever.)
      console.error("Tick failed", JSON.stringify({ code: room.code, game: room.game, error: e instanceof Error ? (e.stack ?? e.message) : String(e) }));
      await this.ctx.storage.setAlarm(now + SWEEP);
      return;
    }
    if (JSON.stringify([room.n, room.host, room.seats]) === before && !lost) return this.wake();
    this.tell();
    await this.saved();
  }

  private sockets(): [WebSocket, Conn][] {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN).map((ws) => [ws, ws.deserializeAttachment() as Conn]);
  }

  private send(ws: WebSocket, m: ToPhone) {
    try {
      ws.send(JSON.stringify(m));
    } catch {
      // Closing: its close says so.
    }
  }

  private refuse(ws: WebSocket, why: Refused) {
    this.send(ws, { t: "error", why });
  }

  // Everyone, each with their own view.
  private tell() {
    const [now, room] = [Date.now(), this.room];
    if (!room) return;
    for (const [ws, { person }] of this.sockets()) if (person && room.seats.some((p) => p?.id === person)) this.send(ws, { t: "table", table: viewOf(room, person, now) });
  }

  private async saved() {
    await this.ctx.storage.put("room", this.room);
    await this.wake();
  }

  private async wake() {
    if (!this.room) return;
    const now = Date.now();
    const sweep = this.sockets().length ? now + SWEEP : Infinity;
    await this.ctx.storage.setAlarm(Math.max(now, Math.min(due(this.room) ?? Infinity, sweep, now + 3_600_000)));
  }
}
