import { describe, expect, it } from "vitest";
import { seededRandom } from "../cards/deck";
import { GAME_IDS, type GameId, ONLINE, readSettings, startOf } from "./games";
import { readCode, readMessage, readName, type TableView } from "./protocol";
import { act, arrive, BETWEEN, drop, due, EMPTY_LIFE, HOLD, newRoom, type Room, tick, viewOf, waiting } from "./table";

const random = seededRandom(7);
const bot = (r: Room, seat: number) => ONLINE[r.game].bots.normal(ONLINE[r.game].rules.viewFor(r.state!, seat), random) as Record<string, unknown>;

function table(game: GameId, names: string[], timer = 30): Room {
  const r = newRoom("ACDE", 0);
  for (const n of names) arrive(r, n, n, 0);
  act(r, names[0]!, { t: "setup", game, settings: {}, level: "easy", timer }, 0, random);
  act(r, names[0]!, { t: "start" }, 0, random);
  return r;
}
// Runs the clock: whatever's due, when it's due, till `stop` says so.
function run(r: Room, now: number, stop: () => boolean): number {
  for (let i = 0; i < 5000 && !stop(); i++) {
    const at = due(r);
    if (at === null) break;
    now = Math.max(now, at);
    tick(r, now, random);
  }
  return now;
}

describe.each(GAME_IDS)("%s online", (game) => {
  it("plays on, hand after hand, with two people and bots", () => {
    const r = table(game, ["Ann", "Bob"]);
    let now = 0;
    for (let hand = 0; hand < 3; hand++) {
      const n = r.n;
      for (let i = 0; i < 1000 && waiting(r).length; i++) {
        const seat = waiting(r).find((s) => r.seats[s]);
        if (seat !== undefined) act(r, r.seats[seat]!.id, { t: "move", n: r.n, move: JSON.parse(JSON.stringify(bot(r, seat))) as Record<string, unknown> }, now, random);
        else now = run(r, now, () => waiting(r).some((s) => r.seats[s]) || !waiting(r).length);
      }
      expect(waiting(r)).toEqual([]);
      expect(r.n).toBeGreaterThan(n);
      act(r, "Ann", { t: "ready" }, now, random);
      expect(waiting(r)).toEqual([]); // Bob's still looking
      act(r, "Bob", { t: "ready" }, now, random);
      expect(waiting(r).length).toBeGreaterThan(0);
    }
  });

  it("sends nobody a card they may not see", () => {
    const { rules, bots } = ONLINE[game];
    const SECRET = 777;
    let state = rules.start(startOf(readSettings(game, null)), random).state as Record<string, unknown>;
    for (let i = 0; i < 400; i++) {
      const r: Room = { ...table(game, ["Ann"]), state };
      const over = waiting(r).length === 0;
      if (!over) {
        // Everything hidden from seat 0, marked: none of it may arrive.
        const marked = { ...state };
        for (const k of ["hands", "hole", "laid"]) if (k in state) marked[k] = (state[k] as unknown[]).map((h, s) => (s === 0 || !h ? h : k === "laid" ? { rows: [[SECRET]] } : (h as unknown[]).map(() => SECRET)));
        if (game === "holdem") marked.board = (state.board as number[]).map((c, j) => (j < ((state.street as number) && (state.street as number) + 2) ? c : SECRET));
        if (game === "doudizhu" && state.landlord === null) marked.kitty = [SECRET];
        if ("bids" in state && state.phase === "bid") marked.bids = (state.bids as unknown[]).map((b, s) => (s === 0 || b === null ? b : SECRET));
        if ("stakes" in state) marked.stakes = (state.stakes as unknown[]).map((b, s) => (s === 0 || b === null ? b : SECRET));
        expect(JSON.stringify(viewOf({ ...r, state: marked }, "Ann", 0).view)).not.toContain(String(SECRET));
      }
      if (over) state = rules.next(state, random).state as typeof state;
      else {
        const seat = waiting(r)[0]!;
        const x = rules.play(state, seat, bots.easy(rules.viewFor(state, seat), random), random);
        if (x.ok) state = x.state as typeof state;
      }
    }
  });

  it("survives any nonsense for a move", () => {
    const r = table(game, ["Ann", "Bob", "Cat"]);
    const odd = [null, undefined, -1, 0, 1, 2.5, 1e99, NaN, "3", "", [], {}, [0, 0], [[]], [[1], [2], [3]], true, "__proto__"];
    const pick = () => odd[Math.floor(random() * odd.length)];
    for (let i = 0; i < 3000; i++) {
      const move = { t: ["play", "pass", "bid", "stake", "set", "special", "fold", "call", "raise", pick()][Math.floor(random() * 10)], n: pick(), to: pick(), rows: random() < 0.5 ? pick() : [pick(), pick(), pick()], cards: random() < 0.5 ? pick() : [pick(), pick()] };
      try {
        act(r, "Ann", { t: "move", n: r.n, move }, 0, random);
      } catch (e) {
        expect((e as { why?: string }).why).toBeDefined(); // turned down, not broken
      }
      if (!waiting(r).includes(0)) run(r, r.changed, () => waiting(r).includes(0) || !waiting(r).length);
      if (!waiting(r).length) for (const id of ["Ann", "Bob", "Cat"]) try { act(r, id, { t: "ready" }, r.changed, random); } catch { /* dealt already */ }
    }
  });
});

