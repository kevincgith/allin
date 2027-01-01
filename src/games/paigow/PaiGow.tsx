import { chances } from "@allin/shared/games/paigow/bots";
import { type Event, firstDealt, type Move, paigow, STAKES, type State, type View } from "@allin/shared/games/paigow/game";
import { type Pair, splitOf, splits, strength, worth } from "@allin/shared/games/paigow/hands";
import type { Tile } from "@allin/shared/games/paigow/tiles";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { TILE_SET } from "../../cards/sets";
import { useWords } from "../../i18n";
import { useOnline } from "../../online/context";
import type { Session } from "../../session/session";
import { kept, pace, savedGame, settings, wallet } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { GameTable } from "../../table/GameTable";
import { NextHand } from "../../table/NextHand";
import { Peel } from "../../table/Peel";
import { sounds } from "../../table/sound";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { amount, signedAmount } from "../../ui/amount";
import { Bet, Chip, Flights } from "../../ui/Chips";
import { Count } from "../../ui/Count";
import { GameMenu, type Level } from "../../ui/GameMenu";
import { Quick } from "../../ui/Quick";
import { useSeats } from "../../ui/seats";
import { Icon, Sheet } from "../../ui/ui";
import { PaiGowRules } from "../rules";
import { Dice, Wall } from "./Furniture";
import { layoutTable, OPEN } from "./layout";
import { Lesson } from "./Lesson";
import { nameOf } from "./names";
import { Ranks } from "./Ranks";

const saved = savedGame<State>("paigow", 1);
const prefs = kept("paigow.prefs", () => ({ level: "normal" as Level, rules: { small: false, base: 20 }, taught: false }));

// The first time, the lesson; after that it's in the menu. (Not at an online
// table: the others are waiting.)
export default function PaiGow() {
  const { taught } = prefs.use();
  const online = useOnline();
  const [again, setAgain] = useState(false);
  if (again || (!taught && !online)) return <Lesson onDone={() => { prefs.set({ taught: true }); setAgain(false); }} />;
  return <Game onLesson={() => setAgain(true)} />;
}

function Game({ onLesson }: { onLesson: () => void }) {
  const { session, id, startNew } = useGame(paigow, saved, () => ({ ...prefs.get().rules, chips: wallet.get().chips }), () => prefs.get().level);
  return <Table key={id} session={session} onNewGame={startNew} onLesson={onLesson} />;
}

