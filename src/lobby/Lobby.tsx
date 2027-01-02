import { parseCards } from "@allin/shared/cards/card";
import { tiles } from "@allin/shared/games/paigow/tiles";
import { type CSSProperties, useEffect, useState } from "react";
import { CardFace } from "../cards/PlayingCard";
import { TileFace } from "../cards/Tile";
import { type GameEntry, GAMES } from "../games/registry";
import { fetchAhead } from "../games/screens";
import { type Lang, useWords } from "../i18n";
import { ONLINE_OPEN } from "../online/server";
import { settings, visited, wallet } from "../settings";
import { stats } from "../stats";
import { load, save } from "../store";
import { Avatar } from "../ui/Avatar";
import { Chip } from "../ui/Chips";
import { CLOTH, useCloth } from "../ui/cloth";
import { Count } from "../ui/Count";
import { TopUp } from "../ui/TopUp";
import { amount } from "../ui/amount";
import { Icon } from "../ui/ui";
import { KeepIt, RecordPanel, SettingsPanel } from "./Panels";
import { Lanterns } from "../ui/Lanterns";
import { newYear } from "../ui/season";
import { Welcome } from "./Welcome";

const isText = (x: unknown): x is string => typeof x === "string";

const Stats = ({ onOpen }: { onOpen: () => void }) => {
  const t = useWords();
  const s = stats.use();
  if (!s.hands) return null;
  return (
    <button className="stats" onClick={onOpen} aria-label={t("record")}>
      {([["streak", s.streak], ["bestStreak", s.best], ["handsWon", `${Math.round((s.won / s.hands) * 100)}%`], ["hands", s.hands]] as const).map(([word, n]) => (
        <span key={word}><b>{n}</b><small>{t(word)}</small></span>
      ))}
    </button>
  );
};

const Art = ({ game }: { game: GameEntry }) => (
  <div className={`art${game.tiles ? " of-tiles" : ""}`} aria-hidden="true">
    {(game.tiles ? tiles : parseCards)(game.art).map((c, i, all) => (
      <span key={c} style={{ "--i": i - (all.length - 1) / 2 } as CSSProperties}>
        {game.tiles ? <TileFace card={c} w={0} /> : <CardFace card={c} />}
      </span>
    ))}
  </div>
);

interface Props { lang: Lang; onLang: (l: Lang) => void }

export function Lobby(p: Props) {
  // (Anyone who has played before has been here before.)
  const { yes } = visited.use();
  return yes || load("last", isText) ? <Games {...p} /> : <First {...p} />;
}

function First({ lang, onLang }: Props) {
  useCloth("bigtwo");
  useEffect(fetchAhead, []);
  return <Welcome onSwitchLang={() => onLang(lang === "en" ? "zh" : "en")} onDone={() => visited.set({ yes: true })} />;
}

function Games({ lang, onLang }: Props) {
  const t = useWords();
  const [panel, setPanel] = useState<"settings" | "record" | "chips" | null>(null);
  const shut = () => setPanel(null);
  const { chips } = wallet.use();
  const [season] = useState(() => newYear(new Date()));
  const { table } = settings.use();
  const festive = season !== null || table === "newyear";
  // The game last played has the top of the page.
  const last = load("last", isText);
  const first = GAMES.find((g) => g.id === last) ?? GAMES[0]!;
  useCloth(first.id);
  useEffect(fetchAhead, []);
  const link = (g: GameEntry) => ({ href: `#/${g.id}`, onClick: () => save("last", g.id) });
  return (
    <main className="lobby">
      <header className={`hero${festive ? " festive" : ""}`}>
        {festive && <Lanterns />}
        <div className="bar">
          <h1>All In</h1>
          <button className="purse" onClick={() => setPanel("chips")} aria-label={`${t("yourChips")}: ${amount(chips)}`}><Chip /><Count n={chips} /><Icon name="add" /></button>
          <button className="round" onClick={() => setPanel("settings")} aria-label={t("settings")}><Icon name="settings" /></button>
        </div>
        <a className="lead" {...link(first)}>
          <Art game={first} />
          <div className="about">
            <div>
              <h2>{t(first.name)}</h2>
              <p>{season === "now" ? t("greeting") : t(first.about)}</p>
            </div>
            <span className="go">{t(load(`${first.id}.game`, (x): x is object => x !== null) ? "resume" : "play")}</span>
          </div>
        </a>
      </header>
      <div className="lobby-body">
        {ONLINE_OPEN && (
          <a className="friends" href="#/online">
            <span className="faces"><Avatar face="jack" /><Avatar face="queen" /><Avatar face="king" /></span>
            <span><b>{t("withFriends")}</b><small>{t("withFriendsAbout")}</small></span>
            <Icon name="next" />
          </a>
        )}
        <Stats onOpen={() => setPanel("record")} />
        <KeepIt />
        {([["forCards", false], ["forChips", true]] as const).map(([word, chips]) => {
          const games = GAMES.filter((g) => g !== first && !!g.chips === chips);
          return (
            <nav key={word} className="games" aria-label={t(word)} style={{ "--across": games.length === 4 ? 4 : 3 } as CSSProperties}>
              <h2>{t(word)}</h2>
              {games.map((g) => (
                <a key={g.id} className="game" style={{ "--cloth": CLOTH[g.id] } as CSSProperties} {...link(g)}>
                  <div className="little-table"><Art game={g} /></div>
                  <h3>{t(g.name)}</h3>
                  <p>{t(g.about)}</p>
                </a>
              ))}
            </nav>
          );
        })}
      </div>
      {panel === "settings" && <SettingsPanel lang={lang} onLang={onLang} onClose={shut} />}
      {panel === "chips" && <TopUp onClose={shut} />}
      {panel === "record" && <RecordPanel onClose={shut} />}
    </main>
  );
}
