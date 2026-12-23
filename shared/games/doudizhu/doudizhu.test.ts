import { describe, expect, it } from "vitest";
import { parseCards, type Card } from "../../cards/card";
import { deckWithJokers, seededRandom, shuffle } from "../../cards/deck";
import { choose } from "../bigtwo/hands";
import { doudizhu, legalHands, reading, stake, type Move, type State } from "./game";
import { beats, byPower, count, type Kind, power, readings, shapes } from "./hands";

// "333 4 X D": ranks only, suits dealt out as they come; X black joker, D red.
function cards(text: string): Card[] {
  const seen = new Map<string, number>();
  return [...text.replace(/\s/g, "")].map((r) => {
    if (r === "X") return 52;
    if (r === "D") return 53;
    const n = seen.get(r) ?? 0;
    seen.set(r, n + 1);
    return parseCards(r + "DCHS".charAt(n))[0]!;
  });
}
const kinds = (text: string) => readings(cards(text)).map((h) => `${h.kind}${h.len > 1 ? h.len : ""}`);
const one = (text: string) => readings(cards(text))[0]!;

describe("hands", () => {
  it("are named right", () => {
    const right: [string, string[]][] = [
      ["3", ["single"]], ["D", ["single"]], ["33", ["pair"]], ["333", ["triple"]], ["3333", ["bomb"]], ["XD", ["rocket"]],
      ["3334", ["tripleOne"]], ["333D", ["tripleOne"]], ["33344", ["triplePair"]], ["22233", ["triplePair"]],
      ["34567", ["straight5"]], ["TJQKA", ["straight5"]], ["3456789TJQKA", ["straight12"]],
      ["334455", ["pairs3"]], ["QQKKAA", ["pairs3"]], ["333444", ["plane2"]], ["KKKAAA", ["plane2"]],
      ["33344456", ["planeOnes2"]], ["33344455", ["planeOnes2"]], ["3334445566", ["planePairs2"]], ["3334442X", ["planeOnes2"]],
      ["444455".replace("55", "56"), ["fourOnes"]], ["44445566", ["fourPairs"]],
    ];
    for (const [text, want] of right) expect(kinds(text), text).toEqual(want);
    expect(kinds("333444555666").sort()).toEqual(["plane4", "planeOnes3", "planeOnes3"]);
  });

  it("aren't anything else", () => {
    for (const no of ["", "34", "3456", "JQKA2", "AAA222", "3344", "KKAA22", "33345", "333XD", "333444XD", "3334", "4444XD", "444455", "33334", "34568", "333444566"])
      if (no !== "3334") expect(kinds(no), no).toEqual([]);
  });

  it("beat only their own kind and length, but for bombs", () => {
    const over = (a: string, b: string) => beats(one(a), one(b));
    for (const [a, b] of [["4", "3"], ["2", "A"], ["X", "2"], ["D", "X"], ["44", "33"], ["45678", "34567"], ["4443", "3335"], ["44433", "33355"], ["444555", "333444"], ["3333", "2"], ["3333", "AAAKKK"], ["4444", "3333"], ["XD", "2222"], ["3333", "444456"]] as const) {
      expect(over(a, b), `${a} over ${b}`).toBe(true);
      expect(over(b, a), `${b} over ${a}`).toBe(false);
    }
    for (const [a, b] of [["456789", "34567"], ["444", "33"], ["44455", "3334"], ["444456", "3333"], ["44", "3"]] as const) expect(over(a, b)).toBe(false);
  });

  it("are all found: the same ranks as trying every set of cards", () => {
    const random = seededRandom(6);
    for (let i = 0; i < 40; i++) {
      // Low cards and jokers only, so chains, planes and bombs come up often.
      const held = shuffle(deckWithJokers().filter((c) => power(c) < 5 || power(c) > 12), random).slice(0, 11);
      const key = (kind: Kind, len: number, p: number, n: number[]) => `${kind}${len}/${p}:${n.join("")}`;
      const tried = new Set(Array.from({ length: 11 }, (_, k) => k + 1).flatMap((k) => choose(held, k)).flatMap((cs) => readings(cs).map((h) => key(h.kind, h.len, h.power, count(cs)))));
      const found = shapes(count(held)).map((s) => key(s.kind, s.len, s.power, s.used));
      expect(new Set(found).size).toBe(found.length);
      expect([...new Set(found)].sort()).toEqual([...tried].sort());
    }
  });

  it("answer a play with exactly what beats it", () => {
    const random = seededRandom(8);
    let answered = 0;
    for (let i = 0; i < 400; i++) {
      const deck = shuffle(deckWithJokers(), random);
      const leads = legalHands(null, deck.slice(0, 17));
      const top = leads[Math.floor(random() * leads.length)]!;
      const mine = deck.slice(17, 37);
      const key = (h: { kind: Kind; cards: Card[] }) => h.kind + [...h.cards].sort(byPower).join();
      const wanted = legalHands(null, mine).filter((h) => beats(h, top));
      const got = legalHands(top, mine);
      expect(got.map(key).sort()).toEqual(wanted.map(key).sort());
      for (const h of got) expect(reading(top, h.cards)).not.toBeNull();
      answered += got.length ? 1 : 0;
    }
    expect(answered).toBeGreaterThan(100);
  });
});

