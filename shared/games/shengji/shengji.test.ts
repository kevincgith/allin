import { expect, it } from "vitest";
import { type Card, parseCard } from "../../cards/card";
import { seededRandom } from "../../cards/deck";
import { calls, climb, DEFAULT_SETTINGS, type Move, shengji, sideOf, type State, worth } from "./game";
import { ALL, beaten, follows, groupOf, height, owed, PACK, partsOf, points, shapeOf, sorted, type Trump, winnerOf } from "./hands";

// "AS AS 3D": a second one of the same comes from the other pack.
const cards = (codes: string): Card[] => {
  const seen = new Set<Card>();
  return codes.split(" ").map((x) => {
    const c = parseCard(x);
    const mine = seen.has(c) ? c + PACK : c;
    seen.add(c);
    return mine;
  });
};
const at = (level: string, suit: string | null): Trump => ({ level: "23456789TJQKA".indexOf(level), suit: suit === null ? null : ("DCHS".indexOf(suit) as 0) });
const T = at("7", "S");
const parts = (codes: string, t = T) => partsOf(cards(codes), t).map((p) => [p.len, p.cards.length]);

it("knows what's a trump, and how high", () => {
  const all = cards("RJ BJ 7S 7H AS 2S AH 8H 6H");
  expect(all.map((c) => groupOf(c, T))).toEqual([4, 4, 4, 4, 4, 4, 2, 2, 2]);
  expect(sorted([...all].reverse(), T)).toEqual(all);
  expect(groupOf(cards("AS")[0]!, at("7", null))).toBe(3);
  expect(points(cards("5S 5D TH KC AS 4C RJ"))).toBe(30);
});

it("finds runs of pairs: across the level, up through the trumps, never across suits", () => {
  expect(parts("6H 6H 8H 8H")).toEqual([[2, 4]]);
  expect(parts("AS AS 7H 7H 7S 7S BJ BJ RJ RJ")).toEqual([[5, 10]]);
  expect(parts("7H 7H 7D 7D")).toEqual([[1, 2], [1, 2]]); // the same height
  expect(parts("7H 7D")).toEqual([[0, 1], [0, 1]]);
  expect(parts("RJ BJ")).toEqual([[0, 1], [0, 1]]);
  expect(parts("3H 3H 4H 4H 9H 9H KH")).toEqual([[2, 4], [1, 2], [0, 1]]);
  expect(parts("7H 7H BJ BJ", at("7", null))).toEqual([[2, 4]]);
});

const win = (plays: string[], t = T) => winnerOf(plays.map((p) => ({ cards: cards(p) })), t);
it("gives the trick to the right play", () => {
  expect(win(["KH", "AH", "AD", "2H"])).toBe(1);
  expect(win(["KH", "AH", "2S", "3S"])).toBe(3);
  expect(win(["AH", "AH", "3D", "4D"])).toBe(0); // the first of two the same
  expect(win(["7H", "7D", "AS", "2S"])).toBe(0); // level cards off trumps are equal
  expect(win(["3H 3H", "AH KH", "4H 4H", "RJ BJ"])).toBe(2); // only a pair beats a pair
  expect(win(["3H 3H 4H 4H", "5H 5H 9H 9H", "2S 2S 3S 3S", "AS AS KS KS"])).toBe(3);
  expect(win(["3H 3H 4H 4H", "6H 6H 8H 8H", "2S 2S 4S 4S", "AS AS QS QS"])).toBe(1);
  // Several at once: only trumps of the same shape win them.
  expect(win(["AH AH KH", "2H 3H 4H", "2S 2S 3S", "3S 3S RJ"])).toBe(3);
  expect(win(["AH AH KH", "2H 3H 4H", "2S 4S 3S", "3D 3D RJ"])).toBe(0);
});

it("makes everyone follow as far as they can", () => {
  const ok = (hand: string, lead: string, play: string) => {
    const h = cards(hand);
    const left = [...h];
    const p = cards(play).map((c) => left.splice(left.findIndex((x) => x % PACK === c % PACK), 1)[0]!);
    return follows(h, cards(lead), p, T);
  };
  expect(ok("3H AD", "KH", "AD")).toBe(false);
  expect(ok("7H AD", "KH", "AD")).toBe(true); // the 7 is a trump
  expect(ok("7H AD", "2S", "AD")).toBe(false);
  expect(ok("3H 4H 4H 9D", "KH KH", "3H 4H")).toBe(false);
  expect(ok("3H 4H 4H 9D", "KH KH", "4H 4H")).toBe(true);
  expect(ok("3H 4H 5H 9D", "KH KH", "3H 9D")).toBe(false);
  expect(ok("3H 9C 9D", "KH KH", "3H 9D")).toBe(true);
  expect(ok("3H 3H 4H 4H 9H 9H", "TH TH JH JH", "3H 3H 9H 9H")).toBe(false); // a run for a run
  expect(ok("3H 3H 4H 4H 9H 9H", "TH TH JH JH", "3H 3H 4H 4H")).toBe(true);
  expect(ok("3H 3H 5H 5H 9H TH", "QH QH JH JH", "3H 3H 9H TH")).toBe(false); // then pairs
  expect(ok("3H 3H 5H 9H TH", "QH QH JH JH", "3H 5H 9H TH")).toBe(false);
  expect(ok("3H 3H 5H 9H TH", "QH QH JH JH", "3H 3H 5H TH")).toBe(true);
});

