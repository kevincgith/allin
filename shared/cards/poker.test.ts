import { expect, it } from "vitest";
import { parseCards } from "./card";
import { fullDeck, seededRandom, shuffle } from "./deck";
import { bestOf, KINDS, pokerKind, pokerValue } from "./poker";

const v = (s: string) => pokerValue(parseCards(s));

it("counts every five-card hand as the books do", () => {
  const d = fullDeck();
  const n = Array(9).fill(0);
  for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let e = c + 1; e < 51; e++) for (let f = e + 1; f < 52; f++) n[KINDS.indexOf(pokerKind(pokerValue([d[a]!, d[b]!, d[c]!, d[e]!, d[f]!])))]++;
  expect(n).toEqual([1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
}, 60_000);

it("orders hands, ties and three-card hands", () => {
  const up = ["2D 3C 4H 5S 7D", "KD QC JH TS 8D", "2D 2C 3H 4S 5D", "2D 2C 3H 3S 4D", "AD AC 3H 3S 4D", "2D 2C 2H 4S 5D", "AD 2C 3H 4S 5D", "2D 3C 4H 5S 6D", "TD JC QH KS AD", "2D 3D 4D 5D 7D", "2D 2C 2H 3S 3D", "2D 2C 2H 2S 3D", "AD 2D 3D 4D 5D", "TD JD QD KD AD"];
  up.slice(1).forEach((h, i) => expect(v(h), h).toBeGreaterThan(v(up[i]!)));
  expect(v("AD KC 5H 5S 2D")).toBe(v("AS KH 5D 5C 2C"));
  expect(["3D 4D 5D", "3D 3C AH", "3D 3C 3H"].map((h) => pokerKind(v(h)))).toEqual(["highCard", "onePair", "threeKind"]);
  expect(v("5D 5C KH QS 2D")).toBeGreaterThan(v("5H 5S KD"));
});

it("finds the best five of any seven, as trying them all would", () => {
  const random = seededRandom(3);
  const slow = (c: number[]) => {
    let best = 0;
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 7; j++) best = Math.max(best, pokerValue(c.filter((_, k) => k !== i && k !== j)));
    return best;
  };
  for (let i = 0; i < 40_000; i++) {
    // (Often from few ranks or suits, for the rarer hands.)
    const deck = i % 3 === 0 ? fullDeck() : i % 3 === 1 ? fullDeck().filter((c) => c < 24) : fullDeck().filter((c) => c % 4 < 2);
    const c = shuffle(deck, random).slice(0, 7);
    if (bestOf(c) !== slow(c)) expect(bestOf(c), c.join()).toBe(slow(c));
    const five = c.slice(0, 5);
    if (bestOf(five) !== pokerValue(five)) expect(bestOf(five), five.join()).toBe(pokerValue(five));
  }
}, 60_000);