function Table({ session, onNewGame, onLesson }: { session: Session<View, Move, Event>; onNewGame: () => void; onLesson: () => void }) {
  const t = useWords();
  const { me, others, name, face } = useSeats(4);
  const p = prefs.use();
  settings.use();
  const [panel, setPanel] = useState<"menu" | "ranks" | null>(null);
  const [stage, { W, H }] = useSize();
  const [rolled, setRolled] = useState(0); // the hand whose dice were thrown while you watched
  const [rolling, setRolling] = useState(false); // and the tiles not all out yet
  const { view: v, live } = useDirector(session, hold, (e, view) => {
    if (has(e, "dealt")) sounds.tiles(3, 0.09);
    if (has(e, "ready")) sounds.chips();
    if (has(e, "placed") && !has(e, "over")) sounds.tile();
    if (has(e, "rolled")) {
      setRolled(view.hand);
      sounds.dice();
      setTimeout(() => sounds.tiles(4), 1150 * pace());
      setRolling(true);
      setTimeout(() => setRolling(false), 2250 * pace());
    }
  });
  const fresh = rolled === v.hand;
  const { small } = v.settings;

  // ---- Your four tiles, till you're done with them. For each hand, afresh.
  const [own, setOwn] = useState<{ hand: number; tiles: readonly Tile[]; hint: string | null }>({ hand: 0, tiles: [], hint: null });
  const now = own.hand === v.hand && own.tiles.length === v.tiles.length ? own : { hand: v.hand, tiles: v.tiles, hint: null };
  const order = v.mine ? [...v.mine.low, ...v.mine.high] : now.tiles;
  const [picked, setPicked] = useState<readonly Tile[]>([]);
  const [held, setHeld] = useState<{ tile: Tile; at: Tile } | null>(null);
  const setting = v.phase === "set" && !v.mine;
  const swap = (a: Tile, b: Tile) => order.map((x) => (x === a ? b : x === b ? a : x));
  const lay = (to: readonly Tile[], hint: string | null = null) => {
    sounds.tile();
    setPicked([]);
    setOwn({ hand: v.hand, tiles: to, hint });
  };
  const tap = (c: Tile) => {
    const first = picked[0];
    if (first === undefined) {
      sounds.pick();
      return setPicked([c]);
    }
    if (first === c) return setPicked([]);
    // (Two of one hand change nothing: the second is picked instead.)
    if (Math.floor(order.indexOf(first) / 2) === Math.floor(order.indexOf(c) / 2)) return setPicked([c]);
    lay(swap(first, c));
  };
  const shown = held && setting ? swap(held.tile, held.at) : order;
  const pairs = (small ? [[shown[0], shown[1]]] : [[shown[0], shown[1]], [shown[2], shown[3]]]) as unknown as Pair[];
  const there = v.phase !== "stake" && v.tiles.length > 0;
  // Which is the high hand is never a mistake to make: it's named as it falls.
  const highAt = small ? 0 : there && strength(...pairs[0]!) > strength(...pairs[1]!) ? 0 : 1;
  const ways = useMemo(() => {
    if (v.phase !== "set" || v.tiles.length !== 4) return [];
    const all = splits(v.tiles).map((s) => ({ s, text: [nameOf(s.low, t), nameOf(s.high, t)] as const }));
    return all.filter((x, i) => all.findIndex((y) => y.text.join() === x.text.join()) === i);
  }, [v.phase, v.tiles, t]);

  // ---- The showdown: the players' hands, the banker's, then the chips.
  const r = v.result;
  const over = r !== null;
  const [turned, setTurned] = useState<{ hand: number; n: number }>({ hand: v.hand, n: over ? OPEN.paid : OPEN.none });
  const open = turned.hand === v.hand ? turned.n : OPEN.none;
  const turn = (n: number) => setTurned({ hand: v.hand, n });
  useEffect(() => {
    if (!r || open === OPEN.paid || (small ? open === OPEN.none : !live)) return;
    const quick = open === OPEN.none || (v.banker === me && open === OPEN.players);
    const timer = setTimeout(() => {
      turn(open + 1);
      if (open + 1 === OPEN.players || open + 1 === OPEN.banker) sounds.tiles(open + 1 === OPEN.players ? 3 : 2, 0.07);
      else if (open + 1 === OPEN.paid) {
        sounds.chips();
        sounds[r.deltas[me]! > 0 ? "win" : r.deltas[me]! < 0 ? "lose" : "turn"]();
      }
    }, (quick ? 350 : open === OPEN.banker ? 1300 : 1100) * pace());
    return () => clearTimeout(timer);
  });
  const paid = over && open === OPEN.paid;
  const [liftedIn, setLiftedIn] = useState(0); // the hand whose last tile is being peeked at
  useRecord("paigow", paid ? r : null, r?.deltas[me] ?? 0);

  const table = layoutTable(v, there ? shown : [], W, H, open, picked, fresh ? pace() : null);
  if (held && setting) {
    // What the finger holds stays its own until it's let go.
    const before = layoutTable(v, order, W, H, open, picked).cards;
    table.cards = table.cards.map((c) => (c.card === held.tile ? before.find((b) => b.id === c.id)! : c));
  }
  const base = v.settings.base;
  const bank = (s: number) => v.chips[s]! - (r && !paid ? r.deltas[s]! : 0);
  const chips = (s: number) => <Count n={bank(s)} />;
  const seen = (s: number) => over && open >= (s === v.banker ? OPEN.banker : OPEN.players);
  const handsOf = (s: number): Pair[] => (small ? [v.hands![s] as unknown as Pair] : [v.sets![s]!.low, v.sets![s]!.high]);
  // How each of a player's hands did, once the banker's is seen.
  const did = (s: number, i: number): string => (!over || open < OPEN.banker || s === v.banker ? "" : strength(...handsOf(s)[i]!) > strength(...handsOf(v.banker)[i]!) ? " good" : " beaten");
  const seatAt = (s: number) => (s === me ? { x: table.mine.x, y: table.mine.y } : table.seats[s]!);
  const flights = paid ? r.deltas.flatMap((n, s) => (s === v.banker || n === 0 ? [] : n < 0 ? [{ from: seatAt(s), to: seatAt(v.banker) }] : [{ from: seatAt(v.banker), to: seatAt(s), wait: 450 }])) : [];

  const staking = v.phase === "stake" && v.banker !== me && !v.ready[me];
  const current = there && !small ? [pairs[1 - highAt]!, pairs[highAt]!].map((x) => nameOf(x, t)).join() : "";
  const picks = <Quick key="ways" even={table.quick} all={ways.map(({ s, text }) => ({ key: text.join(), text: table.quick ? text : [nameOf(s.low, t, true), nameOf(s.high, t, true)].join(" / "), on: text.join() === current, pick: () => lay([...s.low, ...s.high]) }))} />;
  const hint = () => {
    const best = chances(v.tiles, v.banker === me)[0]!;
    lay([...best.split.low, ...best.split.high], t("splitOdds", Math.round(best.win * 100), Math.round((1 - best.win - best.lose) * 100)));
  };
  let status: ReactNode = "";
  if (paid) {
    const n = r.wins[me]!;
    status = <><b className={`mine-score${r.deltas[me]! > 0 ? " up" : ""}`}><Count n={r.deltas[me]!} from={0} signed /></b><span className="sweeps">{v.banker === me || small ? "" : t(n > 0 ? "wonBoth" : n < 0 ? "lostBoth" : "oneEach")}</span></>;
  } else if (rolling && v.dice) status = t("dealtFirst", v.dice.reduce((a, b) => a + b, 0), firstDealt(v.banker, v.dice) === me ? t("you") : name(firstDealt(v.banker, v.dice)));
  else if (over) status = small && open === OPEN.none ? t("turnTile") : "";
  else if (v.phase === "stake") status = t(staking ? "stakeAsk" : v.banker === me ? "youBank" : "waitOthers");
  else if (setting) status = now.hint ?? t("splitAsk");
  else status = t("waitOthers");
  const instead = setting && !table.quick && !now.hint && !rolling && picks;

  const supreme = there && !setting && open >= OPEN.players ? [me, ...others].find((s) => seen(s) && handsOf(s).some((x) => worth(x).type === "supreme")) : undefined;
  const betY = (s: number) => table.foot[s]! + (table.low ? 14 : 24);
  const gone = v.phase === "stake" ? 0 : 4;
  const row = pairs.length > 1 && setting ? (highAt === 0 ? [1, 0] : [0, 1]) : [0, 1];
  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={paid && r.deltas}
        W={W}
        H={H}
        set={TILE_SET}
        shape={table.shape}
        dealKey={v.hand}
        cards={liftedIn === v.hand && open === OPEN.none ? table.cards.map((c) => (c.id === "m1" ? { ...c, hidden: true } : c)) : table.cards}
        size={W && Math.max(table.size, 1)}
        picked={picked}
        onPick={tap}
        {...(setting ? { arrange: {
          over: (all: readonly number[], at: number | null) => setHeld(at === null || at === all[0] ? null : { tile: all[0]!, at }),
          drop(all: readonly number[], at: number | null) {
            setHeld(null);
            if (at !== null && at !== all[0]) lay(swap(all[0]!, at));
          },
        } } : {})}
        flash={paid && r.deltas[me]! > 0 ? { key: `w${v.hand}`, kind: "win", text: signedAmount(r.deltas[me]!), wait: 450 } : supreme !== undefined && !paid && { key: `s${v.hand}`, kind: "sweep", text: t("supreme") }}
        seats={others.map((s) => ({
          ...table.seats[s]!,
          face: face(s),
          name: name(s),
          points: table.cramped ? undefined : chips(s),
          stack: bank(s),
          acting: !over && !v.ready[s] && (v.phase === "set" || s !== v.banker),
          tag: v.banker === s ? t("banker") : undefined,
        }))}
        printed={
          <>
            {v.phase === "stake" && table.slots.map((s, i) => <div key={i} className="slot solid tile-slot" style={{ left: s.x, top: s.y, width: s.w }} />)}
            <Wall {...table.wall} gone={gone} fresh={fresh} small={small} />
            {(v.phase === "stake" || table.wall.stays || rolling) && <Dice key={`${v.hand}${v.dice}`} values={v.dice ?? [4, 6, 1]} {...table.dice} fresh={fresh} stays={table.wall.stays || !v.dice} />}
          </>
        }
        controls={table.controls}
        tips={[["tipSplitTiles", setting && !rolling]]}
        above={setting && table.quick && !rolling && picks}
        status={instead || status}
        tone={staking || setting || over ? "mine" : undefined}
        you={
          <>
            <span className="plate"><Chip /> <em>{chips(me)}</em></span>
            {v.banker === me && <span className="mine-role">{t("banker")}</span>}
          </>
        }
        tool={<button className="round" aria-label={t("ranking")} onClick={() => setPanel("ranks")}><Icon name="list" /></button>}
        onMenu={() => setPanel("menu")}
        away={!over && !staking && !setting}
        buttonsClass={v.phase === "stake" ? "four" : ""}
        buttons={
          over ? (
            small && open === OPEN.none ? (
              <button className="gold" disabled={rolling} onClick={() => { sounds.tile(); turn(OPEN.mine); }}>{t("openTile")}</button>
            ) : (
              <NextHand session={session} wait={!paid || !live} />
            )
          ) : v.phase === "stake" ? (
            STAKES.map((n) => (
              <button key={n} disabled={!staking} onClick={() => { sounds.chips(); session.play({ t: "stake", n }); }}><Chip />{amount(n * base)}</button>
            ))
          ) : (
            <>
              <button disabled={!setting || rolling} onClick={hint}><Icon name="hint" />{t("hint")}</button>
              <button className="gold" disabled={!setting || rolling} onClick={() => { setPicked([]); session.play({ t: "set", ...splitOf(pairs[0]!, pairs[1]!) }); }}>{t("done")}</button>
            </>
          )
        }
      >
        {[0, 1, 2, 3].map((s) => {
          const n = v.bets[s];
          if (n == null || paid || (s !== me && seen(s))) return null;
          const at = s === me ? table.bet : { x: table.seats[s]!.x, y: betY(s) };
          return at && <Bet key={`s${s}`} n={n * base} at={at} from={s === me ? { x: 40, y: table.controls - 80 } : table.seats[s]!} />;
        })}
        {there && !(rolling && fresh) && (!small || open >= OPEN.mine) && table.tags.map((at, i) => (
          <div key={i} className={`pair-tag${did(me, row[i]!)}`} style={{ left: at.x, top: at.y }}>
            {!small && <small>{t(i === highAt ? "highHand" : "lowHand")}</small>}
            <b>{nameOf(pairs[i]!, t)}</b>
          </div>
        ))}
        {over && others.filter(seen).flatMap((s) => handsOf(s).map((x, i) => (
          <div key={`h${s}-${i}`} className={`hand-tag tight${did(s, i)}`} style={{ left: table.theirTags[s]![i]!.x, top: table.theirTags[s]![i]!.y }}>{nameOf(x, t, true)}</div>
        )))}
        {paid && others.map((s) => (
          <div key={`d${s}`} className={`score-tag${r.deltas[s]! > 0 ? " up" : ""}`} style={{ left: table.seats[s]!.x, top: table.foot[s]! + (H < 620 ? 20 : 24) }}><Count n={r.deltas[s]!} from={0} signed /></div>
        ))}
        {small && over && open === OPEN.none && !rolling && <Peel key={v.hand} set={TILE_SET} after={0} card={v.tiles[1]!} {...table.last} onLift={(up) => setLiftedIn(up ? v.hand : 0)} onOpen={() => { sounds.tile(); turn(OPEN.mine); }} />}
        {pace() > 0 && <Flights key={`f${v.hand}`} all={flights} />}
      </GameTable>
      {panel === "ranks" && <Sheet key="ranks" title={t("ranking")} onClose={() => setPanel(null)}><Ranks /></Sheet>}
      {panel === "menu" && (
        <GameMenu
          how={
            <>
              <p>{t("pg1")}</p>
              <p>{t("pg2")}</p>
              <p>{t("pg3")}</p>
              <p>{t("pg4")}</p>
              <Ranks />
              <p>{t("pg5")}</p>
              <p>{t("chipsNote")}</p>
            </>
          }
          // (With two tiles there's nothing to decide, and all bots are alike.)
          {...(p.rules.small ? {} : { level: p.level, onLevel: (level: Level) => prefs.set({ level }) })}
          rules={<PaiGowRules value={p.rules} onChange={(c) => prefs.set({ rules: { ...p.rules, ...c } })} />}
          onNewGame={onNewGame}
          onLesson={onLesson}
          onClose={() => setPanel(null)}
        />
      )}
    </div>
  );
}
