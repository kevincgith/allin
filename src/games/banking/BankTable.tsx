import { BASES, BIDS, type Event, type Move, STAKES, type View } from "@allin/shared/games/banking/game";
import { START_CHIPS } from "@allin/shared/games/chips";
import { type ReactNode, useEffect, useState } from "react";
import { useWords } from "../../i18n";
import type { Session } from "../../session/session";
import { pace, settings, wallet } from "../../settings";
import { useDirector } from "../../table/director";
import { GameTable } from "../../table/GameTable";
import { Peel } from "../../table/Peel";
import { sounds } from "../../table/sound";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { amount, signedAmount } from "../../ui/amount";
import { Chip, Flights } from "../../ui/Chips";
import { GameMenu } from "../../ui/GameMenu";
import { ME, PLAYERS } from "../../ui/players";
import { Choice } from "../../ui/ui";
import { layoutTable, OPEN } from "./layout";
import type { Look } from "./look";

export function BankGame({ look }: { look: Look }) {
  const { session, id, startNew } = useGame(look.rules, look.saved, () => ({ ...look.prefs.get().rules, chips: wallet.get().chips }), () => look.prefs.get().level);
  return <Table key={id} look={look} session={session} onNewGame={startNew} />;
}

function Table({ look, session, onNewGame }: { look: Look; session: Session<View, Move, Event>; onNewGame: () => void }) {
  const { prefs } = look;
  const t = useWords();
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [stage, { W, H }] = useSize();
  const [given, setGiven] = useState(0); // the hand you were handed more chips for
  const { view: v, live, events } = useDirector(session, hold, (e, view) => {
    if (has(e, "dealt")) sounds.deal();
    if (has(e, "banker")) sounds.turn();
    if (has(e, "over")) sounds.chips();
    if (e.some((x) => x.t === "dealt" && x.given.includes(ME))) setGiven(view.hand);
  });

  // ---- The last card: yours by hand, then the players', then the banker's.
  const r = v.result;
  const over = r !== null;
  const [turned, setTurned] = useState<{ hand: number; n: number }>({ hand: v.hand, n: r ? OPEN.paid : OPEN.none });
  const open = turned.hand === v.hand ? turned.n : OPEN.none;
  const turn = (n: number) => setTurned({ hand: v.hand, n });
  useEffect(() => {
    if (!r || open === OPEN.none || open === OPEN.paid) return;
    // (Whoever is banker is seen last, unless that's you.)
    const timer = setTimeout(() => {
      turn(open + 1);
      if (open + 1 < OPEN.paid) sounds.play();
      else {
        sounds.chips();
        sounds[r.deltas[ME]! > 0 ? "win" : "lose"]();
      }
    }, (open === OPEN.mine ? 750 : v.banker === ME && open === OPEN.players ? 500 : 1000) * pace());
    return () => clearTimeout(timer);
  });
  const [lifted, setLifted] = useState(false); // the last card, being peeked at
  const paid = over && open === OPEN.paid;

  const table = layoutTable(v, look.kind.size, W, H, open, look.show);
  const unit = v.settings.base * v.times;
  const chips = (s: number) => amount(v.chips[s]! - (r && !paid ? r.deltas[s]! : 0));
  const seen = (s: number) => over && open >= (s === ME ? OPEN.mine : s === v.banker ? OPEN.banker : OPEN.players);
  const handTag = (s: number, at: { x: number; y: number }) => {
    const cards = v.hands![s]!;
    const times = r!.times[s]!;
    return (
      <div key={`h${s}`} className={`hand-tag${s === ME ? " big" : ""}${times > 1 ? " good" : ""}`} style={{ left: at.x, top: at.y }}>
        {look.name(cards, t)}
        {times > 1 && <em>{"\u00d7"}{times}</em>}
      </div>
    );
  };
  const seatAt = (s: number) => (s === ME ? { x: table.mine.x, y: table.mine.top } : { x: table.seats[s]!.x, y: table.seats[s]!.y });
  const flights = paid && r ? r.deltas.flatMap((n, s) => (s === v.banker || n === 0 ? [] : n < 0 ? [{ from: seatAt(s), to: seatAt(v.banker!) }] : [{ from: seatAt(v.banker!), to: seatAt(s), wait: 450 }])) : [];

  const bidding = v.phase === "bid" && !v.ready[ME];
  const staking = v.phase === "stake" && v.banker !== ME && !v.ready[ME];
  const justBid = has(events, "banker") && v.settings.bidding;
  let status: ReactNode = "";
  if (paid) status = <b className={`mine-score${r!.deltas[ME]! > 0 ? " up" : ""}`}>{signedAmount(r!.deltas[ME]!)}</b>;
  else if (over) status = open === OPEN.none ? t("peel") : "";
  else if (given === v.hand && v.phase !== "over" && (bidding || (staking && !v.settings.bidding))) status = t("given", amount(START_CHIPS));
  else if (bidding) status = t("bidAsk");
  else if (staking) status = t("stakeAsk");
  else if (v.phase === "stake" && v.banker === ME) status = t("youBank");
  else status = t("waitOthers");

  const betY = table.low ? table.under + 14 : table.under + 28;
  return (
    <div className="table">
      <GameTable
        stage={stage}
        dealKey={v.hand}
        cards={lifted && open === OPEN.none ? table.cards.map((c) => (c.id === `m${look.kind.size - 1}` ? { ...c, hidden: true } : c)) : table.cards}
        size={W && Math.max(table.size, 1)}
        seats={[1, 2, 3].map((s) => ({
          ...table.seats[s]!,
          face: PLAYERS[s]!.face,
          name: t(PLAYERS[s]!.name),
          points: chips(s),
          acting: !over && !v.ready[s] && s !== v.banker,
          tag: v.banker === s ? `${t("banker")}${v.times > 1 ? ` \u00d7${v.times}` : ""}` : undefined,
          call: justBid ? (v.bids[s] ? t("bidN", v.bids[s]!) : t("noBank")) : undefined,
        }))}
        controls={table.controls}
        status={status}
        tone={bidding || staking || over ? "mine" : undefined}
        you={
          <>
            <span className="plate">
              <Chip /> <em>{chips(ME)}</em>
            </span>
            {v.banker === ME && <span className="mine-role">{t("banker")}{v.times > 1 ? ` \u00d7${v.times}` : ""}</span>}
          </>
        }
        onMenu={() => setMenu(true)}
        buttonsClass={over ? "one" : "four"}
        buttons={
          over ? (
            open === OPEN.none ? (
              <button className="gold" onClick={() => { sounds.play(); turn(OPEN.mine); }}>{t("openCard")}</button>
            ) : (
              <button className="gold" disabled={!paid || !live} onClick={() => session.nextHand()}>{t("nextHand")}</button>
            )
          ) : v.phase === "bid" ? (
            BIDS.map((n) => (
              <button key={`b${n}`} className={n === BIDS.at(-1) ? "gold" : ""} disabled={!bidding} onClick={() => { sounds.pick(); session.play({ t: "bid", n }); }}>
                {n ? t("bidN", n) : t("noBank")}
              </button>
            ))
          ) : (
            STAKES.map((n) => (
              <button key={`s${n}`} disabled={!staking} onClick={() => { sounds.chips(); session.play({ t: "stake", n }); }}>
                <Chip />{amount(n * unit)}
              </button>
            ))
          )
        }
      >
        {!over && v.settings.bidding && <div className="slot" style={{ left: table.last.x, top: table.last.y, width: table.last.w }} />}
        {!table.low && !paid && <div className="base-note" style={{ top: table.note }}>{t("baseRule")} {amount(v.settings.base)}</div>}
        {[0, 1, 2, 3].map((s) => {
          const n = v.stakes[s];
          if (n == null || paid) return null;
          const at = s === ME ? table.tag : { x: table.seats[s]!.x, y: betY };
          return !seen(s) || s !== ME ? (
            <div key={`s${s}`} className="bet" style={{ left: at.x, top: at.y + (seen(s) ? 14 : 0) }}><Chip />{amount(n * unit)}</div>
          ) : null;
        })}
        {over && [1, 2, 3].filter(seen).map((s) => handTag(s, { x: table.seats[s]!.x, y: table.under + 1 }))}
        {seen(ME) && handTag(ME, table.tag)}
        {paid && [1, 2, 3].map((s) => (
          <div key={`d${s}`} className={`score-tag${r!.deltas[s]! > 0 ? " up" : ""}`} style={{ left: table.seats[s]!.x, top: table.under + 14 }}>
            {signedAmount(r!.deltas[s]!)}
          </div>
        ))}
        {over && open === OPEN.none && <Peel key={v.hand} card={v.cards.at(-1)!} {...table.last} onLift={setLifted} onOpen={() => { sounds.play(); turn(OPEN.mine); }} />}
        {pace() > 0 && <Flights key={`f${v.hand}`} all={flights} />}
      </GameTable>
      {menu && (
        <GameMenu
          how={
            <>
              {look.how(t)}
              <h3>{t("banker")}</h3>
              <p>{t("bank1")}</p>
              <p>{t("bank2")}</p>
              <p>{t("bank3")}</p>
              <p>{t("chipsNote")}</p>
            </>
          }
          level={p.level}
          onLevel={(level) => prefs.set({ level })}
          rules={
            <>
              <Choice label={t("bankRule")} note={t("bankNote")} value={p.rules.bidding} options={[[true, t("bidding")], [false, t("inTurn")]]} onChange={(bidding) => prefs.set({ rules: { ...p.rules, bidding } })} />
              <Choice label={t("baseRule")} value={String(p.rules.base)} options={BASES.map((n) => [String(n), amount(n)] as const)} onChange={(n) => prefs.set({ rules: { ...p.rules, base: Number(n) } })} />
            </>
          }
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
