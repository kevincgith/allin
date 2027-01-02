import type { Card } from "@allin/shared/cards/card";
import { bestOf, type PokerKind, pokerKind, pokerValue } from "@allin/shared/cards/poker";
import { START_CHIPS } from "@allin/shared/games/chips";
import type { Level } from "@allin/shared/games/holdem/bots";
import { advise } from "@allin/shared/games/holdem/advice";
import { type Act, cardsUp, type Event, holdem, type Move, type State, type View } from "@allin/shared/games/holdem/game";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useWords, type Word } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, pace, savedGame, settings, wallet } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { GameTable } from "../../table/GameTable";
import { NextHand } from "../../table/NextHand";
import { sounds } from "../../table/sound";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { amount, signedAmount } from "../../ui/amount";
import { Count } from "../../ui/Count";
import { Bet, Chip, Flights, Stack } from "../../ui/Chips";
import { Example } from "../../ui/Example";
import { GameMenu } from "../../ui/GameMenu";
import { useSeats } from "../../ui/seats";
import { Icon } from "../../ui/ui";
import { HoldemRules } from "../rules";
import { layoutTable } from "./layout";

const saved = savedGame<State>("holdem", 1);
const prefs = kept("holdem.prefs", () => ({ level: "normal" as Level, blind: 100 }));
const NAMES: Record<PokerKind, Word> = {
  highCard: "highCard", onePair: "onePair", twoPairs: "twoPairs", threeKind: "threeKind", straight: "straight", flush: "flush", fullHouse: "fullHouse", fourKind: "fourOfAKind", straightFlush: "straightFlush",
};
const ACTS: Record<Act, Word> = { fold: "fold", check: "check", call: "called", bet: "betWord", raise: "raise", allIn: "allIn" };

interface Early { hand: number; street: number; what: "checkFold" | "call" | "any"; owed: number }

const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

// The five of these seven that count.
function bestFive(cards: readonly Card[]): Card[] {
  const top = bestOf(cards);
  for (let i = 0; i < cards.length - 1; i++) for (let j = i + 1; j < cards.length; j++) {
    const five = cards.filter((_, k) => k !== i && k !== j);
    if (pokerValue(five) === top) return five;
  }
  return [...cards];
}

