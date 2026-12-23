import { expect, it } from "vitest";
import { duel } from "../arena";
import { BOTS } from "./bots";
import { DEFAULT_SETTINGS, thirteen } from "./game";

for (const [level, below, hands] of [["normal", "easy", 300], ["strong", "normal", 700]] as const)
  it(`${level} beats ${below} with the same cards`, () => {
    const t = duel(thirteen, DEFAULT_SETTINGS, BOTS[level], BOTS[below], hands, 1);
    expect(t.mean).toBeGreaterThan(2 * t.error);
  }, 60_000);
