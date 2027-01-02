import { type CSSProperties, type ReactNode, type RefObject, useState } from "react";
import { useWords } from "../i18n";
import { OnlineBar, Said, SayButton, TurnClock } from "../online/OnTable";
import { useOnline } from "../online/context";
import { pace } from "../settings";
import { Avatar, type Face } from "../ui/Avatar";
import { Stack } from "../ui/Chips";
import { moodOf } from "../ui/players";
import { useSeats } from "../ui/seats";
import { TipLine } from "../ui/TipLine";
import { type Tip, useTip } from "../ui/tips";
import { Icon } from "../ui/ui";
import { type TurnTime, useTurnTime } from "./clock";
import { Compass, type CompassSpot, TurnRing } from "./Compass";
import { Felt } from "./Felt";
import { seatSize, type TableShape } from "./shape";
import type { CardSet } from "../cards/sets";
import { type Arrange, CardLayer } from "./CardLayer";
import { Moment, type MomentInfo } from "./Moment";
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
  stack?: number; // what they have, in chips beside them
}

// The frame every game's table shares: felt, way out, menu, players, cards
// and, by your thumb, what to do next.
export function GameTable(p: {
  stage: RefObject<HTMLDivElement | null>;
  W: number;
  H: number;
  dealKey: string | number; // a new one for each deal: cards arrive afresh
  cards: PlacedCard[];
  size: number;
  set?: CardSet; // what they are, if not playing cards
  picked?: readonly number[];
  onPick?: (card: number, on: boolean) => void;
  onSwept?: () => void; // a slide across several cards has ended
  arrange?: Arrange; // cards are dragged about
  flash?: MomentInfo | null | false; // something worth a cheer
  seats: SeatInfo[];
  controls: number;
  shape: TableShape;
  printed?: ReactNode; // on the cloth, under the cards
  turn?: number | null; // the one seat to act
  turnKey?: string; // a new one for each turn
  compass?: (CompassSpot & { sides: readonly number[]; idle: ReactNode }) | null;
  won?: readonly number[] | false | null | undefined; // what each seat won or lost, once it shows: their faces say so
  status?: ReactNode;
  tone?: "mine" | "warn";
  tips?: readonly Tip[]; // the first that fits and hasn't been seen shows as the status
  above?: ReactNode; // over the status line
  you?: ReactNode; // your own name plate
  buttons?: ReactNode; // what you can decide now, nothing else
  away?: boolean; // nothing to decide: the buttons are put away
  tool?: ReactNode; // a small help, apart from the decisions
  buttonsClass?: string;
  onMenu: () => void;
  children?: ReactNode; // anything of the game's own on the felt
}) {
  const t = useWords();
  const { W, H } = p;
  const online = useOnline();
  const said = online?.said;
  const tip = useTip(p.tips);
  const { me, others, face } = useSeats(p.seats.length + 1);
  // (It has its say even if the game has moved on, but not over the next deal.
  // What was already there when the table was opened isn't news.)
  const [moment, setMoment] = useState<{ key?: string; deal: string | number; show: MomentInfo | null }>({ key: p.flash ? p.flash.key : undefined, deal: p.dealKey, show: null });
  if (p.flash && p.flash.key !== moment.key) setMoment({ key: p.flash.key, deal: p.dealKey, show: p.flash });
  else if (moment.deal !== p.dealKey) setMoment({ ...moment, deal: p.dealKey, show: null });
  const turn = p.turn ?? null;
  const shock = moment.show && moment.show.by !== undefined && (moment.show.kind === "bomb" || moment.show.kind === "allin") ? moment.show.by : null;
  const mood = (s: number) => moodOf((p.won || [])[s]) ?? (shock !== null && shock !== s ? "shocked" : undefined);
  const time = useTurnTime(turn, me, p.turnKey ?? "");
  const ring = (s: number, time: TurnTime | null) => time?.seats.includes(s) && <TurnRing key={time.key} time={time} />;
  return (
    <div className="stage" ref={p.stage} style={{ "--pace": pace(), "--seat": `${H >= 1 ? seatSize(H) : 54}px` } as CSSProperties}>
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
          <Felt shape={p.shape} />
          {p.printed}
          {p.compass && <Compass {...p.compass} turn={turn} time={time}>{p.compass.idle}</Compass>}
          <CardLayer key={p.dealKey} cards={p.cards} size={p.size} ms={420 * Math.min(1.2, pace())} picked={p.picked ?? []} onPick={p.onPick ?? (() => {})} onSwept={p.onSwept} arrange={p.arrange} set={p.set} />
          {p.children}
          {moment.show && <Moment {...moment.show} key={moment.show.key} onDone={() => setMoment((m) => ({ ...m, show: null }))} />}
          {p.seats.map((s, i) => (
            <div key={i} className={`seat${p.won && p.won[others[i]!]! > 0 ? " winner" : ""}${s.acting ? " acting" : ""}${s.dim ? " dim" : ""}`} style={{ left: s.x, top: s.y }}>
              {s.stack !== undefined && s.stack > 0 && <span className={`bankroll${s.x > W * 0.6 ? " left" : ""}`}><Stack n={s.stack} w={W < 360 ? 14 : 18} most={W < 360 ? 1 : 2} /></span>}
              <Avatar face={s.face} mood={s.dim ? undefined : mood(others[i]!)} />
              {ring(others[i]!, time)}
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
              <span className={`mine-face${turn === me ? " acting" : ""}`}><Avatar face={face(me)} mood={mood(me)} />{ring(me, time)}</span>
              {p.you}
              {tip ? <TipLine key={tip} word={tip} /> : <span className="says">{p.status}</span>}
              {p.tool}
            </div>
            <div className={`buttons ${p.buttonsClass ?? ""}${p.away ? " away-now" : ""}`} inert={p.away || online?.lost}>{p.buttons}</div>
          </div>
        </>
      )}
      <div className="upright"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="10" width="24" height="44" rx="5" /><path d="M17 48h6M42 14a24 24 0 0 1 8 32m0-11v11h-11" /></svg><p><strong>{t("turnUpright")}</strong>{t("noRoom")}</p></div>
    </div>
  );
}
