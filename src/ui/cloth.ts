import { useLayoutEffect } from "react";

// Each game's own cloth: its tile in the lobby, its table, and the buttons of
// any panel over it. White reads on all of them.
export const CLOTH: Record<string, string> = {
  bigtwo: "#136b4a",
  doudizhu: "#b0401a",
  thirteen: "#1f5aa6",
  samgong: "#7d2a63",
  blackjack: "#46536a",
  holdem: "#47389a",
  niuniu: "#875a10",
};

// Dresses the whole page, up to the phone's status bar, in a game's cloth.
export function useCloth(game: string): void {
  useLayoutEffect(() => {
    const cloth = CLOTH[game] ?? CLOTH.bigtwo!;
    document.documentElement.style.setProperty("--cloth", cloth);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cloth);
  }, [game]);
}
