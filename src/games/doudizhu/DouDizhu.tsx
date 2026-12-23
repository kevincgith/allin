import type { Card } from "@allin/shared/cards/card";
import { BOTS, ideas, type Level } from "@allin/shared/games/doudizhu/bots";
import { DEFAULT_SETTINGS, doudizhu, type Event, legalHands, type Move, reading, stake, type State, type View } from "@allin/shared/games/doudizhu/game";
import { byPower, count, type Kind, readings } from "@allin/shared/games/doudizhu/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWords, type Word } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, savedGame, settings } from "../../settings";
import { useDirector } from "../../table/director";
import { Counter } from "../../table/Counter";
import { GameTable } from "../../table/GameTable";
import { sounds } from "../../table/sound";
import { tidy } from "../../table/tidy";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { Example } from "../../ui/Example";
import { GameMenu, OnOff } from "../../ui/GameMenu";
import { ME, PLAYERS, signed } from "../../ui/players";
import { Result } from "../../ui/Result";
import { Crown, Icon } from "../../ui/ui";
import { layoutTable } from "./layout";

const saved = savedGame<State>("doudizhu", 1);
const prefs = kept("doudizhu.prefs", () => ({ level: "normal" as Level, autoPass: false, counter: true, rules: DEFAULT_SETTINGS }));
const NAMES: Record<Kind, Word> = {
  single: "single", pair: "pair", triple: "triple", tripleOne: "tripleOne", triplePair: "triplePair", straight: "dStraight", pairs: "pairs",
  plane: "plane", planeOnes: "planeOnes", planePairs: "planePairs", fourOnes: "fourOnes", fourPairs: "fourPairs", bomb: "bomb", rocket: "rocket",
};

// Each rank's name, 3 first, and how many of it there are.
const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
const BIG: readonly Kind[] = ["bomb", "rocket", "plane", "planeOnes", "planePairs", "straight", "pairs"];

export default function DouDizhu() {
  const { session, id, startNew } = useGame(doudizhu, saved, () => prefs.get().rules, () => BOTS[prefs.get().level]);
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
    if (has(e, "dealt") || has(e, "redealt")) sounds.deal();
    const played = e.find((x) => x.t === "played");
    if (played) sounds[played.bomb ? "bomb" : "play"]();
    if (has(e, "passed") || has(e, "bid")) sounds.pass();
    if (view.result) sounds[view.result.deltas[ME]! > 0 ? "win" : "lose"]();
    else if (view.turn === ME) sounds.turn();
  });

  const bidding = v.landlord === null;
  const mine = live && !v.result && v.turn === ME;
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
  useEffect(() => {
    if (!stuck || !p.autoPass) return;
    const timer = setTimeout(() => session.play({ t: "pass" }), 600);
    return () => clearTimeout(timer);
  }, [stuck, p.autoPass, session]);

  const name = (s: number) => t(PLAYERS[s]!.name);
  let status = "";
  if (v.result) status = "";
  else if (!mine) status = v.turn === ME ? "" : t("thinking", name(v.turn));
  else if (bidding) status = v.bid ? t("bidMore", v.bid) : t("bidPrompt");
  else if (chosen.length) status = hand ? t(NAMES[hand.kind]) : t(readings(chosen).length ? "noBeat" : "notAHand");
  else if (v.turns.length === 0) status = t("yourLead");
  else status = !v.top ? t("yourLead") : t(stuck ? "nothingBeats" : "beatThis");

  const table = layoutTable(v, W, H, chosen);
  const passed = new Set(v.passes ? v.turns.slice(-v.passes).map((x) => x.seat) : []);
  for (const e of events) if (e.t === "passed") passed.add(e.seat);
  const bidCall = (s: number) => bidding && v.bids[s] !== null && (v.bids[s] === 0 ? t("noBid") : t("points", v.bids[s]!));
  const r = v.result;

  // The last play, cheered if it's a big one.
  const last = v.turns.findLastIndex((x) => x.cards);
  const kind = last < v.round ? null : readings(v.turns[last]!.cards!)[0]!.kind;
  const flash = kind && BIG.includes(kind) ? { key: `${v.deal}-${last}`, text: t(NAMES[kind]), big: kind === "bomb" || kind === "rocket" } : null;
  const gone = count([...v.cards, ...v.turns.flatMap((x) => x.cards ?? [])]);
  const left = [...RANKS, t("smallJoker"), t("bigJoker")].map((name, i) => [name, (i > 12 ? 1 : 4) - gone[i]!] as const).reverse();

  return (
    <div className="table">
      <GameTable
        stage={stage}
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
        above={p.counter && H >= 560 && !bidding && <Counter left={left} />}
        seats={[1, 2].map((s) => ({
          ...table.seats[s]!,
          face: PLAYERS[s]!.face,
          name: name(s),
          points: signed(v.scores[s]!),
          count: v.counts[s]!,
          few: v.counts[s]! <= 2,
          acting: !r && v.turn === s,
          tag: v.landlord === s && <Crown />,
          call: bidCall(s) || (passed.has(s) && t("pass")),
        }))}
        controls={table.controls}
        status={status}
        tone={mine ? "mine" : undefined}
        you={
          <span className="plate">
            {v.landlord === ME && <Crown />} {t("you")} <em>{signed(v.scores[ME]!)}</em>
          </span>
        }
        onMenu={() => setMenu(true)}
        buttonsClass={bidding ? "bids" : ""}
        buttons={
          bidding ? (
            <>
              <button disabled={!mine} onClick={() => act({ t: "bid", n: 0 })}>{t("noBid")}</button>
              {([1, 2, 3] as const).map((n) => (
                <button key={n} className="gold" disabled={!mine || n <= v.bid} onClick={() => act({ t: "bid", n })}>
                  {t("points", n)}
                </button>
              ))}
            </>
          ) : (
            <>
              <button className="tool" disabled={!chosen.length} onClick={() => setPicked([])}>
                <Icon name="close" />
                {t("clear")}
              </button>
              <button className="tool" disabled={!mine || legal.length === 0} onClick={hint}>
                <Icon name="hint" />
                {t("hint")}
              </button>
              <button className={stuck ? "urge" : ""} disabled={!mine || !v.top} onClick={() => act({ t: "pass" })}>{t("pass")}</button>
              <button className="gold" disabled={!ready} onClick={() => act({ t: "play", cards: chosen })}>{t("playCards")}</button>
            </>
          )
        }
      >
        {!bidding && (
          <div className="felt-note" style={{ left: table.note.x, top: table.note.y }}>
            {t("stake")} <b>{stake(v)}</b>
          </div>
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
          onNext={() => session.nextHand()}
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
          rules={<OnOff label={t("springRule")} note={t("springNote")} value={p.rules.spring} onChange={(spring) => prefs.set({ rules: { spring } })} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}
