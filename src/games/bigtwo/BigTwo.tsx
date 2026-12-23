import { type Card, rankOf } from "@allin/shared/cards/card";
import { BOTS, ideas, type Level } from "@allin/shared/games/bigtwo/bots";
import { bigTwo, DEFAULT_SETTINGS, type Event, fallsShort, legalHands, type Move, type Settings, type State, type View, whyNot } from "@allin/shared/games/bigtwo/game";
import { byValue, classify } from "@allin/shared/games/bigtwo/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWords } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, savedGame, settings } from "../../settings";
import { useDirector } from "../../table/director";
import { Counter } from "../../table/Counter";
import { GameTable } from "../../table/GameTable";
import { sounds } from "../../table/sound";
import { tidy } from "../../table/tidy";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { GameMenu, OnOff } from "../../ui/GameMenu";
import { ME, PLAYERS, signed } from "../../ui/players";
import { Result } from "../../ui/Result";
import { Choice, Icon } from "../../ui/ui";
import { HowToPlay } from "./HowToPlay";
import { layoutTable } from "./layout";

const saved = savedGame<State>("bigtwo", 2);
const prefs = kept("bigtwo.prefs", () => ({ level: "normal" as Level, autoPass: false, counter: false, sort: "rank" as "rank" | "suit", rules: DEFAULT_SETTINGS }));

export default function BigTwo() {
  const { session, id, startNew } = useGame(bigTwo, saved, () => prefs.get().rules, () => BOTS[prefs.get().level]);
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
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
    if (view.result) sounds[view.result.winner === ME ? "win" : "lose"]();
    else if (view.turn === ME) sounds.turn();
  });

  // ---- Your move
  const mine = live && !v.result && v.turn === ME;
  const chosen = useMemo(() => picked.filter((c) => v.cards.includes(c)), [picked, v.cards]);
  const legal = useMemo(() => (mine ? legalHands(v, v.cards) : []), [mine, v]);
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
  else if (!mine) status = v.turn === ME ? "" : t("thinking", t(PLAYERS[v.turn]!.name));
  else if (wrong === "size") status = t("size", v.top!.cards.length);
  else if (wrong) status = t(wrong);
  else if (ready && fallsShort(v, ME, v.cards, chosen)) [status, warn] = [t("owesPlay"), true];
  else if (!chosen.length && fallsShort(v, ME, v.cards, null)) [status, warn] = [t("owesPass"), true];
  else if (ready) status = t(hand.kind);
  else status = t(v.mustPlay !== null ? "leadThree" : !v.top ? "yourLead" : stuck ? "nothingBeats" : "beatThis");

  const table = layoutTable(v, W, H, chosen, p.sort, v.turns.length === 0);
  const last = v.turns.findLastIndex((x) => x.cards);
  const big = last < v.round ? null : classify(v.turns[last]!.cards!, v.settings);
  const flash = big && big.cards.length === 5 ? { key: `${v.hand}-${last}`, text: t(big.kind), big: big.kind === "fourOfAKind" || big.kind === "straightFlush" } : null;
  const gone = [...v.cards, ...v.turns.flatMap((x) => x.cards ?? [])];
  const left = [2, 1, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((n) => [n === 1 ? "A" : ({ 11: "J", 12: "Q", 13: "K" }[n] ?? String(n)), 4 - gone.filter((c) => rankOf(c) === n).length] as const);
  const r = v.result;
  const rule = (change: Partial<Settings>) => prefs.set({ rules: { ...p.rules, ...change } });

  return (
    <div className="table">
      <GameTable
        stage={stage}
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
        above={p.counter && H >= 560 && <Counter left={left} />}
        seats={[1, 2, 3].map((s) => ({
          ...table.seats[s]!,
          face: PLAYERS[s]!.face,
          name: t(PLAYERS[s]!.name),
          points: signed(v.scores[s]!),
          count: v.counts[s]!,
          few: v.counts[s]! <= 2,
          acting: !r && v.turn === s,
          call: (v.passed[s] || events.some((e) => e.t === "passed" && e.seat === s)) && t("pass"),
        }))}
        controls={table.controls}
        status={status}
        tone={warn ? "warn" : mine ? "mine" : undefined}
        you={
          <span className="plate">
            {t("you")} <em>{signed(v.scores[ME]!)}</em>
          </span>
        }
        onMenu={() => setMenu(true)}
        buttons={
          <>
            <button className="tool" onClick={() => prefs.set({ sort: p.sort === "rank" ? "suit" : "rank" })}>
              <Icon name="sort" />
              {t("sort")}
            </button>
            <button className="tool" disabled={!mine || legal.length === 0} onClick={hint}>
              <Icon name="hint" />
              {t("hint")}
            </button>
            <button className={stuck ? "urge" : ""} disabled={!mine || !v.top} onClick={() => act({ t: "pass" })}>
              {t("pass")}
            </button>
            <button className="gold" disabled={!ready} onClick={() => act({ t: "play", cards: chosen })}>
              {t("playCards")}
            </button>
          </>
        }
      />
      {r && live && (
        <Result
          title={r.winner === ME ? t("youWin") : t("wins", t(PLAYERS[r.winner]!.name))}
          rows={PLAYERS.map((_, s) => ({
            seat: s,
            note: r.paidFor === s ? t("paidForAll") : s === r.winner ? t("out") : t("cardsLeft", r.left[s]!),
            cards: [...v.shown![s]!].sort(byValue),
            points: r.deltas[s]!,
            total: v.scores[s]!,
            won: s === r.winner,
          }))}
          onNext={() => session.nextHand()}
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
          rules={
            <>
              <Choice label={t("straightsRule")} value={p.rules.straights} options={[["two", "A2345"], ["ace", "10JQKA"]]} onChange={(straights) => rule({ straights })} />
              <Choice label={t("flushesRule")} value={p.rules.flushes} options={[["suit", t("bySuit")], ["rank", t("byRank")]]} onChange={(flushes) => rule({ flushes })} />
              <Choice label={t("leadRule")} value={p.rules.lead} options={[["winner", t("winner")], ["threeOfDiamonds", t("threeOfDiamonds")]]} onChange={(lead) => rule({ lead })} />
              <Choice label={t("passingRule")} value={p.rules.passing} options={[["again", t("canReturn")], ["out", t("isOut")]]} onChange={(passing) => rule({ passing })} />
              <OnOff label={t("multiplyRule")} value={p.rules.multiply} onChange={(multiply) => rule({ multiply })} />
              <OnOff label={t("topCardRule")} note={t("topCardNote")} value={p.rules.topCard} onChange={(topCard) => rule({ topCard })} />
            </>
          }
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
