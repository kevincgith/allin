import type { Card } from "@allin/shared/cards/card";
import { advise, type Choice } from "@allin/shared/games/blackjack/advice";
import { count, blackjack, type Event, isBlackjack, LEAST, MOST, type Move, type Outcome, type State, total, type View } from "@allin/shared/games/blackjack/game";
import { START_CHIPS } from "@allin/shared/games/chips";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { useWords, type Word } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, pace, savedGame, settings, wallet } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { Shoe, Tray } from "./Furniture";
import { Rules } from "../../table/Felt";
import { GameTable } from "../../table/GameTable";
import { sounds } from "../../table/sound";
import { has, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { amount, signedAmount } from "../../ui/amount";
import { Count } from "../../ui/Count";
import { Bet, Chip, Flights, Stack } from "../../ui/Chips";
import { Example } from "../../ui/Example";
import { GameMenu } from "../../ui/GameMenu";
import { OnOff } from "../../ui/ui";
import { ME } from "../../ui/players";
import { Icon } from "../../ui/ui";
import { layoutTable } from "./layout";

const rules = blackjack(1);
const saved = savedGame<State>("blackjack", 1);
const prefs = kept("blackjack.prefs", () => ({ softHit: false, bet: 100 }));
const CHIPS = [[10, "#3b6fb5"], [50, "#c4323b"], [100, "#2b2d33"], [500, "#7a3fa0"]] as const;
const SAYS: Record<Outcome, Word> = { blackjack: "blackjack", win: "youWin", push: "push", lose: "youLose", bust: "bust" };

// Nothing waits here but the cards themselves.
const hold = (e: Event[]): number => (has(e, "cards") ? 1050 : has(e, "card") ? 380 : 0) * pace();
const points = (cards: readonly Card[]): string => {
  const { n, soft } = total(cards);
  return soft && n < 21 ? `${n - 10} / ${n}` : String(n);
};

export default function Blackjack() {
  const { session, id, startNew } = useGame(rules, saved, () => ({ softHit: prefs.get().softHit, chips: wallet.get().chips }), () => "normal");
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [stage, { W, H }] = useSize();
  const [given, setGiven] = useState(0);
  const [hinted, setHinted] = useState<View | null>(null);
  const { view: v, live } = useDirector(session, hold, (e, view) => {
    if (has(e, "cards")) sounds.deal(4);
    else if (has(e, "card")) sounds.play();
    if (e.some((x) => x.t === "dealt" && x.given.includes(ME))) setGiven(view.hand);
  });
  const me = v.seats[ME]!;
  const r = v.result;

  // ---- The dealer's cards, turned up one at a time; then who won.
  const all = v.dealer.length;
  const [turned, setTurned] = useState({ hand: v.hand, n: r ? all + 1 : 1 });
  const shown = turned.hand === v.hand ? turned.n : 1;
  const paid = r !== null && shown > all;
  useRecord("blackjack", paid ? r : null, r?.deltas[ME] ?? 0);
  useEffect(() => {
    if (!r || paid) return;
    const timer = setTimeout(() => {
      setTurned({ hand: v.hand, n: shown + 1 });
      if (shown < all) return sounds.flip();
      sounds.chips();
      const d = r.deltas[ME]!;
      if (d) sounds[d > 0 ? "win" : "lose"]();
    }, (shown === 1 ? 900 : shown < all ? 720 : 500) * pace());
    return () => clearTimeout(timer);
  }, [r, paid, shown, all, v.hand]);

  // ---- Your bet: the last one, as far as your chips go.
  const purse = v.chips[ME]!;
  const bet = Math.max(LEAST, Math.min(p.bet, purse, MOST));
  const setBet = (n: number) => {
    sounds.chips();
    prefs.set({ bet: Math.min(n, purse, MOST) });
  };
  const start = () => session.play({ t: "bet", n: bet });

  const staked = me.hands.reduce((n, h) => n + h.bet, me.insured ?? 0);
  const chips = r && !paid ? purse - staked - r.deltas[ME]! : purse;
  const mine = v.phase === "play" && live;
  const best: Choice | null = hinted === v && mine ? advise(v) : null;
  const act = (move: Move) => {
    sounds.pick();
    session.play(move);
  };

  const table = layoutTable(v, ME, W, H, r ? Math.min(shown, all) : 1);
  let status: ReactNode = "";
  if (paid) status = <b className={`mine-score${r.deltas[ME]! > 0 ? " up" : ""}`}><Count n={r.deltas[ME]!} from={0} signed /></b>;
  else if (given === v.hand && v.phase === "bet") status = t("given", amount(START_CHIPS));
  else if (v.phase === "bet") status = t("placeBet");
  else if (v.phase === "insure") status = t("insureAsk");
  else if (best) status = t("bestIs", t(best));
  else if (mine) status = t("yourTurn");

  let buttons: ReactNode;
  let buttonsClass = "two";
  if (v.phase === "bet") {
    buttonsClass = "betting";
    buttons = (
      <>
        <button className="tool" onClick={() => prefs.set({ bet: LEAST })}><Icon name="close" />{t("clear")}</button>
        <button className="tool" onClick={() => setBet(bet * 2)}><b>{"\u00d7"}2</b>{t("twice")}</button>
        <button className="tool" onClick={() => setBet(Math.min(purse, MOST))}><b>{amount(Math.min(purse, MOST))}</b>{t("most")}</button>
        <button className="gold" onClick={start}>{t("dealNow")}</button>
      </>
    );
  } else if (v.phase === "insure") {
    const n = Math.floor(me.bet! / 2);
    buttons = (
      <>
        <button disabled={!live || n > purse} onClick={() => act({ t: "insure", yes: true })}>{t("insure", amount(n))}</button>
        <button className="gold" disabled={!live} onClick={() => act({ t: "insure", yes: false })}>{t("noInsure")}</button>
      </>
    );
  } else if (r)
    buttons = (
      <>
        <button disabled={!paid} onClick={() => session.nextHand()}>{t("changeBet")}</button>
        <button
          className="gold"
          disabled={!paid}
          onClick={() => {
            session.nextHand();
            const n = session.view().chips[ME]!;
            session.play({ t: "bet", n: Math.max(LEAST, Math.min(p.bet, n, MOST)) });
          }}
        >
          {t("sameBet")}
        </button>
      </>
    );
  else {
    buttonsClass = "play";
    const button = (choice: Choice, look = "", icon?: "stay" | "add") => (
      <button className={`${look}${best === choice ? " best" : ""}`} disabled={!mine} onClick={() => act({ t: choice })}>{icon && <Icon name={icon} />}{t(choice)}</button>
    );
    buttons = (
      <>
        {button("stand", "no", "stay")}
        {v.can.split && button("split")}
        {v.can.double && button("double")}
        {button("hit", "yes", "add")}
      </>
    );
  }

  const up = r ? v.dealer.slice(0, Math.min(shown, all)) : v.dealer;
  const foot = (h: (typeof table.hands)[number]) => h.y + h.high / 2;
  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={paid && [r.deltas[ME]!, -r.deltas[ME]!]}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.hand}
        cards={table.cards}
        size={W && Math.max(table.size, 1)}
        seats={[{ x: table.dealer.x, y: table.dealer.y, face: "jack", name: t("dealer") }]}
        flash={paid ? r.deltas[ME]! > 0 && { key: `w${v.hand}`, kind: "win", text: signedAmount(r.deltas[ME]!), wait: 300 } : me.hands.some(isBlackjack) && { key: `bj${v.hand}`, kind: "blackjack", text: t("blackjack"), wait: 950 }}
        turn={mine ? ME : null}
        turnKey={`${v.hand}-${v.turn?.hand}-${me.hands.map((h) => h.cards.length).join()}`}
        printed={
          <>
            <Shoe {...table.shoe} />
            {!table.low && <Tray x={table.dealer.x} y={table.dealer.y} />}
            {table.rules && (v.phase !== "bet" || table.stake.rules) && <Rules {...table.rules} lines={[t("felt32"), t(v.settings.softHit ? "feltHits" : "feltStands"), t("feltInsure")]} />}
            {table.bank && v.phase !== "bet" && <div className="my-bank" style={{ left: table.bank.x, top: table.bank.y }}><Stack n={chips} w={22} high={8} /></div>}
          </>
        }
        controls={table.controls}
        tips={[
          ["tipSplit", mine && v.can.split && [1, 8].includes(count(me.hands[v.turn!.hand]!.cards[0]!))],
          ["tipStand", mine && !best && count(v.dealer[0]!) >= 2 && count(v.dealer[0]!) <= 6 && total(me.hands[v.turn!.hand]!.cards).n >= 13 && !total(me.hands[v.turn!.hand]!.cards).soft],
        ]}
        status={status}
        tone="mine"
        above={
          v.phase === "bet" && (
            <div className="bank-chips">
              {CHIPS.map(([n, c]) => (
                <button key={n} style={{ "--c": c } as CSSProperties} disabled={bet + n > Math.min(purse, MOST)} onClick={() => setBet((bet === LEAST && n !== LEAST ? 0 : bet) + n)}>{n}</button>
              ))}
            </div>
          )
        }
        you={<span className="plate"><Chip /> <em><Count n={v.phase === "bet" ? chips - bet : chips} /></em></span>}
        onMenu={() => setMenu(true)}
        tool={mine && <button className="round" onClick={() => setHinted(v)} aria-label={t("hint")}><Icon name="hint" /></button>}
        away={buttonsClass === "play" && !mine}
        buttonsClass={buttonsClass}
        buttons={buttons}
      >
        {v.phase === "bet" && <div className="stake" style={{ left: table.mine.x, top: table.mine.y, width: table.stake.size, height: table.stake.size }}><Stack key={bet} n={bet} w={34} high={8} /><Count n={bet} /></div>}
        {up.length > 0 && <div key={`d${v.hand}`} className="hand-tag" style={{ left: table.dealer.x, top: table.dealer.foot + 2, animationDelay: `${0.5 * pace()}s`, animationFillMode: "backwards" }}>{r && up.length === all && isBlackjack({ cards: up, split: false }) ? t("blackjack") : points(up)}</div>}
        {v.turn && me.hands.length > 1 && (() => {
          const h = table.hands[v.turn.hand]!;
          return <div className="hand-ring" style={{ left: h.x, top: h.y, width: h.wide + 10, height: h.high + 10 }} />;
        })()}
        {table.hands.map((h, i) => {
          const hand = me.hands[i]!;
          const o = paid ? r.hands[ME]![i]! : null;
          const gone = total(hand.cards).n > 21;
          const text = o ? t(SAYS[o.outcome]) : gone ? t("bust") : isBlackjack(hand) ? t("blackjack") : points(hand.cards);
          return (
            <div key={`t${v.hand}-${i}`}>
              <div key={text} className={`hand-tag${me.hands.length < 3 ? " big" : ""}${(o && o.won > 0) || isBlackjack(hand) ? " good" : ""}`} style={{ left: h.x, top: h.y - h.high / 2 - 18, animationDelay: `${o ? 0 : (hand.cards.length > 2 || hand.split ? 0.35 : 0.65) * pace()}s`, animationFillMode: "backwards" }}>{text}</div>
              {o && o.won !== 0 ? me.hands.length > 1 && ( // (one hand's is in the status line)
                <div className={`score-tag${o.won > 0 ? " up" : ""}`} style={{ left: h.x, top: foot(h) + 2 }}><Count n={o.won} from={0} signed /></div>
              ) : (
                <Bet n={hand.bet} at={{ x: h.x, y: foot(h) + 17 }} from={table.mine} />
              )}
            </div>
          );
        })}
        {paid && r.insurance[ME] !== 0 && <div className="base-note paid" style={{ top: table.mine.y }}>{t("insurancePaid", signedAmount(r.insurance[ME]!))}</div>}
        {paid && pace() > 0 && r.deltas[ME] !== 0 && (
          <Flights key={`f${v.hand}`} all={r.hands[ME]!.flatMap((o, i) => (o.won ? [o.won > 0 ? { from: table.dealer, to: table.hands[i]! } : { from: table.hands[i]!, to: table.dealer }] : []))} />
        )}
      </GameTable>
      {menu && (
        <GameMenu
          how={
            <>
              <p>{t("bj1")}</p>
              <p>{t("bj2")}</p>
              <Example name={t("blackjack")} cards="AS JH" />
              <p>{t("bj3")}</p>
              <p>{t("bj4")}</p>
              <p>{t("bj5")}</p>
              <p>{t("chipsNote")}</p>
            </>
          }
          rules={<OnOff label={t("softRule")} note={t("softNote")} value={p.softHit} onChange={(softHit) => prefs.set({ softHit })} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
