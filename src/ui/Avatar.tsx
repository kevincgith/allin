import { parseCard } from "@allin/shared/cards/card";
import { CourtFigure } from "../cards/PlayingCard";

// Players' faces, from the court cards: the card, and where its head is.
const FACES = {
  king: ["KS", "62 2 64 64"],
  queen: ["QH", "46 6 64 64"],
  jack: ["JC", "50 4 64 64"],
  lady: ["QD", "50 6 64 64"],
} as const;
export type Face = keyof typeof FACES;

export const Avatar = ({ face }: { face: Face }) => (
  <span className={`avatar ${face}`}>
    <CourtFigure card={parseCard(FACES[face][0])} crop={FACES[face][1]} width="100%" height="100%" />
  </span>
);
