import type { Card } from "@allin/shared/cards/card";
import { type PokerKind, pokerKind, pokerValue } from "@allin/shared/cards/poker";
import { type Level, suggest } from "@allin/shared/games/thirteen/bots";
import { DEFAULT_SETTINGS, type Event, type Move, type Settings, type State, thirteen, type View } from "@allin/shared/games/thirteen/game";
import { inOrder, type Rows, special } from "@allin/shared/games/thirteen/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWords, type Word } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, pace, savedGame, settings } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { GameTable } from "../../table/GameTable";
import { NextHand } from "../../table/NextHand";
import { sounds } from "../../table/sound";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { Example } from "../../ui/Example";
import { Quick } from "../../ui/Quick";
import { GameMenu } from "../../ui/GameMenu";
import { signed } from "../../ui/players";
import { useSeats } from "../../ui/seats";
import { Icon } from "../../ui/ui";
import { ThirteenRules } from "../rules";
import { layoutTable, show } from "./layout";
import { canSend, send, swapped } from "./rows";

const saved = savedGame<State>("thirteen", 1);
const prefs = kept("thirteen.prefs", () => ({ level: "normal" as Level, rules: DEFAULT_SETTINGS }));
const NAMES: Record<PokerKind, Word> = {
  highCard: "highCard", onePair: "onePair", twoPairs: "twoPairs", threeKind: "threeKind", straight: "straight", flush: "flush", fullHouse: "fullHouse", fourKind: "fourOfAKind", straightFlush: "straightFlush",
};
const ROWS = ["row0", "row1", "row2"] as const;

const inRows = (c: readonly Card[]): Rows => [c.slice(0, 3), c.slice(3, 8), c.slice(8)];
const rank = (c: Card) => (c >> 2) + (c < 4 ? 13 : 0);
const sorted = (cards: readonly Card[], by: "rank" | "suit"): Rows =>
  inRows([...cards].sort(by === "rank" ? (a, b) => rank(a) - rank(b) || a - b : (a, b) => (a & 3) - (b & 3) || rank(a) - rank(b)));

