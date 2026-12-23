import { parseCards } from "@allin/shared/cards/card";
import { CardFace } from "../cards/PlayingCard";
import { GAMES } from "../games/registry";
import { useWords } from "../i18n";
import { Avatar } from "../ui/Avatar";
import { ONLINE_OPEN } from "../online/server";
import { load, save } from "../store";

const isText = (x: unknown): x is string => typeof x === "string";

export function Lobby({ onSwitchLang }: { onSwitchLang: () => void }) {
  const t = useWords();
  // The game last played comes first, and large.
  const last = load("last", isText) ?? GAMES[0]!.id;
  const games = [...GAMES].sort((a, b) => Number(b.id === last) - Number(a.id === last));
  return (
    <main className="lobby">
      <button className="language" onClick={onSwitchLang}>{t("switchTo")}</button>
      <header className="brand">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="76" height="76" />
        <h1>All In</h1>
        <p>{t("tagline")}</p>
      </header>
      {ONLINE_OPEN && (
        <a className="friends" href="#/online">
          <span className="faces"><Avatar face="jack" /><Avatar face="queen" /><Avatar face="king" /></span>
          <span><b>{t("withFriends")}</b><small>{t("withFriendsAbout")}</small></span>
        </a>
      )}
      <nav className="games">
        {games.map((g) => (
          <a key={g.id} className={`game ${g.id}`} href={g.load ? `#/${g.id}` : undefined} onClick={() => save("last", g.id)}>
            <div className="art">
              {parseCards(g.art).map((c, i, all) => (
                <span key={c} style={{ "--i": i - (all.length - 1) / 2 } as React.CSSProperties}>
                  <CardFace card={c} />
                </span>
              ))}
            </div>
            <div className="about">
              <div>
                <h2>{t(g.name)}</h2>
                <p>{t(g.about)}</p>
              </div>
              <span className="go">{!g.load ? t("soon") : t(load(`${g.id}.game`, (x): x is object => x !== null) ? "resume" : "play")}</span>
            </div>
          </a>
        ))}
      </nav>
      <a className="quiet" href="#/cards">{t("cards")}</a>
    </main>
  );
}
