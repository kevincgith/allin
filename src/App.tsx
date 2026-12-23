import { createElement, lazy, type ReactElement, Suspense, useEffect, useState } from "react";
import { CardsPage } from "./cards/CardsPage";
import { GAMES } from "./games/registry";
import { LangContext, type Lang } from "./i18n";
import { Lobby } from "./lobby/Lobby";
import { useRoute } from "./route";

// Each game's screen, its code fetched when first opened.
const SCREENS = new Map<string, ReactElement>(GAMES.flatMap((g) => (g.load ? [[g.id, createElement(lazy(g.load))] as const] : [])));

const LANG_KEY = "allin.lang";

function savedLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "zh") return saved;
  } catch {
    // Storage turned off: go by the browser's language.
  }
  return navigator.language.startsWith("zh") ? "zh" : "en";
}

export function App() {
  const [lang, setLang] = useState<Lang>(savedLang);
  const [place = ""] = useRoute();
  const game = SCREENS.get(place);
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-HK" : "en";
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Not remembered, then.
    }
  }, [lang]);
  return (
    <LangContext value={lang}>
      {game ? (
        <Suspense fallback={null}>{game}</Suspense>
      ) : place === "cards" ? (
        <CardsPage />
      ) : (
        <Lobby onSwitchLang={() => setLang(lang === "en" ? "zh" : "en")} />
      )}
    </LangContext>
  );
}
