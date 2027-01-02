import type { Card } from "@allin/shared/cards/card";
import { ideas, type Level } from "@allin/shared/games/doudizhu/bots";
import { DEFAULT_SETTINGS, doudizhu, type Event, legalHands, type Move, reading, stake, type State, type View } from "@allin/shared/games/doudizhu/game";
import { byPower, count, type Kind, readings } from "@allin/shared/games/doudizhu/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWords, type Word } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, savedGame, settings } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { Counter } from "../../table/Counter";
import { roomAbove } from "../../table/room";
import { Mark } from "../../table/Felt";
import type { EffectName } from "../../table/Effects";
import { GameTable } from "../../table/GameTable";
import { sounds } from "../../table/sound";
import { tidy } from "../../table/tidy";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { Example } from "../../ui/Example";
import { Quick } from "../../ui/Quick";
import { GameMenu } from "../../ui/GameMenu";
import { signed } from "../../ui/players";
import { useSeats } from "../../ui/seats";
import { Result } from "../../ui/Result";
import { Suit } from "../../ui/Suit";
import { Crown, Icon, OnOff } from "../../ui/ui";
import { DouDizhuRules } from "../rules";
import { layoutTable } from "./layout";

const saved = savedGame<State>("doudizhu", 1);
const prefs = kept("doudizhu.prefs", () => ({ level: "normal" as Level, autoPass: false, counter: true, rules: DEFAULT_SETTINGS }));
const NAMES: Record<Kind, Word> = {
  single: "single", pair: "pair", triple: "triple", tripleOne: "tripleOne", triplePair: "triplePair", straight: "dStraight", pairs: "pairs",
  plane: "plane", planeOnes: "planeOnes", planePairs: "planePairs", fourOnes: "fourOnes", fourPairs: "fourPairs", bomb: "bomb", rocket: "rocket",
};

// Each rank's name, 3 first, and how many of it there are.
const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
// The kinds offered by name.
const PICKS: readonly Kind[] = ["pair", "tripleOne", "triplePair", "straight", "pairs", "plane", "planeOnes", "planePairs", "bomb", "rocket"];
const EFFECTS: Partial<Record<Kind, EffectName>> = { bomb: "bomb", rocket: "rocket", plane: "plane", planeOnes: "plane", planePairs: "plane" };
const BIG: readonly Kind[] = ["bomb", "rocket", "plane", "planeOnes", "planePairs", "straight", "pairs"];

