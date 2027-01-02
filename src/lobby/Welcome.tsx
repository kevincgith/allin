import { parseCards } from "@allin/shared/cards/card";
import type { CSSProperties } from "react";
import { CardFace } from "../cards/PlayingCard";
import { useWords } from "../i18n";
import { Icon } from "../ui/ui";

// The first visit: one game, what it's about in three lines, and a button
// that deals.
export function Welcome({ onSwitchLang, onDone }: { onSwitchLang: () => void; onDone: () => void }) {
  const t = useWords();
  return (
    <main className="welcome table">
      <button className="language" onClick={onSwitchLang}>{t("switchTo")}</button>
      <div className="art" aria-hidden="true">
        {parseCards("TS JS QS KS AS").map((c, i) => <span key={c} style={{ "--i": i - 2 } as CSSProperties}><CardFace card={c} /></span>)}
      </div>
      <h1>All In</h1>
      <p>{t("welcomeAbout")}</p>
      <ol>
        <li><b>1</b>{t("welcome1")}</li>
        <li><b>2</b>{t("welcome2")}</li>
        <li><b><Icon name="hint" /></b>{t("welcome3")}</li>
      </ol>
      {/* (Done once the table has opened, or the lobby would show on the way.) */}
      <a className="go gold" href="#/bigtwo" onClick={() => setTimeout(onDone, 600)}>{t("dealMeIn")}</a>
      <button className="plain" onClick={onDone}>{t("seeGames")}</button>
    </main>
  );
}
