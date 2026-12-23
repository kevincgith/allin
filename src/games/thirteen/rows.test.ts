import { parseCards } from "@allin/shared/cards/card";
import type { Rows } from "@allin/shared/games/thirteen/hands";
import { expect, it } from "vitest";
import { canSend, send } from "./rows";

const rows = (...r: string[]) => r.map((x) => parseCards(x)) as Rows;
const same = (a: Rows, b: Rows) => expect(a.map((r) => [...r].sort((x, y) => x - y))).toEqual(b.map((r) => [...r].sort((x, y) => x - y)));
const START = rows("9S 4D KC", "9D 3H 7H JH 2C", "5H 8H QS TD 6C");

it("sends a pair to the front, and keeps the best card beside it", () => {
  const [nine] = parseCards("9D");
  same(send(START, [START[0][0]!, nine!], 0), rows("9S 9D KC", "4D 3H 7H JH 2C", "5H 8H QS TD 6C"));
});

it("sends five from two rows to a third at once, and loses none", () => {
  const flush = parseCards("3H 7H JH 5H 8H");
  const next = send(START, flush, 2);
  expect([...next[2]].sort()).toEqual([...flush].sort());
  expect(next.map((r) => r.length)).toEqual([3, 5, 5]);
  expect(new Set(next.flat())).toEqual(new Set(START.flat()));
  expect(next[0]).toEqual(START[0]);
});

it("knows what can't go to a row", () => {
  expect(canSend(START, START[1], 0)).toBe(false); // five into three
  expect(canSend(START, START[1].slice(0, 2), 1)).toBe(false); // there already
  expect(canSend(START, [], 1)).toBe(false);
  expect(canSend(START, START[1].slice(0, 3), 0)).toBe(true);
});
