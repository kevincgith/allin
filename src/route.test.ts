import { expect, it } from "vitest";
import { GAMES } from "./games/registry";
import { parseRoute } from "./route";

it("reads an address into its parts", () => {
  expect(["", "#", "#/"].map(parseRoute)).toEqual([[], [], []]);
  expect(parseRoute("#/bigtwo/ABCD")).toEqual(["bigtwo", "ABCD"]);
});

it("gives every game an address of its own, none taken by the app", () => {
  const ids = [...GAMES.map((g) => g.id), "online", "t"];
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
});
