import { expect, it } from "vitest";
import { newYear } from "./season";

it("keeps New Year from two weeks before to the fifteenth day", () => {
  const at = (y: number, m: number, d: number) => newYear(new Date(y, m - 1, d, 12));
  expect([at(2027, 1, 22), at(2027, 1, 23), at(2027, 2, 5), at(2027, 2, 6), at(2027, 2, 20), at(2027, 2, 21)]).toEqual([null, "soon", "soon", "now", "now", null]);
  expect([at(2030, 2, 2), at(2030, 2, 3)]).toEqual(["soon", "now"]);
  expect(newYear(new Date(2027, 1, 6, 0, 1))).toBe("now");
  expect(at(2040, 2, 12)).toBe(null);
});
