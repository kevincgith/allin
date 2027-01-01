import { BIDS, type Event, type Move, STAKES, type View } from "@allin/shared/games/banking/game";
import { START_CHIPS } from "@allin/shared/games/chips";
import { type ReactNode, useEffect, useState } from "react";
import { useWords } from "../../i18n";
import type { Session } from "../../session/session";
import { pace, settings, wallet } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { Deck, Rules } from "../../table/Felt";
import { GameTable } from "../../table/GameTable";
import { Peel } from "../../table/Peel";
import { NextHand } from "../../table/NextHand";
import { sounds } from "../../table/sound";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { amount, signedAmount } from "../../ui/amount";
import { Count } from "../../ui/Count";
import { Bet, Chip, Flights } from "../../ui/Chips";
import { GameMenu, type Level } from "../../ui/GameMenu";
import { useSeats } from "../../ui/seats";
import { BankRules } from "../rules";
import { layoutTable, OPEN } from "./layout";
import type { Look } from "./look";

export function BankGame({ look }: { look: Look }) {
  const { session, id, startNew } = useGame(look.rules, look.saved, () => ({ ...look.prefs.get().rules, chips: wallet.get().chips }), () => look.prefs.get().level);
  return <Table key={id} look={look} session={session} onNewGame={startNew} />;
}

