// An online table: who's sitting, the game under way, whose time is running
// out, and the bots. No network and no clock of its own - `now` is passed in,
// `due` says when `tick` next has something to do - so all of it can be tested.
// The room is plain JSON, saved after every change.
import type { Random } from "../cards/deck";
import { botPause, showFor } from "../games/pause";
import { type GameId, ONLINE, readSettings, startOf } from "./games";
import type { Refused, Setup, TableView, ToServer } from "./protocol";

export interface Person {
  id: string;
  name: string;
  here: boolean;
  since: number; // when they last came or went
  missed: number; // turns run out in a row
  auto: boolean; // a bot plays for them till they're back
  ready: boolean;
  fresh: boolean; // sat down mid-hand: a bot finishes it, its cards unseen
}

export interface Room extends Setup {
  code: string;
  seats: (Person | null)[]; // null: a bot's
  host: string | null;
  round: number;
  n: number;
  state: object | null; // the game's; null: choosing one
  events: { t: string }[];
  changed: number; // when the game last moved
  from: number; // when the clock now running was started
  touched: number; // when anyone last did anything
}

export const HOLD = 20_000; // a dropped player's turn is kept this long
export const BETWEEN = 45_000; // the longest a finished hand is looked at
export const LOBBY_HOLD = 120_000; // a seat, before a game, for someone who's dropped off
export const HOST_HOLD = 30_000;
export const EMPTY_LIFE = 12 * 3_600_000; // a table nobody's at
export const SEATS = 4;

export class Refusal extends Error {
  readonly why: Refused;
  constructor(why: Refused) {
    super(why);
    this.why = why;
  }
}

export const newRoom = (code: string, now: number): Room => ({
  code, game: "bigtwo", settings: readSettings("bigtwo", null), level: "normal", timer: 30,
  seats: [null, null, null, null], host: null, round: 0, n: 0, state: null, events: [], changed: now, from: now, touched: now,
});

const people = (r: Room): Person[] => r.seats.filter((p) => p !== null);
const seatOf = (r: Room, id: string): number => r.seats.findIndex((p) => p?.id === id);
const anyoneHere = (r: Room): boolean => people(r).some((p) => p.here);

export function waiting(r: Room): number[] {
  if (!r.state) return [];
  const { rules, waiting: several } = ONLINE[r.game];
  if (several) return several(r.state);
  const seat = rules.toAct(r.state);
  return seat === null ? [] : [seat];
}

const turnTime = (r: Room): number => r.timer * 1000 * (ONLINE[r.game].slow ?? 1);

// ---- People ------------------------------------------------------------------

// Someone new, or back: false if there's no seat for them.
export function arrive(r: Room, id: string, name: string, now: number): boolean {
  const old = r.seats[seatOf(r, id)];
  if (!old) {
    // (Mid-game, they take over from a bot at the next deal: leaving and
    // coming back shows nobody a second hand.)
    const seat = r.seats.indexOf(null);
    if (seat < 0) return false;
    const taken = new Set(people(r).map((p) => p.name));
    let unique = name;
    for (let i = 2; taken.has(unique); i++) unique = `${name} ${i}`;
    if (!anyoneHere(r)) resume(r, now);
    r.seats[seat] = { id, name: unique, here: true, since: now, missed: 0, auto: false, ready: false, fresh: waiting(r).length > 0 };
  } else if (!old.here) {
    if (!anyoneHere(r)) resume(r, now);
    Object.assign(old, { here: true, since: now, missed: 0, auto: false });
  }
  r.host ??= id;
  r.touched = now;
  return true;
}

// (A table left alone stands still: its clocks start again.)
function resume(r: Room, now: number): void {
  r.from = now;
  r.changed = now;
}

export function drop(r: Room, id: string, now: number): void {
  const p = r.seats[seatOf(r, id)];
  if (p?.here) Object.assign(p, { here: false, since: now });
  r.touched = now;
}

