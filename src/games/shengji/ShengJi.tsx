import type { Card } from "@allin/shared/cards/card";
import { ideas, type Level, putAway } from "@allin/shared/games/shengji/bots";
import { calls, DEFAULT_SETTINGS, type Event, KITTY, type Move, type Play, shengji, sideOf, type State, trumpOf, type View } from "@allin/shared/games/shengji/game";
import { follows, groupOf, PACK, partsOf, shapeOf, type Trump } from "@allin/shared/games/shengji/hands";
import { useEffect, useMemo, useRef, useState } from "react";
import { TWO_PACKS } from "../../cards/sets";
import { useWords } from "../../i18n";
import type { Session } from "../../session/session";
import { kept, pace, savedGame, settings } from "../../settings";
import { useRecord } from "../../stats";
import { useDirector } from "../../table/director";
import { Deck, Mark } from "../../table/Felt";
import { GameTable } from "../../table/GameTable";
import { sounds } from "../../table/sound";
import { has, hold, useGame } from "../../table/useGame";
import { useSize } from "../../table/useSize";
import { GameMenu } from "../../ui/GameMenu";
import { useSeats } from "../../ui/seats";
import { Suit } from "../../ui/Suit";
import { Icon, Sheet } from "../../ui/ui";
import { ShengJiRules } from "../rules";
import { layoutTable } from "./layout";
import { Board, HowToPlay, Outcome } from "./Parts";
import { callName, groupName, LEVELS, SHAPE, suitOfCard, SUIT_WORDS } from "./words";

const saved = savedGame<State>("shengji", 1);
const prefs = kept("shengji.prefs", () => ({ level: "normal" as Level, rules: DEFAULT_SETTINGS, read: false }));
const twin = (c: Card): Card => (c < PACK ? c + PACK : c - PACK);

export default function ShengJi() {
  const { session, id, startNew } = useGame(shengji, saved, () => prefs.get().rules, () => prefs.get().level);
  return <Table key={id} session={session} onNewGame={startNew} />;
}