it("calls trumps by strength, and only makes your own stronger", () => {
  const s = { settings: DEFAULT_SETTINGS, level: 0, call: null };
  const hand = cards("2S 2S 2H BJ BJ RJ");
  expect(calls(s, 0, hand).map((c) => c.strength)).toEqual([1, 2, 1, 3]);
  expect(calls({ ...s, settings: { ...DEFAULT_SETTINGS, noTrump: false } }, 0, hand)).toHaveLength(3);
  expect(calls({ ...s, call: { seat: 1, cards: cards("2D"), strength: 1 } }, 0, hand).map((c) => c.strength)).toEqual([2, 3]);
  expect(calls({ ...s, call: { seat: 0, cards: cards("2S"), strength: 1 } }, 0, hand).map((c) => c.strength)).toEqual([2]);
  expect(calls({ ...s, call: { seat: 0, cards: cards("2H"), strength: 1 } }, 0, hand)).toEqual([]);
  expect(calls({ ...s, call: { seat: 1, cards: cards("2D 2D"), strength: 2 } }, 0, hand).map((c) => c.strength)).toEqual([3]);
});

it("turns points into levels", () => {
  expect([0, 5, 35, 40, 75, 80, 115, 120, 160, 200, 400].map((n) => { const w = worth(n); return w.held ? w.up : -w.up - 10; })).toEqual([3, 2, 2, 1, 1, -10, -10, -11, -12, -13, -13]);
  expect(climb(0, 3, false, true)).toBe(3);
  expect(climb(2, 3, true, true)).toBe(3); // stops at 5
  expect(climb(3, 2, true, true)).toBe(5);
  expect(climb(3, 2, true, false)).toBe(3); // it's won with the deal or not at all
  expect(climb(11, 3, false, true)).toBe(12); // nobody skips the ace
  expect(climb(12, 1, false, true)).toBe(13);
  expect(climb(12, 3, false, false)).toBe(12);
});

const must = (s: State, seat: number, move: Move, random = seededRandom(1)): State => {
  const r = shengji.play(s, seat, move, random);
  if (!r.ok) throw new Error(r.why);
  return r.state;
};
const table = (hands: string[], over: Partial<State> = {}): State => ({
  ...shengji.start(DEFAULT_SETTINGS, seededRandom(1)).state, phase: "play", level: T.level, suit: T.suit, dealer: 0, turn: 0, deck: [], hands: hands.map(cards), kitty: cards("KD KD 3C 3C 4C 4C 6C 6C"), ...over,
});

it("lets through a throw nobody can beat, and cuts down one they can", () => {
  const s = table(["AH AH KH 2D", "3H 4H 6H 9D", "QH QH JH 9C", "3S 4S 2S TC"]);
  expect(must(s, 0, { t: "play", cards: s.hands[0]!.slice(0, 3) }).turns[0]!.cards).toHaveLength(3);
  const t = table(["AH QH QH 2D", "3H 4H KH 9D", "KH KH JH 9C", "3S 4S 2S TC"].map((x, i) => (i === 1 ? "3H 4H 6H 9D" : x)));
  const r = shengji.play(t, 0, { t: "play", cards: t.hands[0]!.slice(0, 3) }, seededRandom(1));
  if (!r.ok) throw new Error(r.why);
  expect(r.events.map((e) => e.t)).toEqual(["thrown", "played"]);
  expect(r.state.turns[0]!.cards).toEqual(t.hands[0]!.slice(1, 3)); // the pair of queens
  expect(r.state.hands[0]).toHaveLength(2);
  expect(shengji.play(s, 0, { t: "play", cards: [s.hands[0]![0]!, s.hands[0]![3]!] }, seededRandom(1))).toEqual({ ok: false, why: "oneSuit" });
});

