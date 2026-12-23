import type { CSSProperties, ReactNode, RefObject } from "react";
import { useWords } from "../i18n";
import { OnlineBar, Said, SayButton, TurnClock } from "../online/OnTable";
import { useOnline } from "../online/context";
import { pace } from "../settings";
import { Avatar, type Face } from "../ui/Avatar";
import { useSeats } from "../ui/seats";
import { TipLine } from "../ui/TipLine";
import { type Tip, useTip } from "../ui/tips";
import { Icon } from "../ui/ui";
import { CardLayer } from "./CardLayer";
import type { PlacedCard } from "./place";

export interface SeatInfo {
  x: number;
  y: number;
  face: Face;
  name: string;
  points?: ReactNode; // beside the name
  count?: number; // cards held
  few?: boolean; // nearly out
  acting?: boolean;
  tag?: ReactNode; // a role: 地主, the dealer
  call?: ReactNode; // what they just said
  dim?: boolean; // out of this hand
}

// The frame every game's table shares: felt, way out, menu, players, cards
// and, by your thumb, what to do next.
export function GameTable(p: {
  stage: RefObject<HTMLDivElement | null>;
  dealKey: string | number; // a new one for each deal: cards arrive afresh
  cards: PlacedCard[];
  size: number;
  picked?: readonly number[];
  onPick?: (card: number, on: boolean) => void;
  onSwept?: () => void; // a slide across several cards has ended
  onSwap?: (card: number, onto: number) => void; // dragged onto another
  flash?: { key: string; text: string; big: boolean } | null; // a play worth a cheer
  seats: SeatInfo[];
  controls: number;
  status?: ReactNode;
  tone?: "mine" | "warn";
  tips?: readonly Tip[]; // the first that fits and hasn't been seen shows as the status
  above?: ReactNode; // over the status line
  you?: ReactNode; // your own name plate
  buttons?: ReactNode;
  buttonsClass?: string;
  onMenu: () => void;
  children?: ReactNode; // anything of the game's own on the felt
}) {
  const t = useWords();
  const online = useOnline();
  const said = online?.said;
  const tip = useTip(p.tips);
  const { others } = useSeats(p.seats.length + 1);
  return (
    <div className="stage" ref={p.stage} style={{ "--pace": pace() } as CSSProperties}>
      <a className="round corner-left" href={online ? "#/online" : "#/"} aria-label={t("lobby")}>
        <Icon name="back" />
      </a>
      <button className="round corner-right" onClick={p.onMenu} aria-label={t("menu")}>
        <Icon name="menu" />
      </button>
      {online && <SayButton />}
      {online && <OnlineBar />}
      {p.size > 0 && (
        <>
          <CardLayer key={p.dealKey} cards={p.cards} size={p.size} ms={420 * Math.min(1.2, pace())} picked={p.picked ?? []} onPick={p.onPick ?? (() => {})} onSwept={p.onSwept} onSwap={p.onSwap} />
          {p.children}
          {p.flash && (
            <div key={p.flash.key} className={`flash${p.flash.big ? " big" : ""}`}>
              <span>{p.flash.text}</span>
            </div>
          )}
          {p.seats.map((s, i) => (
            <div key={i} className={`seat${s.acting ? " acting" : ""}${s.dim ? " dim" : ""}`} style={{ left: s.x, top: s.y }}>
              <Avatar face={s.face} />
              {s.count !== undefined && <b className={`count${s.few ? " few" : ""}`}>{s.count}</b>}
              {s.tag && <span className="tag">{s.tag}</span>}
              <span className="plate">
                {s.name} {s.points !== undefined && <em>{s.points}</em>}
              </span>
              {said && said.seat === others[i] ? <Said key={said.k} what={said.what} /> : s.call && <span className="call">{s.call}</span>}
              {online && !online.table.seats[others[i]!]?.here && <span className="away">{t("away")}</span>}
            </div>
          ))}
          <div className="controls" style={{ top: p.controls }}>
            {p.above}
            {online && <TurnClock />}
            <div className={`status ${p.tone ?? ""}`}>
              {p.you}
              {tip ? <TipLine key={tip} word={tip} /> : <span>{p.status}</span>}
            </div>
            <div className={`buttons ${p.buttonsClass ?? ""}`} inert={online?.lost}>{p.buttons}</div>
          </div>
        </>
      )}
    </div>
  );
}
