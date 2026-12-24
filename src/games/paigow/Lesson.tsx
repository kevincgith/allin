import { chances } from "@allin/shared/games/paigow/bots";
import { type Pair, splits } from "@allin/shared/games/paigow/hands";
import { countOf, type Tile, tiles } from "@allin/shared/games/paigow/tiles";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { TileFace } from "../../cards/Tile";
import { useWords, type Word } from "../../i18n";
import { sounds } from "../../table/sound";
import { Icon } from "../../ui/ui";
import { nameOf } from "./names";
import { PUZZLE } from "./puzzle";
import { Order } from "./Ranks";

// The lesson: one idea at a time, each tried before the next. Nothing is at
// stake, a wrong answer says what to look at, and it can be left at any time.
type Text = Word;
interface Step {
  title: Text;
  about: Text;
  ask?: Text;
  yes?: Text;
  no?: Text;
}
const STEPS: readonly Step[] = [
  { title: "ls1", about: "ls1a" },
  { title: "ls2", about: "ls2a", ask: "ls2q", yes: "ls2y", no: "ls2n" },
  { title: "ls3", about: "ls3a", ask: "ls3q", yes: "ls3y", no: "ls3n" },
  { title: "ls4", about: "ls4a", ask: "ls4q", yes: "ls4y", no: "ls4n" },
  { title: "ls5", about: "ls5a", ask: "ls5q", yes: "ls5y", no: "ls5n" },
  { title: "ls6", about: "ls6a", ask: "ls6q", yes: "ls6y", no: "ls6n" },
  { title: "ls7", about: "ls7a", ask: "ls7q", yes: "ls7y", no: "ls7n" },
  { title: "ls8", about: "ls8a" },
];

const Tiles = ({ of, on = [], from = 0, plain = false, onTap }: { plain?: boolean; of: readonly Tile[]; on?: readonly Tile[]; from?: number; onTap?: ((t: Tile) => void) | undefined }) => (
  <div className="ls-tiles">
    {of.map((c, i) => {
      const style = { "--i": from + i } as CSSProperties;
      return onTap ? <button key={c} className={on.includes(c) ? "on" : ""} aria-pressed={on.includes(c)} style={style} onClick={() => onTap(c)}><TileFace card={c} w={plain ? 0 : 48} /></button> : <span key={c} style={style}><TileFace card={c} w={plain ? 0 : 48} /></span>;
    })}
  </div>
);

