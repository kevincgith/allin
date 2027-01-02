import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { SCREENS } from "./games/screens";
import { LangContext, type Lang } from "./i18n";
import { Lobby } from "./lobby/Lobby";
import { ONLINE_OPEN } from "./online/server";
import { useRoute } from "./route";
import { settings } from "./settings";
import { useCloth } from "./ui/cloth";
import { Mishap } from "./ui/Mishap";
import { OutOfChips } from "./ui/TopUp";

const Online = lazy(() => import("./online/Online"));

// (The lobby, and an online table, choose their own.)
function Dressed({ game }: { game: string }) {
  useCloth(game, SCREENS.has(game));
  return null;
}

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
  const { table } = settings.use();
  useLayoutEffect(() => {
    document.documentElement.dataset.table = table;
  }, [table]);
  const home = !game && place !== "online" && place !== "t";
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
      {!home && <Dressed game={place} />}
      <Mishap key={place} place={place}>
      {game ? (
        <><Suspense fallback={<div className="table" />}>{game}</Suspense><OutOfChips /></>
      ) : ONLINE_OPEN && (place === "online" || place === "t") ? (
        <Suspense fallback={null}><Online code={place === "t" ? which : undefined} /></Suspense>
      ) : (
        <Lobby lang={lang} onLang={setLang} />
      )}
      </Mishap>
    </LangContext>
  );
}