const never = () => 0;
function go(s: State, ...moves: (string | 0 | 1 | 2 | 3)[]): State {
  for (const m of moves) {
    const move: Move = typeof m === "number" ? { t: "bid", n: m } : m === "pass" ? { t: "pass" } : { t: "play", cards: pick(s, m) };
    const r = doudizhu.play(s, s.turn, move, never);
    if (!r.ok) throw new Error(`${m}: ${r.why}`);
    s = r.state;
  }
  return s;
}
// Cards of these ranks out of the hand of whoever's turn it is.
function pick(s: State, text: string): Card[] {
  const own = [...s.hands[s.turn]!];
  return [...text].map((r) => own.splice(own.findIndex((c) => power(c) === power(cards(r)[0]!)), 1)[0]!);
}
function table(hands: string[], more: Partial<State> = {}): State {
  const { state } = doudizhu.start({ spring: true }, seededRandom(1));
  return { ...state, turn: 0, hands: hands.map(cards), kitty: cards("KA2"), bid: 1, landlord: 0, ...more };
}

describe("a hand", () => {
  it("deals 17 each and 3 aside, and gives the 3 to the highest bidder", () => {
    const { state } = doudizhu.start({ spring: true }, seededRandom(3));
    expect(state.hands.map((h) => h.length)).toEqual([17, 17, 17]);
    expect(new Set([...state.hands.flat(), ...state.kitty]).size).toBe(54);
    const first = state.turn;
    const s = go(state, 1, 0, 2);
    expect([s.landlord, s.bid, s.turn]).toEqual([(first + 2) % 3, 2, (first + 2) % 3]);
    expect(s.hands[s.landlord!]).toHaveLength(20);
    expect(s.hands[s.landlord!]).toEqual(expect.arrayContaining(state.kitty));
    expect(go(state, 3).landlord).toBe(first);
  });

  it("refuses a bid that isn't higher, and deals again when nobody bids", () => {
    const { state } = doudizhu.start({ spring: true }, seededRandom(3));
    const s = go(state, 2);
    expect(doudizhu.play(s, s.turn, { t: "bid", n: 2 }, never)).toEqual({ ok: false, why: "bidHigher" });
    expect(doudizhu.play(s, s.turn, { t: "pass" }, never)).toEqual({ ok: false, why: "bidFirst" });
    const r = go(state, 0, 0);
    const again = doudizhu.play(r, r.turn, { t: "bid", n: 0 }, seededRandom(4));
    if (!again.ok) throw new Error(again.why);
    expect(again.events.map((e) => e.t)).toEqual(["bid", "redealt"]);
    expect([again.state.bids, again.state.landlord, again.state.hands[0]!.length]).toEqual([[null, null, null], null, 17]);
  });

  it("gives the lead back after two passes, and lets a seat that passed play again", () => {
    let s = go(table(["3579", "46T", "48J"]), "3", "pass", "4", "5", "6", "8");
    expect(s.top!.seat).toBe(2);
    s = go(s, "pass", "pass");
    expect([s.turn, s.top, s.round]).toEqual([2, null, 8]);
  });

  it("hides the other hands, and the three cards till there's a landlord", () => {
    const { state } = doudizhu.start({ spring: true }, seededRandom(3));
    const v = doudizhu.viewFor(state, 1);
    expect([v.kitty, v.shown, "hands" in v]).toEqual([null, null, false]);
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(state.kitty));
    expect(doudizhu.viewFor(go(state, 3), 1).kitty).toEqual(state.kitty);
  });

  it("pays the bid, doubled for each bomb and the rocket", () => {
    const s = go(table(["3 5555 XD 7", "46", "4T"], { bid: 3 }), "3", "4", "T", "5555", "pass", "pass", "XD", "pass", "pass", "7");
    expect(stake(s)).toBe(12);
    expect(s.result).toMatchObject({ landlordWon: true, spring: false, stake: 12, deltas: [24, -12, -12] });
  });

  it("doubles a spring either way", () => {
    expect(go(table(["34", "56", "78"]), "3", "pass", "pass", "4").result).toMatchObject({ spring: true, stake: 2, deltas: [4, -2, -2] });
    expect(go(table(["39", "4", "78"]), "3", "4").result).toMatchObject({ winner: 1, landlordWon: false, spring: true, deltas: [-4, 2, 2] });
    expect(go(table(["359T", "46", "78"]), "3", "4", "7", "9", "pass", "pass", "5", "6").result).toMatchObject({ spring: false, deltas: [-2, 1, 1] });
    expect(go(table(["34", "56", "78"], { settings: { spring: false } }), "3", "pass", "pass", "4").result!.spring).toBe(false);
  });
});

it("plays thousands of random games to a proper end", () => {
  const random = seededRandom(21);
  for (let g = 0; g < 2000; g++) {
    let { state } = doudizhu.start({ spring: true }, random);
    for (let i = 0; !state.result; i++) {
      if (i > 500) throw new Error("Never ends");
      let move: Move;
      if (state.landlord === null) move = { t: "bid", n: random() < 0.5 && state.bid < 3 ? ((state.bid + 1) as 1 | 2 | 3) : 0 };
      else {
        const legal = legalHands(state.top, state.hands[state.turn]!);
        move = state.top && (!legal.length || random() < 0.3) ? { t: "pass" } : { t: "play", cards: legal[Math.floor(random() * legal.length)]!.cards };
      }
      const r = doudizhu.play(state, state.turn, move, random);
      if (!r.ok) throw new Error(`${r.why} ${JSON.stringify(move)}`);
      state = r.state;
    }
    if (state.result.deltas.reduce((a, b) => a + b, 0) !== 0) throw new Error("Points don't add up to 0");
  }
}, 60_000);