export function Lesson({ onDone }: { onDone: () => void }) {
  const t = useWords();
  const [at, setAt] = useState(0);
  // Each question's answer so far, and how it went.
  const [state, setState] = useState<{ right: boolean; wrong: number; key: string | null }>({ right: false, wrong: 0, key: null });
  const [tapped, setTapped] = useState<readonly Tile[]>([]);
  const step = STEPS[at]!;
  const go = (n: number) => {
    sounds.tile();
    setAt(n);
    setState({ right: false, wrong: 0, key: null });
    setTapped([]);
  };
  const answer = (key: string, right: boolean) => {
    if (state.right) return;
    if (right) sounds.turn();
    else sounds.pass();
    setState((s) => ({ right, wrong: s.wrong + (right ? 0 : 1), key }));
  };
  const look = (key: string) => (state.key !== key ? "" : state.right ? " right" : " wrong");
  const words = (all: readonly (readonly [key: string, text: string, right: boolean])[]) => (
    <div className="ls-answers">
      {all.map(([key, text, right]) => <button key={`${key}${state.key === key ? state.wrong : ""}`} className={look(key)} onClick={() => answer(key, right)}>{text}</button>)}
    </div>
  );
  const points = (all: readonly number[], right: number) => words(all.map((n) => [String(n), t(n === 1 ? "onePoint" : "handPoints", n), n === right]));
  const hand = (names: string) => tiles(names) as unknown as Pair;

  const puzzle = useMemo(() => {
    const mine = tiles(PUZZLE);
    const all = chances(mine, false);
    return splits(mine).map((s) => ({ s, c: all.find((x) => x.split.high.join() === s.high.join())!, best: all[0]!.split.high.join() === s.high.join() }));
  }, []);

  const picture: Record<number, () => ReactNode> = {
    0: () => {
      const [low, high] = [hand("goose tall7"), hand("heaven nine")];
      return (
        <div className="ls-split">
          {[low, high].map((p, i) => <div key={i}><b><small>{t(i ? "highHand" : "lowHand")}</small>{nameOf(p, t)}</b><Tiles of={p} from={i * 2} /></div>)}
        </div>
      );
    },
    1: () => {
      const p = hand("axe hammer");
      return <><div className="ls-sum"><Tiles of={p} />{state.right && <b>{countOf(p[0])} + {countOf(p[1])} = <s>1</s><u>7</u></b>}</div>{points([17, 7, 8], 7)}</>;
    },
    2: () => (
      <>
        <Order mark={state.key ? ["plum", "bench"] : []} />
        <div className="ls-choice">
          {(["bench five", "plum nine"] as const).map((n) => <button key={`${n}${state.key === n ? state.wrong : ""}`} className={look(n)} onClick={() => answer(n, n === "plum nine")}><Tiles of={hand(n)} plain /></button>)}
        </div>
      </>
    ),
    3: () => {
      const all = tiles("eight seven axe eight");
      const tap = (c: Tile) => {
        if (state.right) return;
        const now = tapped.length === 2 ? [c] : tapped.includes(c) ? [] : [...tapped, c];
        sounds.pick();
        setTapped(now);
        if (now.length === 2) answer(now.join(), countOf(now[0]!) === countOf(now[1]!));
      };
      return <div key={state.wrong} className={state.wrong && !state.right ? "shakes" : ""}><Tiles of={all} on={tapped} onTap={tap} /></div>;
    },
    4: () => (
      <>
        <div className="ls-split"><div><b>{t("supreme")}</b><Tiles of={hand("six three")} /></div><div><b>?</b><Tiles of={hand("bench three")} from={2} /></div></div>
        {points([0, 7, 6], 7)}
      </>
    ),
    5: () => (
      <div className="ls-split">
        <div><b>{state.right ? t("kingOf", t("tHeaven")) : t("tHeaven")}</b><Tiles of={tiles("heaven")} /></div>
        <div className="wide-one"><b>{"\u00a0"}</b><div key={state.wrong} className={state.wrong && !state.right ? "shakes" : ""}><Tiles of={tiles("plum nine long")} from={1} on={state.key ? [Number(state.key)] : []} onTap={(c) => answer(String(c), countOf(c) === 9)} /></div></div>
      </div>
    ),
    6: () => (
      <div className="ls-ways">
        {puzzle.map(({ s, c, best }) => {
          const key = s.high.join();
          const shown = state.right || state.key === key;
          return (
            <button key={`${key}${state.key === key ? state.wrong : ""}`} className={look(key)} onClick={() => answer(key, best)}>
              {[s.low, s.high].map((p, i) => <span key={i}><Tiles of={p} plain /><b>{nameOf(p, t)}</b></span>)}
              <em>{shown ? t("ls7o", Math.round(c.win * 100), Math.round(c.lose * 100)) : "\u00a0"}</em>
            </button>
          );
        })}
      </div>
    ),
    7: () => <div className="ls-fan"><Tiles of={tiles("heaven earth six three man")} /></div>,
  };

  const last = at === STEPS.length - 1;
  const wait = !!step.ask && !state.right;
  return (
    <main className="table lesson">
      <header>
        <button className="round" onClick={() => (at ? go(at - 1) : onDone())} aria-label={t("goBack")}><Icon name="back" /></button>
        <ol aria-hidden="true">{STEPS.map((_, i) => <li key={i} className={i < at ? "done" : i === at ? "now" : ""} />)}</ol>
        <button className="plain" onClick={onDone}>{t("lsSkip")}</button>
      </header>
      <div className="ls-body" key={at}>
        <div className="ls-text">
          <h1>{t(step.title)}</h1>
          <p>{t(step.about)}</p>
        </div>
        <div className="ls-play">
          {step.ask && <h2>{t(step.ask)}</h2>}
          {picture[at]!()}
          <p className={`ls-said${state.right ? " good" : ""}`} aria-live="polite">{state.key && step.yes && <><b>{t(state.right ? "lsRight" : "lsAgain")}</b> {t(state.right ? step.yes : step.no!)}</>}</p>
        </div>
      </div>
      <footer><button className="gold" disabled={wait} onClick={() => (last ? onDone() : go(at + 1))}>{t(last ? "dealMeIn" : "lsNext")}</button></footer>
    </main>
  );
}
