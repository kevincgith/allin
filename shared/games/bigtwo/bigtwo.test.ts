import { describe, expect, it } from "vitest";
import { parseCard, parseCards, suitOf, rankOf, type Card } from "../../cards/card";
import { fullDeck, seededRandom, shuffle } from "../../cards/deck";
import { bigTwo, DEFAULT_SETTINGS, legalHands, THREE_OF_DIAMONDS, type Settings, type State } from "./game";
import { allHands, beats, choose, classify, type HandRules, type Kind } from "./hands";

const S = DEFAULT_SETTINGS;
const never = () => 0; // Big Two's moves need no luck
const hand = (codes: string, rules: HandRules = S) => {
  const h = classify(parseCards(codes), rules);
  if (!h) throw new Error(`${codes}: not a hand`);
  return h;
};
// Each beats the one before it.
const rising = (list: string[], rules: HandRules = S) => {
  for (let i = 1; i < list.length; i++) {
    expect(beats(hand(list[i]!, rules), hand(list[i - 1]!, rules)), `${list[i]} over ${list[i - 1]}`).toBe(true);
    expect(beats(hand(list[i - 1]!, rules), hand(list[i]!, rules)), `${list[i - 1]} over ${list[i]}`).toBe(false);
  }
};

describe("hands", () => {
  it("number as many as are known for a 52-card deck, over all 2,598,960 fives", () => {
    const counts: Partial<Record<Kind, number>> = {};
    const five: Card[] = [0, 0, 0, 0, 0];
    for (let a = 0; a < 48; a++)
      for (let b = a + 1; b < 49; b++)
        for (let c = b + 1; c < 50; c++)
          for (let d = c + 1; d < 51; d++)
            for (let e = d + 1; e < 52; e++) {
              // Skip quickly what can't be a hand: neither one suit, nor five ranks running, nor only two ranks.
              const ranks = new Set([a >> 2, b >> 2, c >> 2, d >> 2, e >> 2]).size;
              const flush = (a & 3) === (b & 3) && (b & 3) === (c & 3) && (c & 3) === (d & 3) && (d & 3) === (e & 3);
              if (ranks === 3 || ranks === 4) continue;
              if (ranks === 5 && !flush && (e >> 2) - (a >> 2) !== 4 && !(a >> 2 === 0 && b >> 2 === 9)) continue;
              five[0] = a; five[1] = b; five[2] = c; five[3] = d; five[4] = e;
              const h = classify(five, S);
              if (h) counts[h.kind] = (counts[h.kind] ?? 0) + 1;
            }
    expect(counts).toEqual({ straight: 10_200, flush: 5_108, fullHouse: 3_744, fourOfAKind: 624, straightFlush: 40 });
  }, 60_000);

  it("rank singles, pairs and triples: 2 high, 3 low, then spades, hearts, clubs, diamonds", () => {
    rising(["3D", "3C", "3H", "3S", "4D", "TS", "JD", "KS", "AD", "AS", "2D", "2S"]);
    rising(["3D 3C", "3D 3S", "4D 4C", "AH AS", "2D 2C", "2D 2S"]);
    expect(beats(hand("7D 7S"), hand("7C 7H"))).toBe(true);
    rising(["3D 3C 3H", "4D 4C 4H", "KD KC KH", "AD AC AH", "2D 2C 2H"]);
  });

  it("rank the fives", () => {
    rising(["TS JS QH KS AS", "3D 4D 5D 6D 8D", "3D 3C 3H 4D 4C", "3D 3C 3H 3S 4D", "3D 4D 5D 6D 7D"]);
    rising(["3S 3C 3H 2D 2C", "4S 4C 4H 3D 3C"]);
    rising(["3S 3C 3H 3D 2D", "4S 4C 4H 4D 3D"]);
  });

  it("rank straights the way the table says, equal ones by their highest card's suit", () => {
    const [low, high, two, ace] = ["3D 4C 5D 6D 7D", "TD JC QD KD AD", "2D 3C 4D 5D 6D", "AD 2C 3D 4D 5D"] as [string, string, string, string];
    rising([low, "4D 5C 6D 7D 8D", high, two, ace]);
    rising([ace, two, low, "9D TC JD QD KD", high], { ...S, straights: "ace" });
    rising(["3S 4S 5S 6S 7D", "3D 4D 5D 6D 7S"]);
    rising(["AS 2D 3S 4S 5S", "AD 2S 3D 4D 5D"]);
    for (const no of ["JD QC KD AD 2D", "QD KC AD 2D 3D", "KD AC 2D 3D 4D"]) expect(classify(parseCards(no), S)).toBeNull();
  });

  it("rank flushes by suit, or by card", () => {
    const [bigDiamonds, smallSpades] = ["7D 9D KD AD 2D", "3S 4S 5S 6S 8S"] as [string, string];
    rising([bigDiamonds, smallSpades]);
    rising([smallSpades, bigDiamonds], { ...S, flushes: "rank" });
    rising(["3S 4S 5S 9S KS", "3S 4S 6S 9S KS"]);
    rising(["3D 4D 6D 9D KD", "3S 4S 6S 9S KS"], { ...S, flushes: "rank" });
  });

  it("are nothing else", () => {
    for (const no of ["", "3D 4D", "3D 3C 4D", "3D 3C 3H 3S", "3D 3C 4D 4C 5D", "3D 4D 5D 6D", "3D 3D"]) expect(classify(parseCards(no), S)).toBeNull();
  });

  it("are all found in a hand of 13: the same as trying every set of cards", () => {
    const random = seededRandom(3);
    for (let i = 0; i < 60; i++) {
      // Some from half a deck, where flushes and fours are common.
      const cards = shuffle(i % 2 ? fullDeck() : fullDeck().filter((c) => rankOf(c) < 8 || suitOf(c) === 3), random).slice(0, 13);
      const tried = [1, 2, 3, 5].flatMap((n) => choose(cards, n)).flatMap((cs) => classify(cs, S) ?? []);
      const key = (hs: typeof tried) => hs.map((h) => h.cards.join()).sort();
      expect(key(allHands(cards, S))).toEqual(key(tried));
    }
  });
});