function leave(r: Room, id: string): void {
  const seat = seatOf(r, id);
  if (seat < 0) return;
  r.seats[seat] = null;
  if (!r.state) r.seats = [...people(r), ...Array<null>(SEATS).fill(null)].slice(0, SEATS);
  if (r.host === id) r.host = (people(r).find((p) => p.here) ?? people(r)[0])?.id ?? null;
}

// ---- The game ----------------------------------------------------------------

function changed(r: Room, state: object, events: { t: string }[], now: number): void {
  const before = r.state;
  r.state = state;
  r.events = events;
  r.n++;
  r.changed = now;
  if (events.some((e) => e.t === "dealt" || e.t === "redealt")) for (const p of people(r)) p.fresh = false;
  // (Choosing all at once, one person's choice doesn't restart the others' clock.)
  if (!before || !events.every((e) => e.t === "ready" || e.t === "placed")) r.from = now + showFor(events);
  if (waiting(r).length === 0) {
    r.from = now;
    for (const p of people(r)) p.ready = false;
  }
}

function play(r: Room, seat: number, move: unknown, now: number, random: Random): void {
  const x = ONLINE[r.game].rules.play(r.state!, seat, move, random);
  if (!x.ok) throw new Refusal("notAllowed");
  changed(r, x.state, x.events, now);
}

function botPlays(r: Room, seat: number, now: number, random: Random): void {
  const { rules, bots } = ONLINE[r.game];
  play(r, seat, bots[r.level](rules.viewFor(r.state!, seat), random), now, random);
}

function nextHand(r: Room, now: number, random: Random): void {
  const x = ONLINE[r.game].rules.next(r.state!, random);
  changed(r, x.state, x.events, now);
}

// (With nobody left who's playing for themself, it isn't dealt on.)
const nextAt = (r: Room): number => (!people(r).some((p) => p.here && !p.auto) ? Infinity : allReady(r) ? r.changed + 4000 : r.from + BETWEEN);
const allReady = (r: Room): boolean => people(r).every((p) => p.ready || p.auto || p.fresh || !p.here);

// What someone at the table asks for. Throws a Refusal if they can't have it.
export function act(r: Room, id: string, m: Exclude<ToServer, { t: "hello" } | { t: "say" }>, now: number, random: Random): void {
  const seat = seatOf(r, id);
  const me = r.seats[seat];
  if (!me) throw new Refusal("gone");
  r.touched = now;
  const asHost = () => {
    if (r.host !== id) throw new Refusal("notHost");
  };
  switch (m.t) {
    case "setup":
      asHost();
      if (r.state) throw new Refusal("notNow");
      // (Another game starts from its usual rules; a rule changed keeps the rest.)
      r.settings = readSettings(m.game ?? r.game, { ...(m.game && m.game !== r.game ? {} : r.settings), ...m.settings });
      r.game = m.game ?? r.game;
      r.level = m.level ?? r.level;
      r.timer = m.timer ?? r.timer;
      return;
    case "start": {
      asHost();
      if (r.state) throw new Refusal("notNow");
      const { rules } = ONLINE[r.game];
      if (people(r).length > rules.seats) throw new Refusal("tooMany");
      r.seats = r.seats.slice(0, rules.seats);
      for (const p of people(r)) Object.assign(p, { missed: 0, auto: false, fresh: false });
      r.round++;
      const x = rules.start(startOf(r.settings), random);
      changed(r, x.state, x.events, now);
      return;
    }
    case "stop":
      asHost();
      r.state = null;
      r.events = [];
      r.seats = [...people(r), ...Array<null>(SEATS).fill(null)].slice(0, SEATS);
      return;
    case "move": {
      if (!r.state) throw new Refusal("notNow");
      if (!waiting(r).includes(seat) || me.fresh) throw new Refusal("late");
      // (Choosing at once, others' choices may have gone by since.)
      if (m.n !== r.n && !ONLINE[r.game].waiting) throw new Refusal("late");
      const move = ONLINE[r.game].readMove(m.move);
      if (!move) throw new Refusal("badMessage");
      play(r, seat, move, now, random);
      Object.assign(me, { missed: 0, auto: false });
      return;
    }
    case "ready":
      if (!r.state || waiting(r).length) throw new Refusal("notNow");
      Object.assign(me, { ready: true, missed: 0, auto: false });
      if (allReady(r)) nextHand(r, now, random);
      return;
    case "back":
      if (me.auto && (waiting(r).includes(seat) || !waiting(r).length)) r.from = now;
      Object.assign(me, { missed: 0, auto: false });
      return;
    case "leave":
      leave(r, id);
      if (r.state && !waiting(r).length && anyoneHere(r) && allReady(r)) nextHand(r, now, random);
      return;
  }
}

