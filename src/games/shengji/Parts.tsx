import { type Card, parseCards } from "@allin/shared/cards/card";
import type { Result, View } from "@allin/shared/games/shengji/game";
import { print, sorted } from "@allin/shared/games/shengji/hands";
import { CardFace } from "../../cards/PlayingCard";
import { useWords } from "../../i18n";
import type { Session } from "../../session/session";
import { NextHand } from "../../table/NextHand";
import { Avatar } from "../../ui/Avatar";
import { Count } from "../../ui/Count";
import { Example } from "../../ui/Example";
import { moodOf } from "../../ui/players";
import { useSeats } from "../../ui/seats";
import { Suit } from "../../ui/Suit";
import { Sheet } from "../../ui/ui";
import { LEVELS, SHAPE, suitOfCard } from "./words";

// In the middle of the table: what's trumps, and how far the side without
// the deal has come toward the 80 it needs.
export function Board({ v, x, y, ours, low }: { v: View; x: number; y: number; ours: boolean; low: boolean }) {
  const t = useWords();
  const known = v.phase !== "deal" || v.call;
  const suit = v.phase === "deal" ? (v.call && suitOfCard(v.call.cards[0]!)) : v.suit;
  return (
    <div className={`sj-board${ours ? " ours" : ""}${low ? " low" : ""}`} style={{ left: x, top: y }}>
      <b key={`${v.deal}${suit}${!!known}`}>
        {known ? LEVELS[v.level] : <small>{t("sjLevel", LEVELS[v.level]!)}</small>}
        {suit !== null ? <i className={suit % 2 ? "" : "red"}><Suit suit={SHAPE[suit]} /></i> : known && <small>{t("sjNo")}</small>}
      </b>
      {(v.phase === "play" || v.phase === "over") && (
        <span>
          <em><Count n={v.result?.points ?? v.points} /></em> / 80
          <u style={{ scale: `${Math.min(1, (v.result?.points ?? v.points) / 80)} 1` }} />
        </span>
      )}
    </div>
  );
}

// How the hand came out for each side, and on to the next.
export function Outcome({ v, r, session }: { v: View; r: Result; session: Pick<Session<unknown, never, unknown>, "nextHand"> }) {
  const t = useWords();
  const { me, name, face } = useSeats(4);
  const ours = (me % 2) as 0 | 1;
  const deals = (v.dealer! + (r.held ? 2 : 1)) % 4;
  const gained = deals % 2;
  const title = r.champion !== null ? (r.champion === ours ? "sjWeWon" : "sjTheyWon") : gained === ours ? (r.held ? "sjWeHeld" : "sjWeTook") : r.held ? "sjTheyHeld" : "sjTheyTook";
  const mates = (side: number) => (side === ours ? [me, (me + 2) % 4] : [(me + 1) % 4, (me + 3) % 4]);
  return (
    <div className="result">
      <Sheet title={t(title)} foot={<NextHand session={session} />}>
        <p className="result-about">{t("sjTaken", r.points, 80)}</p>
        <div className="sj-sides">
        {[ours, 1 - ours].map((side) => {
          const [a, b] = mates(side) as [number, number];
          const up = side === gained ? r.up : 0;
          return (
            <div key={side} className={`sj-side${side === gained ? " won" : ""}`}>
              <span className="faces">{[a, b].map((s) => <Avatar key={s} face={face(s)} mood={moodOf(r.deltas[s])} />)}</span>
              <span>
                <b>{side === ours ? t("sjTeamUs", name(b)) : t("sjTeamThem", name(a), name(b))}</b>
                <small>{[up ? t("sjUp", up) : t("sjSame"), ...(side === gained && r.champion === null ? [`${t("sjDealsNext")}: ${name(deals)}`] : [])].join(" \u00b7 ")}</small>
              </span>
              <strong>{r.champion === side ? "A" : LEVELS[r.levels[side as 0]]}</strong>
            </div>
          );
        })}
        </div>
        <div className="sj-kitty">
          <p>{r.times ? t("sjKittyTimes", r.kitty, r.times) : t("sjKittyKept", r.kitty)}</p>
          <div className="mini">{sorted(v.kitty ?? [], v).map((c: Card) => <CardFace key={c} card={print(c)} />)}</div>
        </div>
      </Sheet>
    </div>
  );
}

export function HowToPlay() {
  const t = useWords();
  return (
    <>
      <p>{t("sjh1")}</p>
      <h3>{t("sjh2t")}</h3>
      <p>{t("sjh2")}</p>
      <p>{t("sjh3")}</p>
      <div className="mini sj-order">{parseCards("RJ BJ 7S 7H AS KS QS 2S").map((c) => <CardFace key={c} card={c} />)}</div>
      <p>{t("sjh3b")}</p>
      <h3>{t("sjh4t")}</h3>
      <p>{t("sjh4")}</p>
      <h3>{t("sjh5t")}</h3>
      <p>{t("sjh5")}</p>
      <Example name={t("pair")} cards="9H 9H" />
      <Example name={t("sjTractor")} cards="6H 6H 8H 8H" />
      <p>{t("sjh6")}</p>
      <Example name={t("sjThrow")} cards="AD AD KD" />
      <h3>{t("sjh7t")}</h3>
      <p>{t("sjh7")}</p>
      <h3>{t("sjh8t")}</h3>
      <p>{t("sjh8")}</p>
      <p>{t("sjh9")}</p>
    </>
  );
}
