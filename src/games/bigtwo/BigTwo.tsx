import type { Card } from "@allin/shared/cards/card";
import { BOTS, ideas } from "@allin/shared/games/bigtwo/bots";
import { bigTwo, type Event, fallsShort, legalHands, type Settings, type View, whyNot } from "@allin/shared/games/bigtwo/game";
import { byValue, classify } from "@allin/shared/games/bigtwo/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { CardFace } from "../../cards/PlayingCard";
import { useWords, type Word } from "../../i18n";
import { secureRandom } from "../../lib";
import { LocalSession } from "../../session/LocalSession";
import { CardLayer } from "../../table/CardLayer";
import { useDirector } from "../../table/director";
import { sounds } from "../../table/sound";
import { useSize } from "../../table/useSize";
import { Avatar, type Face } from "../../ui/Avatar";
import { Icon, Sheet } from "../../ui/ui";
import { layoutTable } from "./layout";
import { Menu } from "./Menu";
import { currentPrefs, loadGame, type Prefs, saveGame, savePrefs, SPEEDS } from "./prefs";
import "./bigtwo.css";

const ME = 0;
const PLAYERS: { name: Word; face: Face }[] = [
  { name: "you", face: "king" },
  { name: "fai", face: "jack" },
  { name: "mei", face: "queen" },
  { name: "ling", face: "lady" },
];

const has = (events: Event[], t: Event["t"]) => events.some((e) => e.t === t);
// How long each thing is shown before the next, and how long a bot takes.
const showFor = (events: Event[]) => (has(events, "dealt") ? 1000 : has(events, "trick") ? 560 : has(events, "played") ? 440 : 300);
const thinkFor = (events: Event[]) => (has(events, "dealt") ? 1700 : has(events, "trick") ? 1150 : 850);

const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace("-", "\u2212"));

function newSession(rules: Settings, fresh: boolean) {
  const state = (fresh ? null : loadGame()) ?? bigTwo.start(rules, secureRandom).state;
  saveGame(state);
  return new LocalSession({
    rules: bigTwo,
    state,
    seat: ME,
    bot: () => BOTS[currentPrefs().level],
    pause: (events) => thinkFor(events) * SPEEDS[currentPrefs().speed] || 350,
    random: secureRandom,
    onChange: saveGame,
  });
}

type Game = ReturnType<typeof newSession>;

export default function BigTwo() {
  const [prefs, setPrefs] = useState(currentPrefs);
  const [{ session, id }, setGame] = useState(() => ({ session: newSession(prefs.rules, false), id: 0 }));
  const change = (p: Prefs) => {
    setPrefs(p);
    savePrefs(p);
  };
  const startNew = () => setGame({ session: newSession(prefs.rules, true), id: id + 1 });
  return <BigTwoTable key={id} session={session} prefs={prefs} onPrefs={change} onNewGame={startNew} />;
}

