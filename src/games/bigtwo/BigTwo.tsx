import { type Card, rankOf } from "@allin/shared/cards/card";
import { ideas, type Level } from "@allin/shared/games/bigtwo/bots";
import { bigTwo, DEFAULT_SETTINGS, type Event, fallsShort, legalHands, type Move, type Settings, type State, type View, whyNot } from "@allin/shared/games/bigtwo/game";
import { byValue, classify, type Kind, KINDS } from "@allin/shared/games/bigtwo/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWords } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, savedGame, settings } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { Counter } from "../../table/Counter";
import { roomAbove } from "../../table/room";
import { Mark } from "../../table/Felt";
import { GameTable } from "../../table/GameTable";
import { sounds } from "../../table/sound";
import { tidy } from "../../table/tidy";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { Kinds } from "../../ui/Kinds";
import { GameMenu } from "../../ui/GameMenu";
import { signed } from "../../ui/players";
import { useSeats } from "../../ui/seats";
import { Result } from "../../ui/Result";
import { Suit } from "../../ui/Suit";
import { Icon, OnOff } from "../../ui/ui";
import { HowToPlay } from "./HowToPlay";
import { BigTwoRules } from "../rules";
import { layoutTable } from "./layout";

const saved = savedGame<State>("bigtwo", 2);
const prefs = kept("bigtwo.prefs", () => ({ level: "normal" as Level, autoPass: false, counter: false, sort: "rank" as "rank" | "suit", rules: DEFAULT_SETTINGS }));

