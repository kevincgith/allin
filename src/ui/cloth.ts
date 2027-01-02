import { useLayoutEffect } from "react";
import { save } from "../store";

// Each game's own cloth: its tile in the lobby, its table, and the buttons of
// any panel over it. White reads on all of them.
export const CLOTH: Record<string, string> = {
  bigtwo: "#136b4a",
  doudizhu: "#9f3a1b",
  thirteen: "#1f5aa6",
  samgong: "#7d2a63",
  blackjack: "#3d4f6b",
  holdem: "#47389a",
  niuniu: "#41601f",
  paigow: "#8f2233",
  shengji: "#1c6670",
};

// The room round a table: its cloth, in the dark.
const room = (cloth: string) => `#${[1, 3, 5].map((i, k) => Math.round(parseInt(cloth.slice(i, i + 2), 16) * 0.16 + [20, 17, 20][k]! * 0.84).toString(16).padStart(2, "0")).join("")}`;

// Dresses the whole page, up to the phone's status bar, in a game's cloth;
// or at its table, in the dark of the room.
export function useCloth(game: string, atTable = false): void {
  useLayoutEffect(() => {
    const cloth = CLOTH[game] ?? CLOTH.bigtwo!;
    document.documentElement.style.setProperty("--cloth", cloth);
    const bar = atTable ? room(cloth) : cloth;
    document.documentElement.style.setProperty("--bar", bar);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
    // (For the launch screen, when the app opens at this same place.)
    save("bar", `${location.hash} ${bar}`);
  }, [game, atTable]);
}
