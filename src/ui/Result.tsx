import type { ReactNode } from "react";
import type { Card } from "@allin/shared/cards/card";
import { CardFace } from "../cards/PlayingCard";
import { useWords } from "../i18n";
import { Avatar } from "./Avatar";
import { NextHand } from "../table/NextHand";
import type { Session } from "../session/session";
import { moodOf, signed } from "./players";
import { useSeats } from "./seats";
import { Sheet } from "./ui";

export interface ResultRow {
  seat: number;
  note: ReactNode;
  cards: readonly Card[];
  points: number;
  total: number;
  won: boolean;
}

// How a hand came out, best first, and on to the next.
export function Result({ title, about, rows, session }: { title: string; about?: ReactNode; rows: ResultRow[]; session: Pick<Session<unknown, never, unknown>, "nextHand"> }) {
  const t = useWords();
  const { name, face } = useSeats(rows.length);
  const long = rows.some((r) => r.cards.length > 7);
  return (
    <div className="result">
      <Sheet
        title={title}
        foot={
          <NextHand session={session} />
        }
      >
        {about && <p className="result-about">{about}</p>}
        {[...rows].sort((a, b) => b.points - a.points).map((r) => (
          <div key={r.seat} className={`score-row${r.won ? " won" : ""}`}>
            <Avatar face={face(r.seat)} mood={moodOf(r.points)} />
            <div className="who">
              <b>{name(r.seat)}</b>
              <small>{r.note}</small>
            </div>
            <div className={`mini${long ? " many" : ""}`}>
              {r.cards.map((c) => (
                <CardFace key={c} card={c} />
              ))}
            </div>
            <div className="points">
              <b className={r.points > 0 ? "up" : ""}>{signed(r.points)}</b>
              <small>
                {t("total")} {signed(r.total)}
              </small>
            </div>
          </div>
        ))}
      </Sheet>
    </div>
  );
}
