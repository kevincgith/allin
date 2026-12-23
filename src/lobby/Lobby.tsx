import { parseCards } from "@allin/shared/cards/card";
import { type CSSProperties, useEffect } from "react";
import { CardFace } from "../cards/PlayingCard";
import { type GameEntry, GAMES } from "../games/registry";
import { fetchAhead } from "../games/screens";
import { useWords } from "../i18n";
import { ONLINE_OPEN } from "../online/server";
import { visited, wallet } from "../settings";
import { stats } from "../stats";
import { load, save } from "../store";
import { Avatar } from "../ui/Avatar";
import { Chip } from "../ui/Chips";
import { CLOTH, useCloth } from "../ui/cloth";
import { Count } from "../ui/Count";
import { Icon } from "../ui/ui";
import { Welcome } from "./Welcome";

const isText = (x: unknown): x is string => typeof x === "string";

const Stats = () => {
  const t = useWords();
  const s = stats.use();
  if (!s.hands) return null;
  return (
    <dl className="stats">
      {([["streak", s.streak], ["bestStreak", s.best], ["handsWon", `${Math.round((s.won / s.hands) * 100)}%`], ["hands", s.hands]] as const).map(([word, n]) => (
        <div key={word}><dd>{n}</dd><dt>{t(word)}</dt></div>
      ))}
    </dl>
  );
};

const Art = ({ cards }: { cards: string }) => (
  <div className="art" aria-hidden="true">
    {parseCards(cards).map((c, i, all) => (
      <span key={c} style={{ "--i": i - (all.length - 1) / 2 } as CSSProperties}>
        <CardFace card={c} />
      </span>
    ))}
  </div>
);

export function Lobby(p: { onSwitchLang: () => void }) {
  // (Anyone who has played before has been here before.)
  const { yes } = visited.use();
  return yes || load("last", isText) ? <Games {...p} /> : <First {...p} />;
}

function First(p: { onSwitchLang: () => void }) {
  useCloth("bigtwo");
  useEffect(fetchAhead, []);
  return <Welcome {...p} onDone={() => visited.set({ yes: true })} />;
}

function Games({ onSwitchLang }: { onSwitchLang: () => void }) {
  const t = useWords();
  const { chips } = wallet.use();
  // The game last played has the top of the page.
  const last = load("last", isText);
  const first = GAMES.find((g) => g.id === last) ?? GAMES[0]!;
  useCloth(first.id);
  useEffect(fetchAhead, []);
  const link = (g: GameEntry) => ({ href: `#/${g.id}`, onClick: () => save("last", g.id) });
  return (
    <main className="lobby">
      <header className="hero">
        <div className="bar">
          <h1>All In</h1>
          <span className="purse"><Chip /><Count n={chips} /></span>
          <button className="language" onClick={onSwitchLang}>{t("switchTo")}</button>
        </div>
        <a className="lead" {...link(first)}>
          <Art cards={first.art} />
          <div className="about">
            <div>
              <h2>{t(first.name)}</h2>
              <p>{t(first.about)}</p>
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
        <Stats />
        <nav className="games">
          {GAMES.filter((g) => g !== first).map((g) => (
            <a key={g.id} className="game" style={{ "--cloth": CLOTH[g.id] } as CSSProperties} {...link(g)}>
              <h2>{t(g.name)}</h2>
              <p>{t(g.about)}</p>
              <Art cards={g.art} />
            </a>
          ))}
        </nav>
        <a className="quiet" href="#/cards">{t("cards")}</a>
      </div>
    </main>
  );
}
