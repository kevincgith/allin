import { parseCards } from "@allin/shared/cards/card";
import type { ReactNode } from "react";
import { CardFace } from "../cards/PlayingCard";

// A named hand and the cards that make one, for the rules pages.
export const Example = ({ name, cards }: { name: ReactNode; cards: string }) => (
  <div className="example">
    <span>{name}</span>
    <div className="mini">
      {parseCards(cards).map((c, i) => (
        <CardFace key={i} card={c} />
      ))}
    </div>
  </div>
);