export default function BigTwo() {
  const { session, id, startNew } = useGame(bigTwo, saved, () => prefs.get().rules, () => prefs.get().level);
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
  const { me, others, name, face } = useSeats(4);
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState<Card[]>([]);
  const hinted = useRef(-1);
  const [stage, { W, H }] = useSize();
  const { view: v, events, live } = useDirector(session, hold, (e, view) => {
    if (has(e, "dealt")) sounds.deal();
    if (has(e, "played")) sounds.play();
    if (has(e, "passed")) sounds.pass();
    if (view.result) sounds[view.result.winner === me ? "win" : "lose"]();
    else if (view.turn === me) sounds.turn();
  });

  // ---- Your move
  const mine = live && !v.result && v.turn === me;
  const chosen = useMemo(() => picked.filter((c) => v.cards.includes(c)), [picked, v.cards]);
  const legal = useMemo(() => (v.result ? [] : legalHands(v, v.cards)), [v]);
  const hand = classify(chosen, v.settings);
  const wrong = chosen.length === 0 ? null : hand ? whyNot(v, hand) : "notAHand";
  const ready = mine && hand !== null && wrong === null;
  const act = (move: Move) => {
    session.play(move);
    setPicked([]);
    hinted.current = -1;
  };
  // Each tap shows the next best idea.
  const hint = () => {
    const good = ideas(v).flatMap((i) => (i.move.t === "play" ? [i.move.cards] : []));
    hinted.current = (hinted.current + 1) % Math.min(good.length, 6);
    setPicked(good[hinted.current]!);
  };
  // Or a kind of hand by name: the best of them, then the next.
  // (While others think, what would beat the table as it is.)
  const kinds = new Set(legal.map((h) => h.kind));
  const pick = (kind: Kind) => {
    const all = [...(mine ? ideas(v) : []).flatMap((i) => (i.move.t === "play" ? [i.move.cards] : [])), ...legal.map((h) => h.cards)].filter((c) => classify(c, v.settings)?.kind === kind);
    const same = (c: readonly Card[]) => c.length === chosen.length && c.every((x) => chosen.includes(x));
    sounds.pick();
    setPicked(all[(all.findLastIndex(same) + 1) % all.length]!);
  };
  const stuck = mine && v.top !== null && legal.length === 0;
  useEffect(() => {
    if (!stuck || !p.autoPass) return;
    const timer = setTimeout(() => session.play({ t: "pass" }), 600);
    return () => clearTimeout(timer);
  }, [stuck, p.autoPass, session]);

  // ---- What to say
  let status = "";
  let warn = false;
  if (v.result) status = "";
  else if (!mine) status = v.turn === me ? "" : t("thinking", name(v.turn));
  else if (wrong === "size") status = t("size", v.top!.cards.length);
  else if (wrong) status = t(wrong);
  else if (ready && fallsShort(v, me, v.cards, chosen)) [status, warn] = [t("owesPlay"), true];
  else if (!chosen.length && fallsShort(v, me, v.cards, null)) [status, warn] = [t("owesPass"), true];
  else if (ready) status = t(hand.kind);
  else status = t(v.mustPlay !== null ? "leadThree" : !v.top ? "yourLead" : stuck ? "nothingBeats" : "beatThis", v.top ? name(v.top.seat) : "");

  const room = roomAbove(H, p.counter, 540);
  const picks = <Kinds all={KINDS.map((k) => [k, t(k === "fourOfAKind" ? "fourShort" : k)] as const)} on={hand?.kind} can={kinds} onPick={pick} />;
  // (Where there's no room above, in place of the words, unless those warn.)
  const instead = !v.result && !warn && !room.quick && picks;
  const table = layoutTable(v, W, H, chosen, p.sort, v.turns.length === 0, room.lift);
  const last = v.turns.findLastIndex((x) => x.cards);
  const big = last < v.round ? null : classify(v.turns[last]!.cards!, v.settings);
  const flash = v.result?.winner === me ? { key: `w${v.hand}`, kind: "win" as const, wait: 500 }
    : big && big.cards.length === 5 && { key: `${v.hand}-${last}`, by: v.turns[last]!.seat, text: t(big.kind), kind: big.kind === "fourOfAKind" || big.kind === "straightFlush" ? "bomb" as const : "call" as const, art: big.kind === "fourOfAKind" ? "bomb" as const : undefined };
  useRecord("bigtwo", v.result, v.result?.deltas[me] ?? 0);
  const gone = [...v.cards, ...v.turns.flatMap((x) => x.cards ?? [])];
  const left = [2, 1, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((n) => [n === 1 ? "A" : ({ 11: "J", 12: "Q", 13: "K" }[n] ?? String(n)), 4 - gone.filter((c) => rankOf(c) === n).length] as const);
  const r = v.result;
  const rule = (change: Partial<Settings>) => prefs.set({ rules: { ...p.rules, ...change } });

  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={live && v.result?.deltas}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.hand}
        cards={table.cards}
        size={W && table.size}
        picked={chosen}
        onPick={(c, on) => {
          sounds.pick();
          setPicked((was) => (on ? [...was.filter((x) => x !== c), c] : was.filter((x) => x !== c)));
        }}
        onSwept={() => mine && setPicked((was) => tidy(was, (c) => legalHands(v, c), v.top?.cards.length ?? 0))}
        flash={flash}
        turn={live && !v.result ? v.turn : null}
        turnKey={`${v.hand}-${v.turns.length}`}
        printed={<Mark {...table.mark} />}
        compass={table.compass && { ...table.compass, sides: [0, 1, 2, 3].map((s) => (s - me + 4) % 4), idle: <Suit suit="S" /> }}
        tips={[["tipSlide", mine && !stuck], ["tipKinds", mine && !stuck], ["tipTwos", mine && !stuck && !v.top]]}
        above={(
          <>
            {room.counter && <Counter left={left} />}
            {room.quick && !v.result && picks}
          </>
        )}
        seats={others.map((s) => ({
          ...table.seats[s]!,
          face: face(s),
          name: name(s),
          points: signed(v.scores[s]!),
          count: v.counts[s]!,
          few: v.counts[s]! <= 2,
          acting: !r && v.turn === s,
          call: (v.passed[s] || events.some((e) => e.t === "passed" && e.seat === s)) && t("pass"),
        }))}
        controls={table.controls}
        status={instead || status}
        tone={warn ? "warn" : mine ? "mine" : undefined}
        you={
          <span className="plate">
            {t("you")} <em>{signed(v.scores[me]!)}</em>
          </span>
        }
        onMenu={() => setMenu(true)}
        tool={<button className="round" onClick={() => prefs.set({ sort: p.sort === "rank" ? "suit" : "rank" })} aria-label={t("sort")}><Icon name="sort" /></button>}
        away={!mine}
        buttonsClass={r ? "" : "stay"}
        buttons={
          <>
            {(v.top || !mine) && <button className={`no${stuck ? " urge" : ""}`} disabled={!mine || !v.top} onClick={() => act({ t: "pass" })}><Icon name="close" />{t("pass")}</button>}
            {!stuck && <button disabled={!mine || legal.length === 0} onClick={hint}><Icon name="hint" />{t("hint")}</button>}
            {!stuck && <button className="gold" disabled={!ready} onClick={() => act({ t: "play", cards: chosen })}><Icon name="up" />{t("playCards")}</button>}
          </>
        }
      >
        {table.top && (
          <div key={`own${v.hand}-${table.top.turn}`} className="hand-tag owner" style={{ left: table.top.x, top: table.top.foot }}>{name(table.top.seat)}</div>
        )}
      </GameTable>
      {r && live && (
        <Result
          title={r.winner === me ? t("youWin") : t("wins", name(r.winner))}
          rows={[0, 1, 2, 3].map((s) => ({
            seat: s,
            note: r.paidFor === s ? t("paidForAll") : s === r.winner ? t("out") : t("cardsLeft", r.left[s]!),
            cards: [...v.shown![s]!].sort(byValue),
            points: r.deltas[s]!,
            total: v.scores[s]!,
            won: s === r.winner,
          }))}
          session={session}
        />
      )}
      {menu && (
        <GameMenu
          how={<HowToPlay />}
          level={p.level}
          onLevel={(level) => prefs.set({ level })}
          extra={
            <>
              <OnOff label={t("counter")} note={t("counterNote")} value={p.counter} onChange={(counter) => prefs.set({ counter })} />
              <OnOff label={t("autoPass")} note={t("autoPassNote")} value={p.autoPass} onChange={(autoPass) => prefs.set({ autoPass })} />
            </>
          }
          rules={<BigTwoRules value={p.rules} onChange={rule} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
