import { type CSSProperties, useState } from "react";
import { START_CHIPS } from "@allin/shared/games/chips";
import { GAMES } from "../games/registry";
import { type Lang, useWords } from "../i18n";
import { settings, wallet } from "../settings";
import { EMPTY, stats } from "../stats";
import { CLOTH } from "../ui/cloth";
import { Icon, OnOff, Choice, Sheet } from "../ui/ui";
import { Looks } from "../ui/Looks";
import { TableStyles } from "../ui/TableStyles";
import { tips } from "../ui/tips";

// The app's own settings, from the lobby.
export function SettingsPanel({ lang, onLang, onClose }: { lang: Lang; onLang: (l: Lang) => void; onClose: () => void }) {
  const t = useWords();
  const s = settings.use();
  const showTips = tips.use().on;
  const [sure, setSure] = useState(false);
  return (
    <Sheet title={t("settings")} onClose={onClose}>
      <Choice label={t("language")} value={lang} options={[["en", "English"], ["zh", "中文"]]} onChange={onLang} />
      <Looks />
      <TableStyles />
      <Choice label={t("speed")} value={s.speed} options={(["slow", "medium", "fast", "still"] as const).map((v) => [v, t(v)] as const)} onChange={(speed) => settings.set({ speed })} />
      <OnOff label={t("sound")} value={s.sound} onChange={(sound) => settings.set({ sound })} />
      <OnOff label={t("tips")} note={t("tipsNote")} value={showTips} onChange={(on) => tips.set({ on, seen: "" })} />
      <button
        className={`reset${sure ? " sure" : ""}`}
        onClick={() => {
          if (sure) {
            wallet.set({ chips: START_CHIPS });
            stats.set(EMPTY());
          }
          setSure(!sure);
        }}
      >
        {t(sure ? "resetSure" : "reset")}
      </button>
      <p className="small-print">{t("smallPrint")}</p>
    </Sheet>
  );
}

// How you've done at each game.
export function RecordPanel({ onClose }: { onClose: () => void }) {
  const t = useWords();
  const { by } = stats.use();
  const played = GAMES.filter((g) => by[g.id]);
  return (
    <Sheet title={t("record")} onClose={onClose}>
      {played.length === 0 && <p>{t("recordNote")}</p>}
      {played.map((g) => {
        const { hands, won } = by[g.id]!;
        const part = won / hands;
        return (
          <div key={g.id} className="record" style={{ "--cloth": CLOTH[g.id], "--part": part } as CSSProperties}>
            <b>{t(g.name)}</b>
            <span>{t("wonOf", won, hands)}</span>
            <em>{Math.round(part * 100)}%</em>
            <i />
          </div>
        );
      })}
    </Sheet>
  );
}

// On an iPhone, how to keep the app: Safari has no button for it.
const phone = /iPhone|iPod/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
export function KeepIt() {
  const t = useWords();
  const s = stats.use();
  if (!phone || s.hands < 2 || s.kept) return null;
  return (
    <div className="keep-it">
      <img src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" />
      <span><b>{t("keepIt")}</b><small>{t("keepItHow")}</small></span>
      <button className="round" onClick={() => stats.set({ kept: true })} aria-label={t("close")}><Icon name="close" /></button>
    </div>
  );
}
