// How the bots play 升級. They see what anyone in their seat would: their own
// cards, every card played so far, and who has run out of what.
//
// One way of playing (`choose`) does for all of them. `normal` remembers what
// has gone; `strong` also tries its few best ideas over many deals that fit
// what's known, each played out to the end by that same way of playing.
import { type Card, isJoker, type Suit, suitOf } from "../../cards/card";
import type { Random } from "../../cards/deck";
import type { Bot } from "../rules";
import { pickBest } from "../search";
import { type Call, calls, KITTY, type Move, type Play, SEATS, sideOf, trumpOf, type View } from "./game";
import { ALL, type Group, groupOf, height, isTrump, ladder, owed, PACK, type Part, partsOf, points, power, print, runs, shapeOf, sizeOf, type Trump, TRUMPS, winnerOf } from "./hands";

export type Level = "easy" | "normal" | "strong";

const twin = (c: Card): Card => (c < PACK ? c + PACK : c - PACK);
const worthOf = Array.from({ length: ALL }, (_, c) => points([c]));

// Every card's place under these trumps, looked up rather than worked out.
interface Known { t: Trump; group: Group[]; height: number[] }
let memo: Known | null = null;
function known(t: Trump): Known {
  if (memo && memo.t.level === t.level && memo.t.suit === t.suit) return memo;
  const all = Array.from({ length: ALL }, (_, c) => c);
  return (memo = { t, group: all.map((c) => groupOf(c, t)), height: all.map((c) => power(c, t)) });
}

// What a player goes by: how high the cards they can't see go in each group,
// singly and in pairs, and who is out of what.
interface Sight {
  k: Known;
  seat: number;
  dealer: number;
  top: (g: Group) => number; // the highest single card someone else may hold
  topPair: (g: Group) => number; // and the highest pair; -1: none
  out: (seat: number, g: Group) => boolean;
}

const safe = (s: Sight, p: Part, g: Group): boolean => (p.len ? s.topPair(g) <= p.top : s.top(g) <= p.top);

// --- leading ---

interface Idea { cards: Card[]; score: number }

