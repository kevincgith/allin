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
}

export const lookOf = (own: Own) => ({
  ...own,
  saved: savedGame<State>(own.kind.id, 1),
  prefs: kept(`${own.kind.id}.prefs`, () => ({ level: "normal" as Level, rules: { bidding: true, base: 20 } })),
});
export type Look = ReturnType<typeof lookOf>;