// A table set up by hand: seat 0 to act unless said otherwise.
function table(hands: string[], more: Partial<State> = {}): State {
  const { state } = bigTwo.start({ ...S, ...more.settings }, seededRandom(1));
  return { ...state, turn: 0, mustPlay: null, ...more, hands: hands.map(parseCards), settings: { ...S, ...more.settings } };
}
function play(s: State, ...moves: string[]): State {
  for (const m of moves) {
    const r = bigTwo.play(s, s.turn, m === "pass" ? { t: "pass" } : { t: "play", cards: parseCards(m) }, never);
    if (!r.ok) throw new Error(`${m}: ${r.why}`);
    s = r.state;
  }
  return s;
}
const refused = (s: State, m: string) => {
  const r = bigTwo.play(s, s.turn, m === "pass" ? { t: "pass" } : { t: "play", cards: parseCards(m) }, never);
  return r.ok ? null : r.why;
};

describe("play", () => {
  it("starts with the 3 of diamonds, in the first hand played", () => {
    const { state } = bigTwo.start(S, seededRandom(5));
    const own = state.hands[state.turn]!;
    expect(own).toContain(THREE_OF_DIAMONDS);
    expect(bigTwo.play(state, state.turn, { t: "pass" }, never)).toEqual({ ok: false, why: "mustLead" });
    expect(bigTwo.play(state, state.turn, { t: "play", cards: [own.at(-1)!] }, never)).toEqual({ ok: false, why: "mustPlay" });
    expect(legalHands(state, own).every((h) => h.cards.includes(parseCard("3D")))).toBe(true);
    expect(bigTwo.play(state, state.turn, { t: "play", cards: [THREE_OF_DIAMONDS] }, never).ok).toBe(true);
  });

  it("refuses what isn't allowed", () => {
    const s = table(["4D 4C 9S KD", "5D 6C 6D 7D", "8D 8C TD JD", "QD QC AD 2D"]);
    expect(refused(s, "5D")).toBe("notYours");
    expect(refused(s, "4D 9S")).toBe("notAHand");
    expect(bigTwo.play(s, 1, { t: "play", cards: parseCards("5D") }, never)).toEqual({ ok: false, why: "notYourTurn" });
    const led = play(s, "9S");
    expect(refused(led, "5D")).toBe("low");
    expect(refused(led, "6C 6D")).toBe("size");
  });

  it("gives the lead to the last to play once the others pass", () => {
    const s = play(table(["4D 9S KD", "5D 6C 6D", "8D 8C TD", "QD QC AD"]), "4D", "5D", "pass", "QD", "pass", "pass", "pass");
    expect([s.turn, s.top, s.round]).toEqual([3, null, 7]);
  });

  it("lets a seat that passed play again, or not, by the table's rule", () => {
    const hands = ["4D 9S KD", "5D 6C KC", "8D 8C TD", "QD QC AD"];
    const again = play(table(hands), "4D", "pass", "8D", "QD", "pass");
    expect(again.turn).toBe(1);
    const out = play(table(hands, { settings: { ...S, passing: "out" } }), "4D", "pass", "8D", "QD", "pass");
    expect(out.turn).toBe(2);
    const led = play(out, "pass");
    expect([led.turn, led.top, led.passed]).toEqual([3, null, [false, false, false, false]]);
  });

  it("scores the cards left, more for more of them", () => {
    const many = (n: number, from: number) => fullDeck().slice(from, from + n);
    const base = table(["2S", "3D", "3D", "3D"]);
    const s = play({ ...base, hands: [parseCards("2S"), many(7, 4), many(9, 12), many(13, 24)] }, "2S");
    expect(s.result).toEqual({ winner: 0, left: [0, 7, 9, 13], deltas: [77, -7, -18, -52], paidFor: null });
    expect(s.scores).toEqual([77, -7, -18, -52]);
    expect(bigTwo.toAct(s)).toBeNull();
    const flat = play({ ...base, settings: { ...S, multiply: false }, hands: [parseCards("2S"), many(7, 4), many(9, 12), many(13, 24)] }, "2S");
    expect(flat.result!.deltas).toEqual([29, -7, -9, -13]);
  });

  it("makes a seat that let the last card through pay for everyone (頂大)", () => {
    const hands = ["4D 9S KD", "TD", "8D 8C", "QD QC"];
    const paid = (s: State) => [s.result!.paidFor, s.result!.deltas];
    expect(paid(play(table(hands), "9S", "TD"))).toEqual([0, [-6, 6, 0, 0]]);
    expect(play(table(hands), "KD").owes).toBeNull();
    // Passing what it could beat, the trick's top player next in line.
    const passing = play(table(["4D 9S KD", "9D TD", "8D 8C", "QD QC"], { turn: 1 }), "9D", "pass", "pass", "pass");
    expect(passing.owes).toBe(0);
    expect(paid(play(passing, "TD"))).toEqual([0, [-7, 7, 0, 0]]);
    // Not when it had nothing higher, isn't the seat before, led a pair - or the table doesn't play it.
    expect(play(table(["4D 9S KD", "AD TD", "8D 8C", "QD QC"], { turn: 1 }), "AD", "pass", "pass", "pass").owes).toBeNull();
    expect(play(table(["4D 9S KD", "TD 2D", "8D", "QD QC"]), "9S").owes).toBeNull();
    expect(play(table(["4D 4C KD", "TD", "8D 8C", "QD QC"]), "4D 4C").owes).toBeNull();
    expect(paid(play(table(hands, { settings: { ...S, topCard: false } }), "9S", "TD"))).toEqual([null, [-2, 6, -2, -2]]);
  });

  it("deals the next hand to the winner, or to the 3 of diamonds", () => {
    const over = play(table(["2S", "3D", "4D", "5D"]), "2S");
    const next = bigTwo.next(over, seededRandom(2)).state;
    expect([next.turn, next.mustPlay, next.hand, next.scores]).toEqual([0, null, 2, [3, -1, -1, -1]]);
    const three = bigTwo.next({ ...over, settings: { ...S, lead: "threeOfDiamonds" } }, seededRandom(2)).state;
    expect(three.hands[three.turn]).toContain(THREE_OF_DIAMONDS);
    expect(three.mustPlay).toBe(THREE_OF_DIAMONDS);
  });

  it("shows a seat its own cards only, till the hand is over", () => {
    const { state } = bigTwo.start(S, seededRandom(9));
    const v = bigTwo.viewFor(state, 2);
    expect(v.cards).toEqual(state.hands[2]);
    const text = JSON.stringify(v);
    expect(text).not.toContain(JSON.stringify(state.hands[1]));
    expect([v.shown, "hands" in v, bigTwo.viewFor(state, null).cards]).toEqual([null, false, []]);
  });
});