function Table({ session, onNewGame }: { session: Session<View, Move, Event>; onNewGame: () => void }) {
  const t = useWords();
  const { me, others, name, face } = useSeats(4);
  const p = prefs.use();
  settings.use();
  const [menu, setMenu] = useState(false);
  const [picks, setPicks] = useState<{ at: string; cards: Card[] }>({ at: "", cards: [] });
  const [swept, setSwept] = useState(-1); // tricks gathered up, as where the next starts
  const hinted = useRef(-1);
  const [stage, { W, H }] = useSize();
  const { view: v, events, live } = useDirector(session, hold, (e, view) => {
    const batches = e.filter((x) => x.t === "batch").length;
    if (batches) sounds.deal(batches * 5);
    if (has(e, "called")) sounds.play();
    if (has(e, "thrown")) sounds.pass();
    else if (has(e, "played") || has(e, "buried")) sounds.play();
    if (view.result) sounds[view.result.deltas[me]! > 0 ? "win" : "lose"]();
    else if (view.turn === me && view.phase !== "deal") sounds.turn();
  });

  const trump = useMemo((): Trump => (v.phase === "deal" ? { level: v.level, suit: v.call ? suitOfCard(v.call.cards[0]!) : null } : trumpOf(v)), [v]);
  const mine = live && !v.result && v.turn === me;
  const options = useMemo(() => {
    if (!mine || v.phase !== "deal") return [];
    const all = calls(v, me, v.cards);
    // (A pair can be shown later, on top of its single.)
    return all.filter((c) => c.strength !== 2 || !all.some((x) => x.strength === 1 && suitOfCard(x.cards[0]!) === suitOfCard(c.cards[0]!))).slice(0, 4);
  }, [mine, v, me]);

  // --- the trick on the table: once it's won it stays a while, then goes to whoever won it ---
  const won = v.phase === "play" || v.phase === "over" ? v.round > 0 && v.round === v.turns.length : false;
  const trick: readonly Play[] = won ? v.turns.slice(v.round - 4) : v.turns.slice(v.round);
  const gathered = won && (swept === v.round || !!v.result);
  useEffect(() => {
    if (!won || !pace()) return; // (with no motion, it stays until the next is led)
    const timer = setTimeout(() => setSwept(v.round), 1150 * pace());
    return () => clearTimeout(timer);
  }, [won, v.round]);

  // --- your turn ---
  const lead = !won && trick.length ? trick[0]!.cards : null;
  const n = v.phase === "bury" ? KITTY : (lead?.length ?? 0);
  const group = lead ? groupOf(lead[0]!, trump) : null;
  const own = group === null ? [] : v.cards.filter((c) => groupOf(c, trump) === group);
  const playing = mine && v.phase === "play";
  const burying = mine && v.phase === "bury";
  // What has to go, whatever else does.
  const must: Card[] = !playing || !lead ? [] : v.cards.length === n ? v.cards : own.length <= n ? own : [];
  const at = `${v.deal}-${v.phase}-${v.turns.length}-${mine}`;
  if (picks.at !== at) setPicks({ at, cards: [...must] });
  const chosen = picks.at === at ? picks.cards : must;
  const choose = (cards: Card[]) => setPicks({ at, cards });
  const pick = (c: Card, on: boolean) => {
    if (!playing && !burying) return;
    if (!on) return must.includes(c) ? undefined : (sounds.pick(), choose(chosen.filter((x) => x !== c)));
    if (lead && own.length >= n && !own.includes(c)) return;
    sounds.pick();
    let next = [...chosen, c];
    // A pair for a pair: one tap takes both.
    if (lead && n > 1 && shapeOf(partsOf(lead, trump)).length && v.cards.includes(twin(c)) && !next.includes(twin(c)) && own.length > n && next.length < n) next.push(twin(c));
    while (n && next.length > n) {
      const out = next.find((x) => !must.includes(x))!;
      next = next.filter((x) => x !== out);
    }
    choose(next);
  };
  const act = (move: Move) => {
    session.play(move);
    hinted.current = -1;
  };
  const hint = () => {
    sounds.pick();
    if (burying) return choose(putAway(v));
    const all = ideas(v);
    hinted.current = (hinted.current + 1) % Math.min(all.length, 4);
    choose([...all[hinted.current]!.cards]);
  };
  const oneSuit = chosen.length > 0 && chosen.every((c) => groupOf(c, trump) === groupOf(chosen[0]!, trump));
  const ready = burying ? chosen.length === KITTY : playing && (lead ? follows(v.cards, lead, chosen, trump) : oneSuit);
  const parts = !lead && oneSuit ? partsOf(chosen, trump) : [];

  // --- words ---
  const caller = v.call && v.call.seat !== me ? v.call : null;
  let status = "";
  if (v.result) status = "";
  else if (v.phase === "deal") {
    if (!options.length) status = t("sjDealing");
    else if (v.call?.seat === me) status = t("sjAskMore");
    else status = caller ? t("sjAskOver", name(caller.seat), callName(t, caller)) : t(v.left ? "sjAsk" : "sjAskLast");
  } else if (v.phase === "bury") {
    status = burying ? (chosen.length ? t("sjBuryN", chosen.length) : t("sjBuryAsk")) : v.turned !== null ? t("sjTurned", t(SUIT_WORDS[suitOfCard(v.turned)!]!)) : t("sjBurying", name(v.turn));
  } else if (!mine) status = v.turn === me ? "" : t("thinking", name(v.turn));
  else if (!lead) {
    status = !chosen.length ? t("sjLead") : !oneSuit ? t("sjLeadOne") : parts.length > 1 ? t("sjThrowNote") : t(parts[0]!.len === 0 ? "single" : parts[0]!.len === 1 ? "pair" : "sjTractor");
  } else if (!ready && chosen.length === n && own.length > n) status = t("sjPairs");
  else if (!own.length) status = t("sjFree");
  else if (own.length < n) status = t("sjOneSuitAll", groupName(t, group!));
  else status = chosen.length && chosen.length !== n ? t("sjCount", n) : t("sjFollow", groupName(t, group!));

  const fresh = events.filter((e) => e.t === "batch").length * 5;
  const table = layoutTable(v, W, H, trump, { trick, swept: gathered ? v.turn : null, fresh, picked: options.length ? options.flatMap((o) => o.cards) : chosen });
  // (What can't be followed with is in shade.)
  const cards = playing && lead && own.length >= n ? table.cards.map((c) => (c.tap && !own.includes(c.card!) ? { ...c, faded: true } : c)) : table.cards;

  const attacking = v.dealer !== null && sideOf(me) !== sideOf(v.dealer);
  const last = v.turns.length - 1;
  const led = last >= 0 && last % 4 === 0 ? partsOf(v.turns[last]!.cards, trump) : [];
  const thrown = events.find((e) => e.t === "thrown");
  const taken = events.find((e) => e.t === "taken");
  const r = v.result;
  const flash = r ? r.deltas[me]! > 0 && { key: `w${v.deal}`, kind: "win" as const, wait: 1300 }
    : has(events, "trump") ? { key: `t${v.deal}`, text: v.suit === null ? t("sjNone") : t("sjAre", t(SUIT_WORDS[v.suit]!)), kind: "call" as const, wait: events.some((e) => e.t === "batch") ? 900 : 200 }
    : thrown ? { key: `l${v.deal}-${last}`, text: t("sjFailed"), kind: "call" as const }
    : led.length > 1 ? { key: `l${v.deal}-${last}`, text: t("sjThrow"), kind: "call" as const }
    : led[0] && led[0].len > 1 && { key: `l${v.deal}-${last}`, text: t("sjTractor"), kind: "call" as const, art: "tractor" as const };
  useRecord("shengji", r && { ...r, hand: v.hand, deal: v.deal }, r?.deltas[me] ?? 0);
  const shown = useLater(r !== null, 1500);

  const level = (s: number) => LEVELS[v.levels[sideOf(s)]];

  return (
    <div className="table">
      <GameTable
        stage={stage}
        won={live && v.result?.deltas}
        W={W}
        H={H}
        shape={table.shape}
        dealKey={v.deal}
        cards={cards}
        size={W && table.size}
        set={TWO_PACKS}
        picked={chosen}
        onPick={pick}
        flash={flash}
        turn={live && !r && v.phase !== "deal" ? v.turn : null}
        turnKey={`${v.deal}-${v.phase}-${v.turns.length}`}
        printed={
          <>
            <Mark {...table.mark} />
            {v.left > 0 && <Deck x={table.middle.x} y={table.middle.y} w={table.middle.w} />}
          </>
        }
        tips={[
          ["sjAsk", options.length > 0 && !v.call],
          ["sjTips", mine && v.phase === "play" && v.turns.length < 4],
          ["sjTip2", mine && lead !== null],
        ]}
        seats={others.map((s) => ({
          ...table.seats[s]!,
          face: face(s),
          name: name(s),
          points: level(s),
          acting: !r && v.phase !== "deal" && v.turn === s,
          tag: v.dealer === s ? t("sjDealer") : undefined,
        }))}
        controls={table.controls}
        status={status}
        tone={mine ? "mine" : undefined}
        you={<><span className="plate">{t("you")} <em>{level(me)}</em></span>{v.dealer === me && <span className="sj-tag">{t("sjDealer")}</span>}</>}
        onMenu={() => setMenu(true)}
        tool={(playing || burying) && chosen.length > must.length && <button className="round" onClick={() => choose([...must])} aria-label={t("clear")}><Icon name="close" /></button>}
        away={!mine || (v.phase === "deal" && !options.length)}
        buttonsClass={v.phase === "deal" ? "sj-calls" : r || v.phase === "bury" ? "" : "stay"}
        buttons={
          v.phase === "deal" ? (
            <>
              <button className="no" onClick={() => act({ t: "wait" })}>{t("sjWait")}</button>
              {options.map((c) => {
                const suit = suitOfCard(c.cards[0]!);
                return (
                  <button key={c.cards.join()} className="gold" aria-label={callName(t, c)} onClick={() => act({ t: "call", cards: c.cards })}>
                    {suit === null ? callName(t, c) : c.cards.map((x) => <i key={x} className={suit % 2 ? "" : "red"}>{LEVELS[v.level]}<Suit suit={SHAPE[suit]} /></i>)}
                  </button>
                );
              })}
            </>
          ) : (
            <>
              <button disabled={!mine} onClick={hint}><Icon name="hint" />{t("hint")}</button>
              <button className="gold" disabled={!ready} onClick={() => act({ t: burying ? "bury" : "play", cards: chosen })}><Icon name={v.phase === "bury" ? "down" : "up"} />{t(v.phase === "bury" ? "sjBury" : "playCards")}</button>
            </>
          )
        }
      >
        <Board v={v} {...table.board} ours={attacking} low={table.low} />
        {taken && taken.points > 0 && won && !r && table.gain && (
          <div key={`p${v.round}`} className={`sj-won${sideOf(taken.seat) === sideOf(me) ? " ours" : ""}`} style={{ left: Math.max(44, Math.min(W - 44, table.gain.x + table.gain.to * 34)), top: table.gain.y }}>+{taken.points}</div>
        )}
      </GameTable>
      {r && shown && live && <Outcome v={v} r={r} session={session} />}
      {!p.read && <Sheet title={t("howToPlay")} onClose={() => prefs.set({ read: true })}><div className="how"><HowToPlay /></div></Sheet>}
      {menu && (
        <GameMenu
          how={<HowToPlay />}
          level={p.level}
          onLevel={(level) => prefs.set({ level })}
          rules={<ShengJiRules value={p.rules} onChange={(r) => prefs.set({ rules: { ...p.rules, ...r } })} />}
          onNewGame={onNewGame}
          onClose={() => setMenu(false)}
        />
      )}
    </div>
  );
}

// True a while after `on` is: the last trick is seen before the score.
function useLater(on: boolean, ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(on), on ? ms * (pace() || 0.5) : 0);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && late;
}
