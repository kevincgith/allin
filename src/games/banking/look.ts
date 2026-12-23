import type { Card } from "@allin/shared/cards/card";
import type { Event, Kind, Move, Settings, State, View } from "@allin/shared/games/banking/game";
import type { Rules } from "@allin/shared/games/rules";
import type { ReactNode } from "react";
import type { Say } from "../../i18n";
import { kept, savedGame } from "../../settings";
import type { Level } from "../../ui/GameMenu";

// What each game of this kind adds to the table they share.
interface Own {
  kind: Kind;
  rules: Rules<Settings, State, Move, Event, View>;
  name: (cards: readonly Card[], t: Say) => string;
  show: (cards: readonly Card[]) => { cards: Card[]; gap: boolean }; // as it reads best
  how: (t: Say) => ReactNode;
  pays: (t: Say) => [string, string, string]; // printed on the table
}

export const lookOf = (own: Own) => ({
  ...own,
  saved: savedGame<State>(own.kind.id, 2),
  // (A new name: bidding used to be how it started, and was kept for good.)
  prefs: kept(`${own.kind.id}.prefs2`, () => ({ level: "normal" as Level, rules: { bidding: false, base: 20 } })),
});
export type Look = ReturnType<typeof lookOf>;
