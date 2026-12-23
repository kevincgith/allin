import { runDurableObjectAlarm, runInDurableObject, SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { BOTS } from "@allin/shared/games/bigtwo/bots";
import type { TableView, ToPhone } from "@allin/shared/online/protocol";
import { VERSION } from "@allin/shared/online/protocol";
import type { Env } from "../src/index";
import { allowed } from "../src/index";

const ORIGIN = "http://localhost:5173";
const call = (path: string, init: RequestInit = {}, origin = ORIGIN) => SELF.fetch(`https://allin.test${path}`, { ...init, headers: { Origin: origin, ...init.headers } });

async function make(): Promise<string> {
  const res = await call("/tables", { method: "POST" });
  expect(res.status).toBe(201);
  return ((await res.json()) as { code: string }).code;
}

class Phone {
  inbox: ToPhone[] = [];
  closed = false;
  private wake = () => {};
  readonly ws: WebSocket;
  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (e) => {
      if (e.data === "pong") return;
      this.inbox.push(JSON.parse(e.data as string) as ToPhone);
      this.wake();
    });
    ws.addEventListener("close", () => {
      this.closed = true;
      this.wake();
    });
    ws.accept();
  }
  send(m: unknown) {
    this.ws.send(typeof m === "string" ? m : JSON.stringify(m));
  }
  // The next message that passes, those before it thrown away.
  async next<T extends ToPhone["t"]>(t: T, ok: (m: Extract<ToPhone, { t: T }>) => boolean = () => true): Promise<Extract<ToPhone, { t: T }>> {
    const end = Date.now() + 8000;
    for (;;) {
      while (this.inbox.length) {
        const m = this.inbox.shift()!;
        if (m.t === t && ok(m as Extract<ToPhone, { t: T }>)) return m as Extract<ToPhone, { t: T }>;
      }
      if (Date.now() > end || this.closed) throw new Error(`No ${t} came`);
      await new Promise<void>((done) => {
        this.wake = done;
        setTimeout(done, 200);
      });
    }
  }
  table = async (ok: (t: TableView) => boolean = () => true) => (await this.next("table", (m) => ok(m.table))).table;
}

async function join(code: string, name: string, token?: string) {
  const res = await call(`/tables/${code}/ws`, { headers: { Upgrade: "websocket" } });
  expect(res.status).toBe(101);
  const phone = new Phone(res.webSocket!);
  phone.send({ t: "hello", v: VERSION, name, token });
  return { phone, token: (await phone.next("welcome")).token };
}

it("lets only our pages in", async () => {
  expect((await call("/tables", { method: "POST" }, "https://evil.example")).status).toBe(403);
  expect(allowed("https://app.kevinlhc.com", "https://app.kevinlhc.com")).toBe(true);
  expect(allowed("https://app.kevinlhc.com.evil.example", "https://app.kevinlhc.com")).toBe(false);
  expect(allowed("null", "https://app.kevinlhc.com")).toBe(false);
  expect(allowed(null, "https://app.kevinlhc.com")).toBe(false);
});

it("knows which tables there are", async () => {
  const code = await make();
  expect((await call(`/tables/${code.toLowerCase()}`)).status).toBe(200);
  expect((await call("/tables/3333")).status).toBe(404);
  expect((await call("/tables/toolong")).status).toBe(404);
  expect((await call("/tables/3333/ws", { headers: { Upgrade: "websocket" } })).status).toBe(404);
});

it("seats two people, deals to each their own cards, and carries their moves", async () => {
  const code = await make();
  const ann = await join(code, "Ann");
  const bob = await join(code, "Bob");
  expect((await ann.phone.table((t) => t.seats[1]!.name === "Bob")).seats[0]!.host).toBe(true);
  bob.phone.send({ t: "start" });
  expect((await bob.phone.next("error")).why).toBe("notHost");
  ann.phone.send({ t: "say", what: 2 });
  expect(await bob.phone.next("said")).toEqual({ t: "said", seat: 0, what: 2 });
  ann.phone.send({ t: "start" });
  let [a, b] = [await ann.phone.table((t) => t.phase === "playing"), await bob.phone.table((t) => t.phase === "playing")];
  const cards = (t: TableView) => (t.view as { cards: number[] }).cards;
  expect(cards(a)).toHaveLength(13);
  expect(cards(a).some((c) => cards(b).includes(c))).toBe(false);
  // The bots' turns come by alarm; ours, by hand.
  for (let i = 0; i < 12; i++) {
    const n = a.n;
    const turn = a.waiting[0];
    if (turn === 0) ann.phone.send({ t: "move", n, move: BOTS.easy(a.view as never, Math.random) });
    else if (turn === 1) bob.phone.send({ t: "move", n, move: BOTS.easy(b.view as never, Math.random) });
    else await runDurableObjectAlarm((env as unknown as Env).TABLES.getByName(code));
    [a, b] = [await ann.phone.table((t) => t.n > n), await bob.phone.table((t) => t.n > n)];
    expect(a.n).toBe(b.n);
    if (!a.waiting.length) break;
  }
}, 30_000);