describe("the table", () => {
  const view = (r: Room, id: string, now = 0): TableView => viewOf(r, id, now);

  it("plays for someone whose time runs out, and altogether after two", () => {
    const r = table("holdem", ["Ann"], 15);
    let now = 0;
    let missed = 0;
    for (let i = 0; i < 300 && missed < 2; i++) {
      const mine = waiting(r).includes(0);
      const from = r.from;
      now = Math.max(now, due(r)!);
      if (mine) {
        expect(now).toBe(from + 15_000);
        missed++;
      }
      tick(r, now, random);
    }
    expect(view(r, "Ann").seats[0]!.auto).toBe(true);
    // Nobody's really playing: the hand's played out, and no more are dealt.
    now = run(r, now, () => !waiting(r).length);
    expect(due(r)).toBe(null);
    act(r, "Ann", { t: "back" }, now, random);
    expect(view(r, "Ann").seats[0]!.auto).toBe(false);
    expect(due(r)).toBe(now + BETWEEN);
  });

  it("holds a dropped player's turn, then plays it, and gives it back", () => {
    const r = table("bigtwo", ["Ann", "Bob"], 0);
    const now = run(r, 0, () => waiting(r)[0] === 0);
    expect(due(r)).toBe(null); // no clock: as long as she likes
    drop(r, "Ann", now);
    expect(due(r)).toBe(now + HOLD);
    tick(r, now + HOLD, random);
    expect(waiting(r)).not.toEqual([0]);
    arrive(r, "Ann", "Ann", now + HOLD + 1);
    expect(view(r, "Ann").you).toBe(0);
  });

  it("stands still with nobody there, and is cleared away in the end", () => {
    const r = table("bigtwo", ["Ann"]);
    const n = r.n;
    drop(r, "Ann", 1000);
    expect(due(r)).toBe(1000 + EMPTY_LIFE);
    expect(tick(r, 5000, random)).toBe(true);
    expect(r.n).toBe(n);
    expect(tick(r, 1000 + EMPTY_LIFE, random)).toBe(false);
  });

  it("passes the host on, lets people take over from bots, and turns others away", () => {
    const r = table("doudizhu", ["Ann", "Bob"]);
    expect(arrive(r, "Cat", "Ann", 0)).toBe(true);
    expect(r.seats[2]!.name).toBe("Ann 2");
    expect(arrive(r, "Dan", "Dan", 0)).toBe(false);
    expect(() => act(r, "Bob", { t: "stop" }, 0, random)).toThrow("notHost");
    act(r, "Ann", { t: "leave" }, 0, random);
    expect(view(r, "Bob").seats[1]!.host).toBe(true);
    expect(view(r, "Bob").seats[0]!.name).toBe(null);
    act(r, "Bob", { t: "stop" }, 0, random);
    expect(view(r, "Bob").seats.map((s) => s.name)).toEqual(["Bob", "Ann 2", null, null]);
    arrive(r, "Dan", "Dan", 0);
    arrive(r, "Eve", "Eve", 0);
    act(r, "Bob", { t: "setup", game: "doudizhu", settings: {}, level: "easy", timer: 15 }, 0, random);
    expect(() => act(r, "Bob", { t: "start" }, 0, random)).toThrow("tooMany");
  });

  it("keeps one clock while everyone chooses at once, and deals on in the end", () => {
    const r = table("thirteen", ["Ann", "Bob"], 30);
    const from = r.from;
    act(r, "Ann", { t: "move", n: 0, move: bot(r, 0) }, 5000, random); // (an older `n` is fine here)
    expect(r.from).toBe(from);
    expect(view(r, "Bob").waiting).toContain(1);
    expect(JSON.stringify(view(r, "Bob").view)).not.toContain("rows");
    const now = run(r, 5000, () => !waiting(r).length);
    expect(now).toBe(from + 90_000);
    const n = r.n;
    expect(due(r)).toBe(now + BETWEEN);
    tick(r, now + BETWEEN, random);
    expect(r.n).toBe(n + 1);
  });

  it("keeps every choice when they come quickly, one at a time", () => {
    const r = newRoom("ACDE", 0);
    arrive(r, "Ann", "Ann", 0);
    for (const m of ['{"t":"setup","timer":15}', '{"t":"setup","settings":{"passing":"out"}}', '{"t":"setup","settings":{"topCard":false}}', '{"t":"setup","level":"strong"}']) act(r, "Ann", readMessage(m) as { t: "setup" }, 0, random);
    expect(r).toMatchObject({ game: "bigtwo", timer: 15, level: "strong", settings: { passing: "out", topCard: false, multiply: true } });
    act(r, "Ann", { t: "setup", game: "holdem" }, 0, random);
    expect(r).toMatchObject({ game: "holdem", timer: 15, settings: { blind: 100 } });
  });

  it("keeps a bot's cards from whoever sits down mid-hand, till the next deal", () => {
    const r = table("holdem", ["Ann", "Bob"]);
    arrive(r, "Cat", "Cat", 0);
    expect(view(r, "Cat")).toMatchObject({ you: 2, phase: "playing", view: null });
    act(r, "Bob", { t: "leave" }, 0, random);
    arrive(r, "Bob again", "Bob", 0);
    expect(view(r, "Bob again")).toMatchObject({ you: 1, view: null });
    const now = run(r, 0, () => !waiting(r).length); // the bots, and Ann out of time
    act(r, "Ann", { t: "ready" }, now, random);
    expect(view(r, "Cat").view).not.toBe(null);
    expect(view(r, "Bob again").view).not.toBe(null);
  });

  it("doesn't tell the table who fell short of their highest in Big Two", () => {
    const { rules } = ONLINE.bigtwo;
    expect(rules.viewFor(rules.start(startOf(readSettings("bigtwo", null)), random).state, 0)).not.toHaveProperty("owes");
  });

  it("refuses a move meant for another turn", () => {
    const r = table("bigtwo", ["Ann"]);
    run(r, 0, () => waiting(r)[0] === 0);
    expect(() => act(r, "Ann", { t: "move", n: r.n - 1, move: { t: "pass" } }, 0, random)).toThrow("late");
  });

  it("has everything it can be asked for come out as JSON", () => {
    for (const g of GAME_IDS) {
      const r = table(g, ["Ann"]);
      expect(JSON.parse(JSON.stringify(r))).toEqual(r);
    }
  });
});

it("reads messages, codes, names and settings strictly", () => {
  expect(readCode(" acde ")).toBe("ACDE");
  expect(readCode("AC0E")).toBe(null);
  expect(readName("  陳  大文\u202e ")).toBe("陳 大文");
  expect(readName(" \u200b ")).toBe(null);
  expect(readMessage("{")).toBe(null);
  expect(readMessage("null")).toBe(null);
  expect(readMessage('{"t":"setup","game":"toString","level":"easy","timer":30}')).toBe(null);
  expect(readMessage('{"t":"say","what":99}')).toBe(null);
  expect(readMessage(JSON.stringify({ t: "hello", v: 1, name: "x".repeat(5000) }))).toBe(null);
  expect(readSettings("holdem", { blind: 1e9, chips: 5, other: 1 })).toEqual({ blind: 100 });
  expect(readSettings("bigtwo", { passing: "out" })).toMatchObject({ passing: "out", straights: "two" });
});
