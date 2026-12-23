import { lazy, Suspense, useEffect, useState } from "react";
import { CardsPage } from "./cards/CardsPage";
import { SCREENS } from "./games/screens";
import { LangContext, type Lang } from "./i18n";
import { Lobby } from "./lobby/Lobby";
import { ONLINE_OPEN } from "./online/server";
import { useRoute } from "./route";

const Online = lazy(() => import("./online/Online"));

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
  const [place = "", which] = useRoute();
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
      ) : ONLINE_OPEN && (place === "online" || place === "t") ? (
        <Suspense fallback={null}><Online code={place === "t" ? which : undefined} /></Suspense>
      ) : place === "cards" ? (
        <CardsPage />
      ) : (
        <Lobby onSwitchLang={() => setLang(lang === "en" ? "zh" : "en")} />
      )}
    </LangContext>
  );
}