it("gives a dropped player their seat back, and nobody else's", async () => {
  const code = await make();
  const ann = await join(code, "Ann");
  const bob = await join(code, "Bob");
  bob.phone.ws.close(1000, "bye");
  expect((await ann.phone.table((t) => !t.seats[1]!.here)).seats[1]!.name).toBe("Bob");
  const again = await join(code, "Bob", bob.token);
  expect((await again.phone.table()).you).toBe(1);
  const other = await join(code, "Bob", "0".repeat(32));
  expect((await other.phone.table()).seats.map((s) => s.name)).toEqual(["Ann", "Bob", "Bob 2", null]);
  again.phone.send({ t: "leave" });
  expect((await ann.phone.table((t) => t.seats[1]!.name === "Bob 2")).seats[2]!.name).toBe(null);
});

it("moves to the newest screen, and closes strangers who never say hello", async () => {
  const code = await make();
  const ann = await join(code, "Ann");
  const [first] = [ann.phone];
  let why = 0;
  first.ws.addEventListener("close", (e) => (why = e.code));
  const again = await join(code, "Ann", ann.token);
  expect((await again.phone.table()).seats.map((s) => s.name)).toEqual(["Ann", null, null, null]);
  await expect(first.next("welcome")).rejects.toThrow();
  expect(why).toBe(4001);
  const strangers: Phone[] = [];
  for (let i = 0; i < 12; i++) strangers.push(new Phone((await call(`/tables/${code}/ws`, { headers: { Upgrade: "websocket" } })).webSocket!));
  const bob = await join(code, "Bob");
  expect((await bob.phone.table()).seats[0]).toMatchObject({ name: "Ann", here: true });
  expect(strangers.filter((s) => s.closed).length).toBeGreaterThanOrEqual(4);
});

it("notices someone whose line vanished without a word", async () => {
  const code = await make();
  const ann = await join(code, "Ann");
  await join(code, "Bob");
  const stub = (env as unknown as Env).TABLES.getByName(code);
  await runInDurableObject(stub, async (_, state) => {
    // As after a restart: a seat marked here that no socket speaks for.
    for (const ws of state.getWebSockets()) {
      const c = ws.deserializeAttachment() as { person: string | null };
      const room = (await state.storage.get("room")) as { seats: ({ id: string; name: string } | null)[] };
      if (room.seats[1]?.id === c.person) ws.serializeAttachment({ ...c, person: null });
    }
  });
  await runDurableObjectAlarm(stub);
  expect((await ann.phone.table((t) => !t.seats[1]!.here)).seats[1]!.name).toBe("Bob");
});

it("turns away a fifth, an old page, and a flood", async () => {
  const code = await make();
  const first = await join(code, "A");
  for (const n of ["B", "C", "D"]) await join(code, n);
  const res = await call(`/tables/${code}/ws`, { headers: { Upgrade: "websocket" } });
  const fifth = new Phone(res.webSocket!);
  fifth.send({ t: "ready" });
  expect((await fifth.next("error")).why).toBe("gone");
  fifth.send({ t: "hello", v: 999, name: "E" });
  expect((await fifth.next("error")).why).toBe("version");
  fifth.send({ t: "hello", v: VERSION, name: "E" });
  expect((await fifth.next("error")).why).toBe("full");
  for (let i = 0; i < 60; i++) if (!first.phone.closed) first.phone.send("nonsense");
  await expect(first.phone.next("welcome")).rejects.toThrow();
  expect(first.phone.closed).toBe(true);
});