function Table({ look, session, onNewGame }: { look: Look; session: Session<View, Move, Event>; onNewGame: () => void }) {
  const { prefs } = look;
  const t = useWords();
  const { me, others, name, face } = useSeats(4);
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [stage, { W, H }] = useSize();
  const [given, setGiven] = useState(0); // the hand you were handed more chips for
  const { view: v, live, events } = useDirector(session, hold, (e, view) => {
    if (has(e, "dealt")) sounds.deal();
    if (has(e, "banker")) sounds.turn();
    if (has(e, "over")) sounds.chips();
    if (e.some((x) => x.t === "dealt" && x.given.includes(me))) setGiven(view.hand);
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
      if (open + 1 < OPEN.paid) sounds.flip();
      else {
        sounds.chips();
        sounds[r.deltas[me]! > 0 ? "win" : "lose"]();
      }
    }, (open === OPEN.mine ? 750 : v.banker === me && open === OPEN.players ? 500 : 1000) * pace());
    return () => clearTimeout(timer);
  });
  const [liftedIn, setLiftedIn] = useState(0); // the hand whose last card is being peeked at
  const lifted = liftedIn === v.hand;
  const paid = over && open === OPEN.paid;

  const table = layoutTable(v, look.kind.size, W, H, open, look.show);
  useRecord(look.kind.size === 5 ? "niuniu" : "samgong", paid ? r : null, r?.deltas[me] ?? 0);
  const unit = v.settings.base * v.times;
  const bank = (s: number) => v.chips[s]! - (r && !paid ? r.deltas[s]! : 0);
  const chips = (s: number) => <Count n={bank(s)} />;
  const seen = (s: number) => over && open >= (s === me ? OPEN.mine : s === v.banker ? OPEN.banker : OPEN.players);
  const handTag = (s: number, at: { x: number; y: number }) => {
    const cards = v.hands![s]!;
    const times = r!.times[s]!;
    return (
      <div key={`h${s}`} className={`hand-tag${s === me ? " big" : ""}${times > 1 ? " good" : ""}`} style={{ left: at.x, top: at.y }}>
        {look.name(cards, t)}
        {times > 1 && <em>{"\u00d7"}{times}</em>}
      </div>
    );
  };
  const seatAt = (s: number) => (s === me ? { x: table.mine.x, y: table.mine.top } : { x: table.seats[s]!.x, y: table.seats[s]!.y });
  const flights = paid && r ? r.deltas.flatMap((n, s) => (s === v.banker || n === 0 ? [] : n < 0 ? [{ from: seatAt(s), to: seatAt(v.banker!) }] : [{ from: seatAt(v.banker!), to: seatAt(s), wait: 450 }])) : [];

  const bidding = v.phase === "bid" && !v.ready[me];
  const staking = v.phase === "stake" && v.banker !== me && !v.ready[me];
  const justBid = has(events, "banker") && v.settings.bidding;
  let status: ReactNode = "";
  if (paid) status = <b className={`mine-score${r!.deltas[me]! > 0 ? " up" : ""}`}><Count n={r!.deltas[me]!} from={0} signed /></b>;
  else if (over) status = open === OPEN.none ? t("peel") : "";
  else if (given === v.hand && v.phase !== "over" && (bidding || (staking && !v.settings.bidding))) status = t("given", amount(START_CHIPS));
  else if (bidding) status = t("bidAsk");
  else if (staking) status = t("stakeAsk");
  else if (v.phase === "stake" && v.banker === me) status = t("youBank");
  else status = t("waitOthers");

  const betY = (s: number) => table.foot[s]! + (table.low ? 14 : 28);
  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={paid && r.deltas}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.hand}
        cards={lifted && open === OPEN.none ? table.cards.map((c) => (c.id === `m${look.kind.size - 1}` ? { ...c, hidden: true } : c)) : table.cards}
        size={W && Math.max(table.size, 1)}
        seats={others.map((s) => ({
          ...table.seats[s]!,
          face: face(s),
          name: name(s),
          points: chips(s),
          stack: bank(s),
          acting: !over && !v.ready[s] && s !== v.banker,
          tag: v.banker === s ? `${t("banker")}${v.times > 1 ? ` \u00d7${v.times}` : ""}` : undefined,
          call: justBid ? (v.bids[s] ? t("bidN", v.bids[s]!) : t("noBank")) : undefined,
        }))}
        flash={paid && r!.deltas[me]! > 0 && { key: `w${v.hand}`, kind: "win", text: signedAmount(r!.deltas[me]!), wait: 450 }}
        printed={
          <>
            {!over && table.slots.map((s, i) => <div key={i} className="slot solid" style={{ left: s.x, top: s.y, width: s.w }} />)}
            {table.pays && <Rules {...table.pays} lines={look.pays(t)} />}
            {table.deck && <Deck {...table.deck} />}
          </>
        }
        controls={table.controls}
        tips={[["tipBank", bidding], ["tipPeel", over && open === OPEN.none]]}
        status={status}
        tone={bidding || staking || over ? "mine" : undefined}
        you={
          <>
            <span className="plate">
              <Chip /> <em>{chips(me)}</em>
            </span>
            {v.banker === me && <span className="mine-role">{t("banker")}{v.times > 1 ? ` \u00d7${v.times}` : ""}</span>}
          </>
        }
        onMenu={() => setMenu(true)}
        buttonsClass={over ? "one" : "four"}
        buttons={
          over ? (
            open === OPEN.none ? (
              <button className="gold" onClick={() => { sounds.flip(); turn(OPEN.mine); }}>{t("openCard")}</button>
            ) : (
              <NextHand session={session} wait={!paid || !live} />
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
          const at = s === me ? table.tag : { x: table.seats[s]!.x, y: betY(s) };
          return !seen(s) || s !== me ? (
            <Bet key={`s${s}`} n={n * unit} at={{ x: at.x, y: at.y + (seen(s) ? 14 : 0) }} from={s === me ? { x: 40, y: table.controls - 80 } : table.seats[s]!} />
          ) : null;
        })}
        {over && others.filter(seen).map((s) => handTag(s, { x: table.seats[s]!.x, y: table.foot[s]! + 1 }))}
        {seen(me) && handTag(me, table.tag)}
        {paid && others.map((s) => (
          <div key={`d${s}`} className={`score-tag${r!.deltas[s]! > 0 ? " up" : ""}`} style={{ left: table.seats[s]!.x, top: table.foot[s]! + 14 }}>
            <Count n={r!.deltas[s]!} from={0} signed />
          </div>
        ))}
        {over && open === OPEN.none && <Peel key={v.hand} after={v.settings.bidding ? 0.55 : 0.55 + look.kind.size * 0.09} card={v.cards.at(-1)!} {...table.last} onLift={(up) => setLiftedIn(up ? v.hand : 0)} onOpen={() => { sounds.flip(); turn(OPEN.mine); }} />}
        {pace() > 0 && <Flights key={`f${v.hand}`} all={flights} />}
      </GameTable>
      {menu && (
        <GameMenu
          how={
            <>
              {look.how(t)}
              <h3>{t("banker")}</h3>
              {v.settings.bidding ? <><p>{t("bank1")}</p><p>{t("bank2")}</p></> : <p>{t("bankTurn")}</p>}
              <p>{t("bank3")}</p>
              <p>{t("chipsNote")}</p>
            </>
          }
          // (With nothing seen before staking, all bots are alike.)
          {...(p.rules.bidding ? { level: p.level, onLevel: (level: Level) => prefs.set({ level }) } : {})}
          rules={<BankRules value={p.rules} onChange={(r) => prefs.set({ rules: { ...p.rules, ...r } })} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