// ---- Time --------------------------------------------------------------------

// When a bot acts for this seat.
function actsAt(r: Room, seat: number): number {
  const p = r.seats[seat];
  const soon = r.changed + botPause(r.events);
  if (!p || p.auto || p.fresh) return soon;
  const out = r.timer ? r.from + turnTime(r) : Infinity;
  return p.here ? out : Math.max(soon, Math.min(out, p.since + HOLD));
}

// When there's next something to do; null: only wait for people.
export function due(r: Room): number | null {
  const times: number[] = [];
  if (!anyoneHere(r)) return r.touched + EMPTY_LIFE;
  const host = people(r).find((p) => p.id === r.host);
  if (!host?.here) times.push((host?.since ?? 0) + HOST_HOLD);
  if (!r.state) for (const p of people(r)) if (!p.here) times.push(p.since + LOBBY_HOLD);
  if (r.state) {
    const w = waiting(r);
    times.push(...(w.length ? w.map((s) => actsAt(r, s)) : [nextAt(r)]));
  }
  const at = Math.min(...times);
  return Number.isFinite(at) ? at : null;
}

// Does what's due. False once the table is finished with.
export function tick(r: Room, now: number, random: Random): boolean {
  if (!anyoneHere(r)) return now < r.touched + EMPTY_LIFE;
  const host = people(r).find((p) => p.id === r.host);
  if (!host || (!host.here && now >= host.since + HOST_HOLD)) r.host = people(r).find((p) => p.here)!.id;
  if (!r.state) {
    for (const p of people(r)) if (!p.here && now >= p.since + LOBBY_HOLD) leave(r, p.id);
    return true;
  }
  const w = waiting(r);
  if (!w.length) {
    if (now >= nextAt(r)) nextHand(r, now, random);
    return true;
  }
  const seat = w.find((s) => now >= actsAt(r, s));
  if (seat === undefined) return true;
  const p = r.seats[seat];
  if (p?.here && !p.auto && !p.fresh) {
    p.missed++;
    p.auto = p.missed >= 2;
  }
  botPlays(r, seat, now, random);
  return true;
}

// The table as one person is sent it: their own cards, and nobody else's.
export function viewOf(r: Room, id: string, now: number): TableView {
  const you = seatOf(r, id);
  const w = waiting(r);
  const between = r.state !== null && !w.length;
  const total = between ? BETWEEN : turnTime(r);
  const over = r.from + total - now;
  return {
    code: r.code, game: r.game, settings: r.settings, level: r.level, timer: r.timer,
    phase: r.state ? "playing" : "lobby",
    seats: r.seats.map((p) => ({ name: p?.name ?? null, here: p?.here ?? true, host: p !== null && p.id === r.host, auto: p?.auto ?? false, ready: p?.ready ?? true })),
    you, round: r.round, n: r.n, events: r.events,
    view: r.state && !r.seats[you]?.fresh ? ONLINE[r.game as GameId].rules.viewFor(r.state, you) : null,
    waiting: w, left: r.state && total ? Math.max(0, Math.min(total, over)) : null, total,
  };
}