export default function Holdem() {
  const { session, id, startNew } = useGame(holdem, saved, () => ({ blind: prefs.get().blind, chips: wallet.get().chips }), () => prefs.get().level);
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
  const { me, others, name, face } = useSeats(4);
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [stage, { W, H }] = useSize();
  const [given, setGiven] = useState(0);
  const [rushed, setRushed] = useState(0); // the hand being skipped through
  const [sized, setSized] = useState<{ on: View; to: number } | null>(null); // a raise being chosen, this turn
  const before = useRef<{ bets: number[] }>({ bets: [] });
  const [swept, setSwept] = useState<{ key: string; seats: number[] }>({ key: "", seats: [] }); // whose bets just went in
  const { view: v, live, events } = useDirector(session, (e) => (rushed === session.view().hand ? 0 : hold(e)), (e, view) => {
    if (has(e, "dealt")) sounds.deal(8);
    for (const x of e) {
      if (x.t === "dealt" && x.given.includes(me)) setGiven(view.hand);
      if (x.t === "act" && x.act !== "fold" && x.act !== "check") { if (x.act !== "allIn" || !pace()) sounds.chips(); }
      else if (x.t === "act") sounds.pass();
      if (x.t === "act") before.current.bets[x.seat] = x.to;
    }
    if (has(e, "street") || has(e, "over")) {
      setSwept({ key: `${view.hand}-${view.street}-${view.result ? 1 : 0}`, seats: before.current.bets.flatMap((n, i) => (n ? [i] : [])) });
      before.current = { bets: [] };
      if (has(e, "street")) sounds.flip();
    } else if (has(e, "dealt")) before.current = { bets: [...view.bets] };
  });

  // ---- The end: hands up, whatever's left of the board, then the pot.
  const r = v.result;
  const showdown = r !== null && r.shown.some(Boolean);
  const [seen, setSeen] = useState({ hand: v.hand, up: r ? 5 : cardsUp(v.street), paid: r !== null });
  const [lastUp, setLastUp] = useState(cardsUp(v.street)); // the board as the last bet was made
  if (!r && lastUp !== cardsUp(v.street)) setLastUp(cardsUp(v.street));
  const mineSeen = seen.hand === v.hand && r ? seen : { hand: v.hand, up: r ? lastUp : cardsUp(v.street), paid: false };
  const up = r ? (showdown ? mineSeen.up : Math.min(v.board.length, lastUp)) : cardsUp(v.street);
  const paid = r !== null && mineSeen.paid;
  useEffect(() => {
    if (!r || paid) return;
    const quick = rushed === v.hand;
    const more = showdown && up < 5;
    const timer = setTimeout(() => {
      if (more) {
        setSeen({ hand: v.hand, up: up < 3 ? 3 : up + 1, paid: false });
        return sounds.flip();
      }
      setSeen({ hand: v.hand, up, paid: true });
      sounds.chips();
      if (!v.folded[me] && r.deltas[me]) sounds[r.deltas[me]! > 0 ? "win" : "lose"]();
    }, (quick ? 350 : more ? 1150 : showdown ? 1000 : 500) * pace());
    return () => clearTimeout(timer);
  }, [r, paid, up, showdown, rushed, v.hand, v.folded, me]);

  const board = v.board.slice(0, up);
  const winners = r ? [...new Set(r.pots.flatMap((x) => x.winners))] : [];
  const best = r?.pots.at(0)?.winners[0];
  useRecord("holdem", paid ? r : null, r?.deltas[me] ?? 0);
  const win = useMemo(() => (paid && showdown && best !== undefined ? new Set(winners.flatMap((s) => bestFive([...v.hole[s]!, ...v.board]))) : null), [paid, showdown, best, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const table = layoutTable(v, W, H, up, r !== null, win);

  const handName = (s: number): string => {
    const value = bestOf([...v.hole[s]!, ...board]);
    const kind = pokerKind(value);
    return t(kind === "straightFlush" && value % 15 === 10 ? "royal" : NAMES[kind]);
  };

  // ---- Your turn
  const mine = v.turn === me && live;
  const size = sized?.on === v ? sized.to : null;
  const setSize = (to: number | null) => setSized(to === null ? null : { on: v, to });
  const top = Math.max(...v.bets, v.street === 0 && !r ? v.settings.blind : 0);
  const owed = Math.min(top - v.bets[me]!, v.chips[me]!);
  const pot = sum(v.put) + sum(v.bets);
  const { least, most } = v.can;
  const sizing = mine && v.can.raise && size !== null;
  const to = sizing ? Math.max(least, Math.min(most, size)) : 0;
  const part = (n: number) => Math.max(least, Math.min(most, Math.round((top + (pot + owed) * n) / 10) * 10));
  const act = (move: Move) => {
    setSize(null);
    session.play(move);
  };
  const facing = v.bets.some((n) => n > 0) || v.street === 0;

  // Chosen while the others think: done as soon as it's your turn. To call an
  // exact bet, only if it's still that.
  const ahead = !r && !v.folded[me] && v.turn !== null && v.turn !== me && v.chips[me]! > 0;
  const [early, setEarly] = useState<Early | null>(null);
  const plan = early && early.hand === v.hand && early.street === v.street && (early.what !== "call" || early.owed === owed) ? early : null;
  const meant = plan?.what;
  useEffect(() => {
    if (!mine || !meant) return;
    const timer = setTimeout(() => {
      setEarly(null);
      session.play({ t: meant === "checkFold" && owed > 0 ? "fold" : "call" });
    }, 350);
    return () => clearTimeout(timer);
  }, [mine, meant, owed, session]);
  const choose = (what: Early["what"]) => {
    sounds.pick();
    setEarly(meant === what ? null : { hand: v.hand, street: v.street, what, owed });
  };

  // ---- A hint: your chances, and what they're worth.
  const [hinted, setHinted] = useState<{ on: View; win: number; move: Move } | null>(null);
  const help = hinted?.on === v && mine ? hinted : null;
  const calling = owed > 0 ? (owed === v.chips[me] ? t("allIn") : t("callBet", amount(owed))) : t("check");
  const helped = help && t("oddsBest", Math.round(help.win * 100), help.move.t === "fold" ? t("fold") : help.move.t === "call" ? calling : t(facing ? "raise" : "betWord"));

  const bank = (s: number) => v.chips[s]! - (r && !paid ? r.won[s]! : 0);
  const chips = (s: number) => <Count n={bank(s)} />;
  let status: ReactNode = "";
  if (paid) {
    const d = r.deltas[me]!;
    status = (
      <>
        {!v.folded[me] && <b className={`mine-score${d > 0 ? " up" : ""}`}><Count n={d} from={0} signed /></b>}
        <span className="sweeps">{winners.length > 1 && r.pots.length === 1 ? t("splitPot") : winners[0] === me && winners.length === 1 ? "" : winners.length === 1 ? t("takesPot", name(winners[0]!)) : ""}</span>
      </>
    );
  } else if (r) status = "";
  else if (helped) status = helped;
  else if (mine) status = given === v.hand && v.street === 0 ? t("given", amount(START_CHIPS)) : t("yourTurn");
  else if (v.folded[me]) status = t("youFolded");
  else if (v.turn !== null && v.turn !== me) status = t("thinking", name(v.turn));

  let buttons: ReactNode;
  let buttonsClass = "bets";
  if (r) {
    buttonsClass = "one";
    buttons = <NextHand session={session} wait={!paid || !live} />;
  } else if (v.folded[me] && session.hurry) {
    buttonsClass = "one";
    buttons = <button disabled={rushed === v.hand} onClick={() => { setRushed(v.hand); session.hurry?.(); }}>{t("skip")}</button>;
  } else if (sizing) {
    buttonsClass = "two";
    buttons = (
      <>
        <button onClick={() => setSize(null)}>{t("goBack")}</button>
        <button className="gold" onClick={() => act({ t: "raise", to })}>{to === most ? `${t("allIn")} ${amount(to)}` : t(facing ? "raiseTo" : "betTo", amount(to))}</button>
      </>
    );
  } else if (ahead) {
    buttonsClass = "early";
    buttons = ([["checkFold", t("checkFold")], ["call", calling], ["any", t("callAny")]] as const).map(([what, text]) => (
      <button key={what} className={meant === what ? "on" : ""} aria-pressed={meant === what} onClick={() => choose(what)}>{text}</button>
    ));
  } else
    buttons = (
      <>
        <button className={`no${help?.move.t === "fold" ? " best" : ""}`} disabled={!mine || owed === 0} onClick={() => act({ t: "fold" })}><Icon name="close" />{t("fold")}</button>
        <button className={`yes${help?.move.t === "call" ? " best" : ""}`} disabled={!mine || !!meant} onClick={() => act({ t: "call" })}>{calling}</button>
        <button className={`gold${help?.move.t === "raise" ? " best" : ""}`} disabled={!mine || !v.can.raise || !!meant} onClick={() => { sounds.pick(); setSize(v.street === 0 ? Math.max(least, Math.min(most, Math.max(top * 3, v.settings.blind * 2.5))) : part(0.5)); }}><Icon name="up" />{t(facing ? "raise" : "betWord")}</button>
      </>
    );

  const grand = !!win && best !== undefined && ["fullHouse", "fourKind", "straightFlush"].includes(pokerKind(bestOf([...v.hole[best]!, ...v.board])));
  const spot = (s: number) => (s === me ? table.mine : { x: table.seats[s]!.x, y: table.seats[s]!.y });
  const spoke = events.find((e) => e.t === "act");
  const betAt = (s: number) => (s === me ? table.bet : { x: table.seats[s]!.x, y: table.foot[s]! + (table.low ? 11 : 17) });
  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={paid && r.deltas}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.hand}
        cards={table.cards}
        size={W && Math.max(table.size, 1)}
        flash={paid ? (r.deltas[me]! > 0 || grand) && { key: `win${v.hand}`, text: grand ? handName(best!) : signedAmount(r.deltas[me]!), kind: r.deltas[me]! > 0 ? "win" : "call", wait: 350 } : spoke?.t === "act" && spoke.act === "allIn" && { key: `in${v.hand}-${spoke.seat}`, text: t("allIn"), kind: "allin", by: spoke.seat }}
        seats={others.map((s) => ({
          ...table.seats[s]!,
          face: face(s),
          name: name(s),
          points: chips(s),
          stack: bank(s),
          acting: v.turn === s,
          dim: v.folded[s]!,
          tag: v.button === s ? "D" : undefined,
          call: spoke?.t === "act" && spoke.seat === s && !v.result?.shown[s] ? t(ACTS[spoke.act]) : undefined,
        }))}
        turn={live && !r ? v.turn : null}
        turnKey={`${v.hand}-${v.street}-${v.bets.join()}-${v.turn}`}
        printed={<><div className="print" style={table.print} />{table.bank && <div className="my-bank" style={{ left: table.bank.x, top: table.bank.y }}><Stack n={bank(me)} w={22} high={8} /></div>}</>}
        controls={table.controls}
        tips={[["tipEarly", ahead && !meant], ["tipOdds", mine && !help && !sizing], ["tipFold", mine && !help && !sizing && v.street === 0 && owed > 0]]}
        status={status}
        tone="mine"
        above={
          sizing && (
            <div className="sizing">
              {([["least", least], ["halfPot", part(0.5)], ["fullPot", part(1)], ["allIn", most]] as const).map(([word, n]) => (
                <button key={word} className={n === to ? "gold" : ""} onClick={() => { sounds.pick(); setSize(n); }}>{t(word)}</button>
              ))}
              {/* (By squares: finer at the low end, where most bets are.) */}
              <input
                type="range" min={0} max={1000} aria-label={t("raise")}
                value={most > least ? Math.round(1000 * Math.sqrt((to - least) / (most - least))) : 1000}
                style={{ "--at": `${most > least ? 100 * Math.sqrt((to - least) / (most - least)) : 100}%` } as CSSProperties}
                onChange={(e) => {
                  const x = Number(e.target.value) / 1000;
                  setSize(x === 1 ? most : Math.round((least + (most - least) * x * x) / 10) * 10);
                }}
              />
            </div>
          )
        }
        you={
          <>
            <span className="plate"><Chip /> <em>{chips(me)}</em></span>
            {v.button === me && <span className="mine-role">D</span>}
          </>
        }
        onMenu={() => setMenu(true)}
        tool={mine && !sizing && <button className="round" disabled={!!meant} onClick={() => setHinted({ on: v, ...advise(v, Math.random) })} aria-label={t("hint")}><Icon name="hint" /></button>}
        away={buttonsClass === "bets" && !mine}
        buttonsClass={buttonsClass}
        buttons={buttons}
      >
        {table.slots.map((x) => <div key={x.left} className="slot faint" style={x} />)}
        {!paid && pot > 0 && <div className="pot" style={{ left: table.pot.x, top: table.pot.y }}><Stack n={pot} w={20} high={6} {...(table.low ? { most: 1 } : {})} />{t("pot", "")}<Count n={pot} /></div>}
        {[0, 1, 2, 3].map((s) => v.bets[s]! > 0 && <Bet key={`b${s}`} n={v.bets[s]!} at={betAt(s)} from={s === me ? table.bank ?? table.mine : table.seats[s]!} />)}
        {board.length > 0 && !v.folded[me] && (!r || showdown) && <div key={`m${handName(me)}`} className={`hand-tag big${paid && winners.includes(me) ? " good" : ""}`} style={{ left: table.tag.x, top: table.tag.y }}>{handName(me)}</div>}
        {showdown && up === 5 && others.filter((s) => r.shown[s]).map((s) => <div key={`n${s}`} className={`hand-tag${paid && winners.includes(s) ? " good" : ""}`} style={{ left: table.seats[s]!.x, top: table.foot[s]! + 1 }}>{handName(s)}</div>)}
        {paid && others.filter((s) => r.deltas[s]! > 0).map((s) => <div key={`w${s}`} className="score-tag up" style={{ left: table.seats[s]!.x, top: table.foot[s]! + 13 }}><Count n={r.deltas[s]!} from={0} signed /></div>)}
        {pace() > 0 && swept.key !== "" && !paid && <Flights key={`s${swept.key}`} all={swept.seats.map((s) => ({ from: betAt(s), to: table.pot }))} />}
        {pace() > 0 && paid && live && <Flights key={`w${v.hand}`} all={winners.map((s) => ({ from: table.pot, to: spot(s) }))} />}
      </GameTable>
      {menu && (
        <GameMenu
          how={
            <>
              <p>{t("he1")}</p>
              <p>{t("he2")}</p>
              <p>{t("he3")}</p>
              <p>{t("sam2")}</p>
              <Example name={t("straightFlush")} cards="9S 8S 7S 6S 5S" />
              <Example name={t("fourOfAKind")} cards="7S 7D 7C 7H QC" />
              <Example name={t("fullHouse")} cards="TS TD TC 4H 4C" />
              <Example name={t("flush")} cards="KH JH 9H 6H 3H" />
              <Example name={t("straight")} cards="9D 8S 7H 6C 5D" />
              <Example name={t("threeKind")} cards="8S 8D 8C KH 2C" />
              <Example name={t("twoPairs")} cards="JS JD 5C 5H AC" />
              <Example name={t("onePair")} cards="9S 9D KC 7H 4C" />
              <Example name={t("highCard")} cards="AS JH 8C 6D 3S" />
              <p>{t("he4")}</p>
              <p>{t("chipsNote")}</p>
            </>
          }
          level={p.level}
          onLevel={(level) => prefs.set({ level })}
          rules={<HoldemRules value={p} onChange={(r) => prefs.set(r)} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