it("counts the kitty for whoever takes the last trick", () => {
  let s = table(["3H 3H", "AH AH", "4H 5H", "TH TH"], { points: 40, levels: [5, 5] });
  for (const seat of [0, 1, 2, 3]) s = must(s, seat, { t: "play", cards: s.hands[seat]! });
  // 40, the 5 and two 10s, and the kitty's 20 four times over for a pair.
  expect(s.result).toMatchObject({ points: 145, kitty: 20, times: 4, held: false, up: 1, levels: [5, 6], champion: null, deltas: [-1, 1, -1, 1] });
  expect(shengji.next(s, seededRandom(3)).state).toMatchObject({ dealer: 1, level: 6, hand: 2 });
  let w = table(["AH", "3H", "4H", "5H"], { levels: [12, 3], points: 75, kitty: cards("KD 3C") });
  for (const seat of [0, 1, 2, 3]) w = must(w, seat, { t: "play", cards: w.hands[seat]! });
  expect(w.result).toMatchObject({ points: 75, times: 0, held: true, champion: 0 });
  expect(shengji.next(w, seededRandom(3)).state).toMatchObject({ levels: [0, 0], dealer: shengji.next(w, seededRandom(3)).state.call?.seat ?? null });
});

// Anything legal, at random: every rule keeps its word for whole games.
export function anything(s: State, seat: number, random: () => number): Move {
  const hand = s.hands[seat]!;
  const t = { level: s.level, suit: s.suit };
  const any = <X>(all: readonly X[]): X => all[Math.floor(random() * all.length)]!;
  if (s.phase === "deal") {
    const all = calls(s, seat, hand);
    return random() < 0.5 ? { t: "wait" } : { t: "call", cards: any(all).cards };
  }
  if (s.phase === "bury") return { t: "bury", cards: [...hand].sort(() => random() - 0.5).slice(0, 8) };
  const lead = s.turns[s.round]?.cards;
  if (!lead) {
    const g = groupOf(any(hand), t);
    const own = hand.filter((c) => groupOf(c, t) === g);
    return { t: "play", cards: random() < 0.2 ? own.filter(() => random() < 0.5).concat(own[0]!).filter((c, i, a) => a.indexOf(c) === i) : any(partsOf(own, t)).cards };
  }
  const g = groupOf(lead[0]!, t);
  const own = hand.filter((c) => groupOf(c, t) === g);
  const given = own.length <= lead.length ? own : owed(own, shapeOf(partsOf(lead, t)), t, any).cards;
  const rest = (own.length > lead.length ? own : hand).filter((c) => !given.includes(c)).sort(() => random() - 0.5);
  return { t: "play", cards: [...given, ...rest].slice(0, lead.length) };
}
it("plays whole games of anything legal, and every card is accounted for", () => {
  const random = seededRandom(8);
  let { state: s } = shengji.start(DEFAULT_SETTINGS, random);
  let champions = 0;
  for (let hand = 0; hand < 120; hand++) {
    while (shengji.toAct(s) !== null) {
      const seat = s.turn;
      s = must(s, seat, anything(s, seat, random), random);
      const v = shengji.viewFor(s, (seat + 1) % 4);
      expect("hands" in v || "deck" in v || "said" in v).toBe(false);
      if (v.kitty && !s.result) expect(v.seat).toBe(s.dealer);
      expect(new Set([...s.deck, ...s.hands.flat(), ...s.kitty, ...s.turns.flatMap((t) => t.cards)]).size).toBe(ALL);
    }
    expect(s.turns.flatMap((t) => t.cards)).toHaveLength(100);
    expect(s.result!.points - s.result!.kitty * s.result!.times + s.result!.kitty).toBeLessThanOrEqual(200);
    expect(s.result!.deltas.filter((d) => d > 0)).toHaveLength(2);
    const won = s.result!.held ? sideOf(s.dealer!) : 1 - sideOf(s.dealer!);
    expect(s.result!.deltas[won]).toBeGreaterThan(0);
    if (s.result!.champion !== null) champions++;
    s = shengji.next(s, random).state;
  }
  expect(champions).toBeGreaterThan(0);
});

it("measures a play by its longest run", () => {
  const lead = partsOf(cards("3H 3H 4H 4H KH KH"), T);
  expect(height(cards("2S 2S 3S 3S AS AS"), lead, T)).toBe(1);
  expect(height(cards("2S 2S 4S 4S AS AS"), lead, T)).toBe(null);
  expect(beaten(partsOf(cards("QH"), T)[0]!, 2, cards("KH 3D"), T)).toBe(true);
  expect(beaten(partsOf(cards("QH QH"), T)[0]!, 2, cards("KH AH 3D"), T)).toBe(false);
});