function BigTwoTable({ session, prefs, onPrefs, onNewGame }: { session: Game; prefs: Prefs; onPrefs: (p: Prefs) => void; onNewGame: () => void }) {
  const t = useWords();
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState<Card[]>([]);
  const hinted = useRef(-1);
  const [stage, { W, H }] = useSize();

  useEffect(() => session.run(), [session]);

  const pace = SPEEDS[prefs.speed];
  const { view: v, events, live } = useDirector(
    session,
    (e) => showFor(e) * pace,
    (e, view) => {
      if (!prefs.sound) return;
      if (has(e, "dealt")) sounds.deal();
      if (has(e, "played")) sounds.play();
      if (has(e, "passed")) sounds.pass();
      if (view.result) sounds[view.result.winner === ME ? "win" : "lose"]();
      else if (view.turn === ME) sounds.turn();
    },
  );

  // ---- Your move
  const mine = live && !v.result && v.turn === ME;
  const chosen = useMemo(() => picked.filter((c) => v.cards.includes(c)), [picked, v.cards]);
  const legal = useMemo(() => (mine ? legalHands(v, v.cards) : []), [mine, v]);
  const hand = classify(chosen, v.settings);
  const wrong = chosen.length === 0 ? null : hand ? whyNot(v, hand) : "notAHand";
  const ready = mine && hand !== null && wrong === null;

  const play = () => {
    if (!ready) return;
    session.play({ t: "play", cards: chosen });
    setPicked([]);
    hinted.current = -1;
  };
  const pass = () => {
    session.play({ t: "pass" });
    setPicked([]);
    hinted.current = -1;
  };
  // Each tap shows the next best idea.
  const hint = () => {
    const good = ideas(v).flatMap((i) => (i.move.t === "play" ? [i.move.cards] : []));
    if (!good.length) return;
    hinted.current = (hinted.current + 1) % Math.min(good.length, 6);
    setPicked(good[hinted.current]!);
  };
  const autoPass = prefs.autoPass && mine && v.top !== null && legal.length === 0;
  useEffect(() => {
    if (!autoPass) return;
    const timer = setTimeout(() => session.play({ t: "pass" }), 600);
    return () => clearTimeout(timer);
  }, [autoPass, session]);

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
  else status = t(v.mustPlay !== null ? "leadThree" : !v.top ? "yourLead" : legal.length ? "beatThis" : "nothingBeats");

  const table = W > 0 ? layoutTable(v, W, H, chosen, prefs.sort, v.turns.length === 0) : null;
  const passing = events.find((e) => e.t === "passed");

  return (
    <div className="table bigtwo">
      <div className="stage" ref={stage}>
        <a className="round corner-left" href="#/" aria-label={t("lobby")}>
          <Icon name="back" />
        </a>
        <button className="round corner-right" onClick={() => setMenu(true)} aria-label={t("menu")}>
          <Icon name="menu" />
        </button>
        {table && (
          <>
            <CardLayer
              key={v.hand}
              cards={table.cards}
              size={table.size}
              ms={pace === 0 ? 0 : 420 * Math.min(1.2, pace)}
              picked={chosen}
              onPick={(c, on) => {
                if (prefs.sound) sounds.pick();
                setPicked((p) => (on ? [...p.filter((x) => x !== c), c] : p.filter((x) => x !== c)));
              }}
            />
            {PLAYERS.map(({ name, face }, s) =>
              s === ME ? null : (
                <div key={name} className={`seat${!v.result && v.turn === s ? " acting" : ""}`} style={{ left: table.seats[s]!.x, top: table.seats[s]!.y }}>
                  <Avatar face={face} />
                  <b className={`count${v.counts[s]! <= 2 ? " few" : ""}`}>{v.counts[s]}</b>
                  <span className="plate">
                    {t(name)} <em>{signed(v.scores[s]!)}</em>
                  </span>
                  {(v.passed[s] || (passing && passing.seat === s)) && <span className="call">{t("pass")}</span>}
                </div>
              ),
            )}
            <div className="controls" style={{ top: table.controls }}>
              <div className={`status${warn ? " warn" : ""}${mine ? " mine" : ""}`}>
                <span className="plate">
                  {t("you")} <em>{signed(v.scores[ME]!)}</em>
                </span>
                <span>{status}</span>
              </div>
              <div className="buttons">
                <button className="tool" onClick={() => onPrefs({ ...prefs, sort: prefs.sort === "rank" ? "suit" : "rank" })}>
                  <Icon name="sort" />
                  {t("sort")}
                </button>
                <button className="tool" disabled={!mine || legal.length === 0} onClick={hint}>
                  <Icon name="hint" />
                  {t("hint")}
                </button>
                <button className={`pass${mine && v.top && legal.length === 0 ? " urge" : ""}`} disabled={!mine || !v.top} onClick={pass}>
                  {t("pass")}
                </button>
                <button className="gold" disabled={!ready} onClick={play}>
                  {t("playCards")}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      {v.result && live && <ResultSheet v={v} onNext={() => session.nextHand()} />}
      {menu && <Menu prefs={prefs} onChange={onPrefs} onNewGame={onNewGame} onClose={() => setMenu(false)} />}
    </div>
  );
}

function ResultSheet({ v, onNext }: { v: View; onNext: () => void }) {
  const t = useWords();
  const r = v.result!;
  const order = [...PLAYERS.keys()].sort((a, b) => r.deltas[b]! - r.deltas[a]!);
  return (
    <div className="result">
      <Sheet
        title={r.winner === ME ? t("youWin") : t("wins", t(PLAYERS[r.winner]!.name))}
        foot={
          <button className="gold" onClick={onNext}>
            {t("nextHand")}
          </button>
        }
      >
        {order.map((s) => (
          <div key={s} className={`score-row${s === r.winner ? " won" : ""}`}>
            <Avatar face={PLAYERS[s]!.face} />
            <div className="who">
              <b>{t(PLAYERS[s]!.name)}</b>
              <small>{r.paidFor === s ? t("paidForAll") : s === r.winner ? t("out") : t("cardsLeft", r.left[s]!)}</small>
            </div>
            <div className="mini">
              {[...v.shown![s]!].sort(byValue).map((c) => (
                <CardFace key={c} card={c} />
              ))}
            </div>
            <div className="points">
              <b className={r.deltas[s]! > 0 ? "up" : ""}>{signed(r.deltas[s]!)}</b>
              <small>
                {t("total")} {signed(v.scores[s]!)}
              </small>
            </div>
          </div>
        ))}
      </Sheet>
    </div>
  );
}
