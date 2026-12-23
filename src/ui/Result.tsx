import type { ReactNode } from "react";
import type { Card } from "@allin/shared/cards/card";
import { CardFace } from "../cards/PlayingCard";
import { useWords } from "../i18n";
import { Avatar } from "./Avatar";
import { PLAYERS, signed } from "./players";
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
export function Result({ title, about, rows, onNext }: { title: string; about?: ReactNode; rows: ResultRow[]; onNext: () => void }) {
  const t = useWords();
  return (
    <div className="result">
      <Sheet
        title={title}
        foot={
          <button className="gold" onClick={onNext}>
            {t("nextHand")}
          </button>
        }
      >
        {about && <p className="result-about">{about}</p>}
        {[...rows].sort((a, b) => b.points - a.points).map((r) => (
          <div key={r.seat} className={`score-row${r.won ? " won" : ""}`}>
            <Avatar face={PLAYERS[r.seat]!.face} />
            <div className="who">
              <b>{t(PLAYERS[r.seat]!.name)}</b>
              <small>{r.note}</small>
            </div>
            <div className={`mini${r.cards.length > 7 ? " many" : ""}`}>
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