function leads(s: Sight, hand: readonly Card[]): Idea[] {
  const { k, seat } = s;
  const ours = sideOf(seat) === sideOf(s.dealer);
  const mate = (seat + 2) % SEATS;
  const foes = [(seat + 1) % SEATS, (seat + 3) % SEATS];
  const out: Idea[] = [];
  const trumps = hand.filter((c) => k.group[c] === TRUMPS).length;
  for (const g of [0, 1, 2, 3, 4] as Group[]) {
    const own = hand.filter((c) => k.group[c] === g);
    if (!own.length) continue;
    const parts = partsOf(own, k.t);
    const sure = parts.filter((p) => safe(s, p, g));
    const ruffed = g !== TRUMPS && foes.some((f) => s.out(f, g) && !s.out(f, TRUMPS));
    const nobody = g !== TRUMPS && foes.every((f) => s.out(f, TRUMPS));
    const seen = new Set<number>();
    for (const p of parts) {
      const key = p.len * 100 + p.top;
      if (seen.has(key)) continue;
      seen.add(key);
      const pts = points(p.cards);
      const size = sizeOf(p.len);
      const wins = sure.includes(p);
      let score: number;
      if (g === TRUMPS) {
        // Drawing trumps suits the dealer's side, and whoever has most.
        score = (ours ? 5 : -5) + (trumps - hand.length * 0.38) * 1.2 - (p.len ? 0 : p.top * 0.9) + p.len * 9 + (wins ? 7 : -pts * 0.9);
        if (wins && p.len === 0) score -= 4; // (a sure trick later, and perhaps the last)
      } else if (wins) {
        score = ruffed ? -6 - pts * 1.5 : 24 + size * 5 + pts * 0.6 - own.length * (nobody ? 0 : 0.8);
      } else {
        score = 3 - own.length * 0.9 - pts * 1.4 - (p.len ? p.top * 0.2 : p.top * 0.5) + p.len * 7;
        if (s.out(mate, g) && !s.out(mate, TRUMPS)) score += 9 + pts;
        if (ruffed) score -= ours ? 5 : 1;
      }
      out.push({ cards: p.cards, score });
    }
    // Everything there that can't be beaten, at once.
    if (sure.length > 1 && (g !== TRUMPS || sure.length === parts.length)) {
      const cards = sure.flatMap((p) => p.cards);
      out.push({ cards, score: ruffed ? -12 : 26 + cards.length * 5 + points(cards) * 0.6 - (g === TRUMPS ? 10 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

// --- following ---

// What letting a card go costs: a high one, a trump, half of a pair.
const cost = (k: Known, has: ReadonlySet<Card>, c: Card): number =>
  k.height[c]! * (k.group[c] === TRUMPS ? 1.5 : 0.8) + (k.group[c] === TRUMPS ? 14 : 0) + (has.has(twin(c)) ? 4 : 0);

// A legal way to follow, giving first whatever `price` says is cheapest.
function give(k: Known, hand: readonly Card[], lead: readonly Card[], shape: readonly number[], price: (c: Card) => number): Card[] {
  const g = k.group[lead[0]!]!;
  const n = lead.length;
  const by = (cards: readonly Card[]) => cards.map((c) => [price(c), c] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const own = hand.filter((c) => k.group[c] === g);
  if (own.length <= n) return own.length === n ? own : [...own, ...by(hand.filter((c) => k.group[c] !== g)).slice(0, n - own.length)];
  const given = shape.length ? owed(own, shape, k.t, (tops, l, len) => {
    const sum = (top: number) => { let x = 0; for (let i = 0; i < len; i++) for (const c of l[top - i]!.at(-1)!) x += price(c); return x; };
    return tops.reduce((a, b) => (sum(b) < sum(a) ? b : a));
  }).cards : [];
  return given.length >= n ? given : [...given, ...by(own.filter((c) => !given.includes(c))).slice(0, n - given.length)];
}

// Ways to win the trick as it stands, cheapest first.
function winners(k: Known, hand: readonly Card[], trick: readonly Play[], parts: readonly Part[], best: readonly Card[], price: (c: Card) => number): Card[][] {
  const lead = trick[0]!.cards;
  const led = k.group[lead[0]!]!;
  const own = hand.filter((c) => k.group[c] === led);
  const trump = k.group[best[0]!] === TRUMPS;
  const n = lead.length;
  if (own.length && (parts.length > 1 || (trump && led !== TRUMPS))) return [];
  const from = own.length ? own : hand.filter((c) => k.group[c] === TRUMPS);
  if (from.length < n) return [];
  const beat = own.length || trump ? height(best, parts, k.t)! : -1;
  if (n === 1) {
    const seen = new Set<number>();
    return from.filter((c) => k.height[c]! > beat).sort((a, b) => price(a) - price(b)).filter((c) => !seen.has(k.height[c]! * 20 + worthOf[c]!) && seen.add(k.height[c]! * 20 + worthOf[c]!)).map((c) => [c]);
  }
  const shape = shapeOf(parts);
  const by = (cards: readonly Card[]) => [...cards].sort((a, b) => price(a) - price(b));
  if (!shape.length) {
    return by(from.filter((c) => k.height[c]! > beat)).slice(0, 3).map((c) => [c, ...by(from.filter((x) => x !== c)).slice(0, n - 1)]);
  }
  const out: Card[][] = [];
  for (const top of runs(ladder(from, k.t), shape[0]!)) {
    if (top <= beat) continue;
    const l = ladder(from, k.t);
    const cards = Array.from({ length: shape[0]! }, (_, i) => l[top - i]!.pop()!).flat();
    const rest = from.filter((c) => !cards.includes(c));
    const more = owed(rest, shape.slice(1), k.t);
    if (more.shape.join() !== shape.slice(1).join()) continue;
    cards.push(...more.cards);
    cards.push(...by(rest.filter((c) => !more.cards.includes(c))).slice(0, n - cards.length));
    out.push(cards);
  }
  return out;
}

function answers(s: Sight, hand: readonly Card[], trick: readonly Play[]): Idea[] {
  const { k, seat } = s;
  const lead = trick[0]!.cards;
  const parts = partsOf(lead, k.t);
  const shape = shapeOf(parts);
  const has = new Set(hand);
  const at = trick[winnerOf(trick, k.t)]!;
  const mate = sideOf(at.seat) === sideOf(seat);
  const led = k.group[lead[0]!]!;
  const wonBy = k.group[at.cards[0]!]!;
  const left = SEATS - 1 - trick.length; // still to play after this
  const foe = (seat + 1) % SEATS; // (if anyone is to play, the next is against us)
  const on = trick.reduce((n, p) => n + points(p.cards), 0);
  // How likely what's winning now is to hold.
  const holds = (g: Group, top: number): number => {
    if (!left) return 1;
    const ruffs = g !== TRUMPS && s.out(foe, led) && !s.out(foe, TRUMPS);
    if (ruffs) return 0.25;
    if (g === TRUMPS && led !== TRUMPS && !s.out(foe, led)) return 0.97;
    const over = shape.length ? s.topPair(g) : s.top(g);
    return over <= top ? (g === TRUMPS ? 1 : 0.92) : shape.length ? 0.75 : Math.max(0.15, 0.75 - (over - top) * 0.07);
  };
  const price = (c: Card) => cost(k, has, c);
  const hold = holds(wonBy, height(at.cards, parts, k.t) ?? 15);
  const out: Idea[] = [];
  const add = (cards: Card[], odds: number) => {
    const key = [...cards].sort((a, b) => a - b).join();
    if (out.some((o) => o.cards.length === cards.length && [...o.cards].sort((a, b) => a - b).join() === key)) return;
    const pts = on + points(cards);
    out.push({ cards, score: (2 * odds - 1) * (pts + 3) - cards.reduce((n, c) => n + price(c), 0) * 0.33 });
  };
  const odds = mate ? hold : 1 - hold > 0.5 && left ? 0.35 : left === 2 || left === 1 ? (1 - hold) * 0.5 : 0;
  add(give(k, hand, lead, shape, (c) => price(c) + worthOf[c]! * 1.2), odds);
  add(give(k, hand, lead, shape, (c) => price(c) * 0.3 - worthOf[c]! * 3), odds);
  for (const w of winners(k, hand, trick, parts, at.cards, (c) => price(c) - worthOf[c]! * 0.8)) add(w, holds(k.group[w[0]!]!, height(w, parts, k.t)!));
  return out.sort((a, b) => b.score - a.score);
}

const ideasFrom = (s: Sight, hand: readonly Card[], trick: readonly Play[]): Idea[] => (trick.length ? answers(s, hand, trick) : leads(s, hand));

// --- what's known ---

// Who has shown they're out of what.
function voids(v: View, k: Known): boolean[][] {
  const out = Array.from({ length: SEATS }, () => [false, false, false, false, false]);
  for (let i = 0; i < v.turns.length; i++) {
    const lead = v.turns[i - (i % SEATS)]!.cards;
    const g = k.group[lead[0]!]!;
    if (i % SEATS && v.turns[i]!.cards.some((c) => k.group[c] !== g)) out[v.turns[i]!.seat]![g] = true;
  }
  return out;
}

const unseenOf = (v: View): Card[] => {
  const seen = new Set([...v.cards, ...v.turns.flatMap((t) => t.cards), ...(v.kitty ?? [])]);
  return Array.from({ length: ALL }, (_, c) => c).filter((c) => !seen.has(c));
};

function sight(v: View, remembers = true): Sight {
  const k = known(trumpOf(v));
  const [single, pair] = [[-1, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
  const unseen = remembers ? unseenOf(v) : Array.from({ length: ALL }, (_, c) => c).filter((c) => !v.cards.includes(c));
  const there = new Set(unseen);
  for (const c of unseen) {
    const g = k.group[c]!;
    if (k.height[c]! > single[g]!) single[g] = k.height[c]!;
    if (c < PACK && k.height[c]! > pair[g]! && there.has(twin(c))) pair[g] = k.height[c]!;
  }
  const gone = remembers ? voids(v, k) : Array.from({ length: SEATS }, () => [false, false, false, false, false]);
  return { k, seat: v.seat!, dealer: v.dealer!, top: (g) => single[g]!, topPair: (g) => pair[g]!, out: (seat, g) => gone[seat]![g]! };
}

const trickOf = (v: View): Play[] => v.turns.slice(v.round);

// Every sensible play now, best first: for the bots, and for hints.
export const ideas = (v: View): Idea[] => ideasFrom(sight(v), v.cards, trickOf(v));

// --- calling ---

// How good a hand is with these trumps: how many, and how high.
function strength(hand: readonly Card[], t: Trump): number {
  let sum = 0;
  for (const c of hand) {
    if (!isTrump(c, t)) continue;
    const h = power(c, t);
    sum += 1 + (h >= 12 ? 0.9 + (h - 12) * 0.3 : h >= 10 ? 0.3 : 0) + (hand.includes(twin(c)) ? 0.35 : 0);
  }
  return sum;
}

const suitOfCall = (c: Call): Suit | null => (isJoker(print(c.cards[0]!)) ? null : suitOf(print(c.cards[0]!)));

function call(v: View, nerve: number): Move {
  const all = calls(v, v.seat!, v.cards);
  const n = v.cards.length;
  const level = v.level;
  const scored = all.map((c) => ({ c, s: strength(v.cards, { level, suit: suitOfCall(c) }) + (suitOfCall(c) === null ? 0.16 * n : 0) })).sort((a, b) => b.s - a.s || a.c.strength - b.c.strength);
  const best = scored[0];
  if (!best) return { t: "wait" };
  const mine = v.call?.seat === v.seat;
  const mate = v.call !== null && !mine && sideOf(v.call.seat) === sideOf(v.seat!);
  // A fair share of trumps is a third of the hand; calling early is a bet on it.
  const ours = v.dealer === null || sideOf(v.dealer) === sideOf(v.seat!);
  let need = n * (0.42 - nerve * 0.05) + 1.6 - (v.dealer === null ? 0.9 : ours ? 0.3 : 0) - (v.left === 0 && !v.call ? 1.5 : 0);
  if (mine) need += 1.5; // (a pair shown is a pair known)
  else if (v.call) {
    // What the trumps are now is good enough, or better for us than these?
    const now = strength(v.cards, { level, suit: suitOfCall(v.call) });
    if (best.s < now + (mate ? 3 : 0.5)) return { t: "wait" };
    need += mate ? 1.5 : 0;
  }
  return best.s >= need ? { t: "call", cards: best.c.cards } : { t: "wait" };
}

// --- burying ---

// The eight to put away: whole short suits if they'll go, never trumps or
// sure winners, and points only where they're safe.
function bury(v: View, short: number, care: number): Card[] {
  const k = known(trumpOf(v));
  const has = new Set(v.cards);
  const trumps = v.cards.filter((c) => k.group[c] === TRUMPS).length;
  const risk = care * Math.max(0.5, 1.6 - trumps / 14);
  const keep = new Map<Card, number>();
  for (const g of [0, 1, 2, 3] as Suit[]) {
    const own = v.cards.filter((c) => k.group[c] === g);
    const loose = own.filter((c) => k.height[c]! < 11);
    for (const c of own) {
      const h = k.height[c]!;
      const pair = has.has(twin(c));
      const ace = own.some((x) => k.height[x] === 11);
      keep.set(c, h * 0.7 + (h === 11 ? 22 : 0) + (pair ? 5 + h * 0.8 : 0) + (h === 10 && ace ? 5 : 0) + worthOf[c]! * risk + Math.min(loose.length, 10) * short);
    }
  }
  const score = (c: Card) => keep.get(c) ?? 60 + k.height[c]! * 2 + (has.has(twin(c)) ? 8 : 0);
  return [...v.cards].sort((a, b) => score(a) - score(b)).slice(0, KITTY);
}

// --- trying ideas out ---

// The cards not seen, dealt to fit what's known: nobody gets a suit they've
// run out of, a card shown in a call stays with whoever called, and the
// dealer seldom buried trumps or aces.
function fill(v: View, k: Known, unseen: readonly Card[], gone: readonly (readonly boolean[])[], random: Random): { hands: Card[][]; kitty: Card[] } {
  const me = v.seat!;
  const room = v.counts.map((n, s) => (s === me ? 0 : n));
  const hands: Card[][] = v.counts.map((_, s) => (s === me ? [...v.cards] : []));
  const kitty: Card[] = v.kitty ? [...v.kitty] : [];
  let under = v.kitty ? 0 : KITTY;
  const caller = v.call && v.call.seat !== me ? v.call : null;
  const order = unseen.map((c) => {
    const g = k.group[c]!;
    let n = 0;
    for (let s = 0; s < SEATS; s++) if (s !== me && !gone[s]![g]) n++;
    return [n + random(), c] as const;
  }).sort((a, b) => a[0] - b[0]);
  for (const [, c] of order) {
    const g = k.group[c]!;
    if (caller?.cards.includes(c) && room[caller.seat]! > 0) {
      hands[caller.seat]!.push(c);
      room[caller.seat]!--;
      continue;
    }
    const low = under * (g === TRUMPS ? 0.04 : k.height[c] === 11 ? 0.05 : worthOf[c] ? 0.5 : 1.8);
    let sum = low;
    for (let s = 0; s < SEATS; s++) if (!gone[s]![g]) sum += room[s]!;
    let at = random() * sum;
    let to = -1;
    if (sum > 0) {
      for (let s = 0; s < SEATS && to < 0; s++) if (!gone[s]![g] && room[s]! > 0 && (at -= room[s]!) < 0) to = s;
    } else to = room.findIndex((n) => n > 0);
    if (to < 0 && under > 0) {
      kitty.push(c);
      under--;
    } else {
      if (to < 0) to = room.findIndex((n) => n > 0);
      hands[to]!.push(c);
      room[to]!--;
    }
  }
  return { hands, kitty };
}

// The rest of the hand, played by everyone as `choose` would: what the side
// without the deal ends up with.
function playOut(v: View, k: Known, deal: { hands: Card[][]; kitty: Card[] }, first: readonly Card[]): number {
  const hands = deal.hands.map((h) => [...h]);
  let trick = trickOf(v);
  let turn = v.seat!;
  let taken = v.points;
  let move: readonly Card[] | null = first;
  const dealers = sideOf(v.dealer!);
  // (Within a deal made up, everyone knows what's out: it saves remembering.)
  const s: Sight = {
    k, seat: 0, dealer: v.dealer!,
    top(g) { let m = -1; for (let i = 0; i < SEATS; i++) if (i !== this.seat) for (const c of hands[i]!) if (k.group[c] === g && k.height[c]! > m) m = k.height[c]!; return m; },
    topPair(g) { let m = -1; for (let i = 0; i < SEATS; i++) if (i !== this.seat) for (const c of hands[i]!) if (c < PACK && k.group[c] === g && k.height[c]! > m && hands[i]!.includes(c + PACK)) m = k.height[c]!; return m; },
    out: (seat, g) => !hands[seat]!.some((c) => k.group[c] === g),
  };
  for (;;) {
    s.seat = turn;
    const cards: readonly Card[] = move ?? ideasFrom(s, hands[turn]!, trick)[0]!.cards;
    move = null;
    hands[turn] = hands[turn]!.filter((c) => !cards.includes(c));
    trick = [...trick, { seat: turn, cards: [...cards] }];
    turn = (turn + 1) % SEATS;
    if (trick.length < SEATS) continue;
    const winner = trick[winnerOf(trick, k.t)]!.seat;
    const theirs = sideOf(winner) !== dealers;
    if (theirs) for (const p of trick) for (const c of p.cards) taken += worthOf[c]!;
    if (!hands[winner]!.length) return theirs ? taken + points(deal.kitty) * 2 * sizeOf(partsOf(trick[0]!.cards, k.t)[0]!.len) : taken;
    trick = [];
    turn = winner;
  }
}
// What that's worth: levels count, and so does coming close.
const value = (taken: number): number => Math.min(taken, 200) / 40 + (taken >= 80 ? 1 : 0) - (taken === 0 ? 0.5 : 0);

const remembering: Bot<View, Move> = (v) =>
  v.phase === "deal" ? call(v, 0) : v.phase === "bury" ? { t: "bury", cards: bury(v, 1.1, 1) } : { t: "play", cards: ideas(v)[0]!.cards };

const IDEAS = 6;
const thinking = (deals: number, trust = 0.01): Bot<View, Move> => (v, random) => {
  if (v.phase !== "play") return remembering(v, random);
  const s = sight(v);
  const tries = ideasFrom(s, v.cards, trickOf(v)).slice(0, IDEAS);
  if (tries.length === 1 || v.cards.length === tries[0]!.cards.length) return { t: "play", cards: tries[0]!.cards };
  const unseen = unseenOf(v);
  const gone = voids(v, s.k);
  const sign = sideOf(v.seat!) === sideOf(v.dealer!) ? -1 : 1;
  // (A shorter hand plays out faster: as long a think goes further.)
  const best = pickBest(tries.length, Math.round(deals * Math.min(4, 25 / v.cards.length)), () => {
    const made = fill(v, s.k, unseen, gone, random);
    return (i) => sign * value(playOut(v, s.k, made, tries[i]!.cards));
  }, (i) => tries[i]!.score * trust);
  return { t: "play", cards: tries[best]!.cards };
};

// Plays by what's in hand alone, and not always well: the first to play for fun.
const easy: Bot<View, Move> = (v, random) => {
  if (v.phase === "deal") return random() < 0.3 ? { t: "wait" } : call(v, 1);
  if (v.phase === "bury") return { t: "bury", cards: bury(v, 0.3, 0.4) };
  const all = ideasFrom(sight(v, false), v.cards, trickOf(v));
  return { t: "play", cards: all[random() < 0.3 && all.length > 1 ? 1 + Math.floor(random() * Math.min(2, all.length - 1)) : 0]!.cards };
};

export const BOTS: Record<Level, Bot<View, Move>> = { easy, normal: remembering, strong: thinking(40) };
// For hints: the eight it would put away.
export const putAway = (v: View): Card[] => bury(v, 1.1, 1);
export { remembering, thinking };