it("plays thousands of random games to a proper end, under every mix of house rules", () => {
  const random = seededRandom(11);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(random() * xs.length)]!;
  for (let g = 0; g < 3000; g++) {
    const settings: Settings = {
      straights: pick(["two", "ace"]), flushes: pick(["suit", "rank"]), lead: pick(["winner", "threeOfDiamonds"]),
      passing: pick(["again", "out"]), multiply: pick([true, false]), topCard: pick([true, false]),
    };
    let { state } = bigTwo.start(settings, random);
    for (let turns = 0; !state.result; turns++) {
      if (turns > 400) throw new Error(`Game ${g} never ends`);
      const legal = legalHands(state, state.hands[state.turn]!);
      const pass = state.top && (legal.length === 0 || random() < 0.3);
      const r = bigTwo.play(state, state.turn, pass ? { t: "pass" } : { t: "play", cards: pick(legal).cards }, never);
      if (!r.ok) throw new Error(r.why);
      state = r.state;
      const played = state.turns.flatMap((t) => t.cards ?? []);
      if (new Set([...played, ...state.hands.flat()]).size !== 52 || played.length + state.hands.flat().length !== 52) throw new Error("Cards lost");
    }
    if (state.result.deltas.reduce((a, b) => a + b, 0) !== 0) throw new Error("Points don't add up to 0");
    if (state.hands.filter((h) => h.length === 0).length !== 1) throw new Error("Not one winner");
  }
}, 60_000);