export default function DouDizhu() {
  const { session, id, startNew } = useGame(doudizhu, saved, () => prefs.get().rules, () => prefs.get().level);
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
  const { me, others, name, face } = useSeats(3);
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState<Card[]>([]);
  const hinted = useRef(-1);
  const [stage, { W, H }] = useSize();
  const { view: v, events, live } = useDirector(session, hold, (e, view) => {
    if (has(e, "dealt") || has(e, "redealt")) sounds.deal();
    const played = e.find((x) => x.t === "played");
    if (played) sounds[played.bomb ? "bomb" : "play"]();
    if (has(e, "passed") || has(e, "bid")) sounds.pass();
    if (view.result) sounds[view.result.deltas[me]! > 0 ? "win" : "lose"]();
    else if (view.turn === me) sounds.turn();
  });

  const bidding = v.landlord === null;
  const mine = live && !v.result && v.turn === me;
  const chosen = useMemo(() => picked.filter((c) => v.cards.includes(c)), [picked, v.cards]);
  const legal = useMemo(() => (mine && !bidding ? legalHands(v.top, v.cards) : []), [mine, bidding, v]);
  const hand = reading(v.top, chosen);
  const ready = mine && !bidding && hand !== null;
  const stuck = mine && !bidding && v.top !== null && legal.length === 0;
  const act = (move: Move) => {
    session.play(move);
    setPicked([]);
    hinted.current = -1;
  };
  const hint = () => {
    const good = ideas(v).flatMap((i) => (i.move.t === "play" ? [i.move.cards] : []));
    hinted.current = (hinted.current + 1) % Math.min(good.length, 6);
    setPicked(good[hinted.current]!);
  };
  const kinds = PICKS.filter((k) => legal.some((h) => h.kind === k));
  const pick = (kind: Kind) => {
    const all = [...ideas(v).flatMap((i) => (i.move.t === "play" ? [i.move.cards] : [])), ...legal.filter((h) => h.kind === kind).map((h) => h.cards)].filter((c) => reading(v.top, c)?.kind === kind);
    const same = (c: readonly Card[]) => c.length === chosen.length && c.every((x) => chosen.includes(x));
    sounds.pick();
    setPicked(all[(all.findLastIndex(same) + 1) % all.length]!);
  };
  useEffect(() => {
    if (!stuck || !p.autoPass) return;
    const timer = setTimeout(() => session.play({ t: "pass" }), 600);
    return () => clearTimeout(timer);
  }, [stuck, p.autoPass, session]);

  let status = "";
  if (v.result) status = "";
  else if (!mine) status = v.turn === me ? "" : t("thinking", name(v.turn));
  else if (bidding) status = v.bid ? t("bidMore", v.bid) : t("bidPrompt");
  else if (chosen.length) status = hand ? t(NAMES[hand.kind]) : t(readings(chosen).length ? "noBeat" : "notAHand");
  else if (v.turns.length === 0) status = t("yourLead");
  else status = !v.top ? t("yourLead") : t(stuck ? "nothingBeats" : "beatThis", name(v.top.seat));

  const room = roomAbove(H, p.counter);
  const picks = kinds.length > 0 && <Quick all={kinds.map((k) => ({ key: k, text: t(NAMES[k]), on: hand?.kind === k, pick: () => pick(k) }))} />;
  // (On a small phone, in place of the words, unless those say more.)
  const instead = mine && !room.quick && (!chosen.length || (hand && kinds.includes(hand.kind))) && picks;
  const table = layoutTable(v, W, H, chosen, room.lift);
  const passed = new Set(v.passes ? v.turns.slice(-v.passes).map((x) => x.seat) : []);
  for (const e of events) if (e.t === "passed") passed.add(e.seat);
  const bidCall = (s: number) => bidding && v.bids[s] !== null && (v.bids[s] === 0 ? t("noBid") : t("points", v.bids[s]!));
  const r = v.result;

  // The last play, cheered if it's a big one.
  const last = v.turns.findLastIndex((x) => x.cards);
  const kind = last < v.round ? null : readings(v.turns[last]!.cards!)[0]!.kind;
  const flash = r && r.deltas[me]! > 0 ? { key: `w${v.deal}`, kind: "win" as const, wait: 500 }
    : kind && BIG.includes(kind) && { key: `${v.deal}-${last}`, by: v.turns[last]!.seat, text: t(NAMES[kind]), kind: kind === "bomb" || kind === "rocket" ? "bomb" as const : "call" as const, art: EFFECTS[kind] };
  useRecord("doudizhu", r, r?.deltas[me] ?? 0);
  const gone = count([...v.cards, ...v.turns.flatMap((x) => x.cards ?? [])]);
  const left = [...RANKS, t("smallJoker"), t("bigJoker")].map((name, i) => [name, (i > 12 ? 1 : 4) - gone[i]!] as const).reverse();

  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={live && v.result?.deltas}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.deal}
        cards={table.cards}
        size={W && table.size}
        picked={chosen}
        onPick={(c, on) => {
          sounds.pick();
          setPicked((was) => (on ? [...was.filter((x) => x !== c), c] : was.filter((x) => x !== c)));
        }}
        onSwept={() => mine && !bidding && setPicked((was) => tidy(was, (c) => legalHands(v.top, c).filter((h) => !h.kind.startsWith("four")), v.top?.cards.length ?? 0))}
        flash={flash}
        turn={live && !v.result ? v.turn : null}
        turnKey={`${v.deal}-${v.turns.length}-${v.bids.join()}`}
        printed={<Mark {...table.mark} />}
        compass={table.compass && { ...table.compass, sides: [0, 1, 2].map((s) => [0, 1, 3][(s - me + 3) % 3]!), idle: <Suit suit="S" /> }}
        tips={[
          ["tipBid", mine && bidding],
          ["tipSlide", mine && !bidding && !stuck],
          ["tipKinds", mine && kinds.length > 0],
        ]}
        above={!bidding && (
          <>
            {room.counter && <Counter left={left} />}
            {room.quick && picks}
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
          tag: v.landlord === s && <Crown />,
          call: bidCall(s) || (passed.has(s) && t("pass")),
        }))}
        controls={table.controls}
        status={instead || status}
        tone={mine ? "mine" : undefined}
        you={
          <span className="plate">
            {v.landlord === me && <Crown />} {t("you")} <em>{signed(v.scores[me]!)}</em>
          </span>
        }
        onMenu={() => setMenu(true)}
        tool={chosen.length > 0 && <button className="round" onClick={() => setPicked([])} aria-label={t("clear")}><Icon name="close" /></button>}
        away={!mine}
        buttonsClass={bidding ? "bids" : v.result ? "" : "stay"}
        buttons={
          bidding ? (
            <>
              <button className="no" disabled={!mine} onClick={() => act({ t: "bid", n: 0 })}>{t("noBid")}</button>
              {([1, 2, 3] as const).map((n) => (
                <button key={n} className="gold" disabled={!mine || n <= v.bid} onClick={() => act({ t: "bid", n })}>
                  {t("points", n)}
                </button>
              ))}
            </>
          ) : (
            <>
              {(v.top || !mine) && <button className={`no${stuck ? " urge" : ""}`} disabled={!mine || !v.top} onClick={() => act({ t: "pass" })}><Icon name="close" />{t("pass")}</button>}
              {!stuck && <button disabled={!mine || legal.length === 0} onClick={hint}><Icon name="hint" />{t("hint")}</button>}
              {!stuck && <button className="gold" disabled={!ready} onClick={() => act({ t: "play", cards: chosen })}><Icon name="up" />{t("playCards")}</button>}
            </>
          )
        }
      >
        {!bidding && (
          <div className="felt-note" style={{ left: table.note.x, top: table.note.y }}>
            {t("stake")} <b>{stake(v)}</b>
          </div>
        )}
        {table.top && (
          <div key={`own${v.deal}-${table.top.turn}`} className="hand-tag owner" style={{ left: table.top.x, top: table.top.foot }}>{name(table.top.seat)}</div>
        )}
      </GameTable>
      {r && live && (
        <Result
          title={t(r.landlordWon ? "landlordWins" : "peasantsWin")}
          about={[t("bidOf", v.bid), ...(v.bombs ? [t("bombsCount", v.bombs)] : []), ...(r.spring ? [t("spring")] : [])].join(" · ")}
          rows={[0, 1, 2].map((s) => ({
            seat: s,
            note: t(s === v.landlord ? "landlord" : "peasant"),
            cards: [...v.shown![s]!].sort(byPower),
            points: r.deltas[s]!,
            total: v.scores[s]!,
            won: r.deltas[s]! > 0,
          }))}
          session={session}
        />
      )}
      {menu && (
        <GameMenu
          how={
            <>
              <p>{t("dhow1")}</p>
              <p>{t("dhow2")}</p>
              <p>{t("dhow3")}</p>
              <p>{t("dhow4")}</p>
              <Example name={t("tripleOne")} cards="8D 8C 8H 4S" />
              <Example name={t("triplePair")} cards="8D 8C 8H 4S 4D" />
              <Example name={t("dStraight")} cards="5D 6C 7H 8S 9D" />
              <Example name={t("pairs")} cards="6D 6C 7H 7S 8D 8C" />
              <Example name={t("plane")} cards="9D 9C 9H TD TC TH" />
              <Example name={t("planeOnes")} cards="9D 9C 9H TD TC TH 3S 5D" />
              <Example name={t("fourOnes")} cards="7D 7C 7H 7S 3D 9C" />
              <Example name={t("bomb")} cards="KD KC KH KS" />
              <Example name={t("rocket")} cards="BJ RJ" />
              <p>{t("dhow5")}</p>
              <p>{t("dhow6")}</p>
            </>
          }
          level={p.level}
          onLevel={(level) => prefs.set({ level })}
          extra={
            <>
              <OnOff label={t("counter")} note={t("counterNote")} value={p.counter} onChange={(counter) => prefs.set({ counter })} />
              <OnOff label={t("autoPass")} note={t("autoPassNote")} value={p.autoPass} onChange={(autoPass) => prefs.set({ autoPass })} />
            </>
          }
          rules={<DouDizhuRules value={p.rules} onChange={(r) => prefs.set({ rules: { ...p.rules, ...r } })} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