export default function Thirteen() {
  const { session, id, startNew } = useGame(thirteen, saved, () => prefs.get().rules, () => prefs.get().level);
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
  const { me, others, name, face } = useSeats(4);
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [stage, { W, H }] = useSize();
  const { view: v, live } = useDirector(session, hold, (e, view) => {
    if (has(e, "dealt")) sounds.deal();
    if (has(e, "placed") && !view.result) sounds.play();
  });

  // ---- Your rows, till you're done with them. For each new hand, afresh.
  const [mine, setMine] = useState<{ hand: number; rows: Rows; by: "rank" | "suit" }>(() => ({ hand: v.hand, rows: sorted(v.cards, "rank"), by: "rank" }));
  const now = mine.hand === v.hand ? mine : { hand: v.hand, rows: sorted(v.cards, "rank"), by: "rank" as const };
  const rows = v.mine?.rows ?? now.rows;
  const [picked, setPicked] = useState<readonly Card[]>([]);
  const [held, setOver] = useState<{ cards: readonly Card[]; at: Card } | null>(null); // held over a place
  const hinted = useRef({ hand: 0, at: 0 });
  const ways = useMemo(() => (v.mine ? [] : suggest(v.cards, 5)), [v.mine, v.cards]);
  // One card takes the place it's held over; several go to that row.
  const moved = (cards: readonly Card[], at: Card): Rows => (cards.length > 1 ? send(rows, cards, rows.findIndex((r) => r.includes(at))) : swapped(rows, cards[0]!, at));
  const change = (to: Rows) => {
    if (plain(to) === plain(rows)) return;
    sounds.play();
    setPicked([]);
    setMine({ ...now, rows: to.map((r, i) => (r.join() === rows[i]!.join() ? r : show(r))) as Rows });
  };
  const auto = () => {
    if (hinted.current.hand !== v.hand) hinted.current = { hand: v.hand, at: 0 };
    sounds.play();
    setPicked([]);
    setMine({ ...now, rows: ways[hinted.current.at++ % ways.length]!.rows.map(show) as Rows });
  };
  const plain = (r: Rows) => r.map((x) => [...x].sort((a, b) => a - b).join()).join("/");
  const lay = (to: Rows) => {
    sounds.play();
    setPicked([]);
    setMine({ ...now, rows: to.map(show) as Rows });
  };
  // (The others make room, and each row is named, as it would be.)
  const shown = held && !v.mine ? moved(held.cards, held.at) : rows;
  const values = shown.map(pokerValue);
  const good = inOrder(rows);
  const gift = useMemo(() => (v.settings.specials && !v.mine ? special(v.cards) : null), [v]);

  // ---- The showdown: a row at a time, then the sweeps, then the totals.
  const r = v.result;
  const END = 5;
  const [turned, setTurned] = useState({ hand: v.hand, n: r ? END : 0 });
  const open = turned.hand === v.hand ? turned.n : 0;
  useEffect(() => {
    if (!r || !live || open >= END) return;
    const quiet = open === 3 && r.guns.length === 0;
    const timer = setTimeout(() => {
      setTurned({ hand: v.hand, n: open + 1 });
      if (open < 3) sounds.flip();
      else if (open === 3 && r.guns.length) sounds.sweep();
      else if (open === 4) sounds[r.deltas[me]! > 0 ? "win" : "lose"]();
    }, (open === 0 ? 700 : quiet ? 100 : open === 4 && r.guns.length ? 1500 : 1150) * pace());
    return () => clearTimeout(timer);
  }, [r, live, open, v.hand, me]);
  const over = r !== null && open === END;
  useRecord("thirteen", over ? r : null, r?.deltas[me] ?? 0);

  // The best few by name, front row first: only the best of any one name.
  const named = [...ways.reduce((all, w) => {
    const text = w.rows.map((x) => t(NAMES[pokerKind(pokerValue(x))]));
    return all.has(text.join()) ? all : all.set(text.join(), { rows: w.rows, text });
  }, new Map<string, { rows: Rows; text: string[] }>())].slice(0, 3);
  const table = layoutTable(v, shown, W, H, picked, open);
  if (held) {
    // What the finger holds stays its own until it's let go.
    const before = layoutTable(v, rows, W, H, picked, open).cards;
    table.cards = table.cards.map((c) => (c.tap && held.cards.includes(c.card!) ? before.find((b) => b.id === c.id)! : c));
  }
  const picks = picked.length ? (
    <Quick key="send" even={table.quick} all={ROWS.map((r, i) => ({ key: r, text: t(r), off: !canSend(rows, picked, i), pick: () => change(send(rows, picked, i)) }))} />
  ) : (
    <Quick key="ways" even={table.quick} all={named.map(([key, w]) => ({ key, text: named.length > 1 ? w.text : w.text.join(" / "), on: plain(w.rows) === plain(rows), pick: () => lay(w.rows) }))} />
  );
  let status = "";
  if (over) status = v.mine?.special ? t(v.mine.special) : r.homeRun !== null ? t("sweepsAll", name(r.homeRun)) : [0, 1, 2, 3]
    .map((by) => [by, r.guns.filter((g) => g[0] === by).map((g) => (g[1] === me ? t("youToo") : name(g[1])))] as const)
    .filter(([, at]) => at.length)
    .map(([by, at]) => t(by === me ? "youSweep" : "sweptBy", name(by), at.join(t("comma")))).join(" · ");
  else if (r) status = open < 3 ? t(ROWS[Math.max(0, open - 1)]!) : "";
  else if (v.mine) status = t("waitOthers");
  else if (picked.length) status = t("sendTo");
  else if (!good) status = t("outOfOrder");
  else if (gift) status = t("haveSpecial", t(gift.kind));
  else status = t("arrange");
  // (On a small phone, in place of the words, unless those say more.)
  const asDealt = plain(rows) === plain(sorted(v.cards, now.by));
  const instead = !table.quick && !r && !v.mine && (picked.length > 0 || ((good || asDealt) && !gift)) && picks;
  const rule = (change: Partial<Settings>) => prefs.set({ rules: { ...p.rules, ...change } });

  return (
    <div className="table">
      <GameTable
        stage={stage}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.hand}
        cards={table.cards}
        size={W && Math.max(table.size, 1)}
        picked={picked}
        onPick={(c, on) => {
          sounds.pick();
          setPicked(on ? [...picked, c] : picked.filter((x) => x !== c));
        }}
        arrange={{
          over: (cards, at) => setOver(at === null ? null : { cards, at }),
          drop(cards, at) {
            setOver(null);
            if (at !== null && !v.mine) change(moved(cards, at));
          },
        }}
        flash={over && r.deltas[me]! > 0 ? { key: `w${v.hand}`, kind: "win" } : open === 4 && !!r?.guns.length && { key: `sweep${v.hand}`, text: t(r.homeRun !== null ? "homeRunCall" : "gun"), kind: "sweep" }}
        seats={others.map((s) => ({
          ...table.seats[s]!,
          face: face(s),
          name: name(s),
          points: signed(v.scores[s]! - (r && !over ? r.deltas[s]! : 0)),
          acting: !v.ready[s],
        }))}
        controls={table.controls}
        tips={[["tipLayouts", ways.length > 0]]}
        above={table.quick && picks}
        status={over ? <>
          <b className={`mine-score${r.deltas[me]! > 0 ? " up" : ""}`}>{signed(r.deltas[me]!)}</b>
          <span className="sweeps">{status}</span>
        </> : instead || status}
        tone={!v.mine && !good ? "warn" : !v.mine || over ? "mine" : undefined}
        you={
          <span className="plate">
            {t("you")} <em>{signed(v.scores[me]! - (r && !over ? r.deltas[me]! : 0))}</em>
          </span>
        }
        onMenu={() => setMenu(true)}
        buttonsClass={r ? "one" : gift ? "" : "three"}
        buttons={
          r ? (
            <NextHand session={session} wait={!over} />
          ) : (
            <>
              <button
                className="tool"
                disabled={!!v.mine}
                onClick={() => {
                  const by = now.by === "rank" ? "suit" : "rank";
                  setPicked([]);
                  setMine({ hand: v.hand, rows: sorted(v.cards, by), by });
                }}
              >
                <Icon name="sort" />
                {t("sort")}
              </button>
              <button className="tool" disabled={!!v.mine} onClick={auto}>
                <Icon name="hint" />
                {t("auto")}
              </button>
              {gift && <button onClick={() => session.play({ t: "special" })}>{t("declare")}</button>}
              <button className="gold" disabled={!!v.mine || !good} onClick={() => session.play({ t: "set", rows: rows.map(show) as Rows })}>
                {t("done")}
              </button>
            </>
          )
        }
      >
        {table.tags.map((at, i) => {
          const wrong = !v.mine && ((i > 0 && values[i]! < values[i - 1]!) || (i < 2 && values[i]! > values[i + 1]!));
          const n = r && !v.mine?.special && open > i ? r.rows[me]![i]! : null;
          return (
            <div key={i} className={`row-tag${table.side ? " side" : ""}${wrong ? " wrong" : ""}`} style={{ left: at.x, top: at.y }}>
              {(n === null || !table.terse) && t(ROWS[i]!)} <b>{t(NAMES[pokerKind(values[i]!)])}</b>
              {n !== null && <em className={n > 0 ? "up" : ""}>{signed(n)}</em>}
            </div>
          );
        })}
        {over && others.map((s) => (
          <div key={s} className={`score-tag${r.deltas[s]! > 0 ? " up" : ""}`} style={{ left: table.seats[s]!.x, top: table.foot[s] }}>
            {signed(r.deltas[s]!)}
            {v.laid![s]!.special && <small>{t(v.laid![s]!.special!)}</small>}
          </div>
        ))}
      </GameTable>
      {menu && (
        <GameMenu
          how={
            <>
              <p>{t("thow1")}</p>
              <p>{t("thow2")}</p>
              <p>{t("thow3")}</p>
              <Example name={t("highCard")} cards="AS JH 8C 6D 3S" />
              <Example name={t("onePair")} cards="9S 9D KC 7H 4C" />
              <Example name={t("twoPairs")} cards="JS JD 5C 5H AC" />
              <Example name={t("threeKind")} cards="8S 8D 8C KH 2C" />
              <Example name={t("straight")} cards="5D 6C 7H 8S 9D" />
              <Example name={t("flush")} cards="KH JH 9H 6H 3H" />
              <Example name={t("fullHouse")} cards="TS TD TC 4H 4C" />
              <Example name={t("fourOfAKind")} cards="7S 7D 7C 7H QC" />
              <Example name={t("straightFlush")} cards="5S 6S 7S 8S 9S" />
              <p>{t("thow4")}</p>
              <p>{t("thow5")}</p>
            </>
          }
          level={p.level}
          onLevel={(level) => prefs.set({ level })}
          rules={<ThirteenRules value={p.rules} onChange={rule} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
