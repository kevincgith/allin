import { expect, it } from "vitest";
import { duel } from "../arena";
import { BOTS } from "./bots";
import { holdem } from "./game";

it("normal beats easy with the same cards", () => {
  const t = duel(holdem, { blind: 100, chips: 10_000 }, BOTS.normal, BOTS.easy, 7000, 1);
  expect(t.mean).toBeGreaterThan(2 * t.error);
}, 60_000);
