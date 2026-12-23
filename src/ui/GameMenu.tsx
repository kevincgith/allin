import { type ReactNode, useState } from "react";
import { useWords } from "../i18n";
import { useOnline } from "../online/context";
import { Invite } from "../online/Invite";
import { settings } from "../settings";
import { tips } from "./tips";
import { Choice, Sheet } from "./ui";

export type Level = "easy" | "normal" | "strong";

// The menu every game has: how to play, a new game, and settings - the
// app's own, then whatever the game adds.
export function GameMenu({ how, level, onLevel, extra, rules, onNewGame, onClose }: {
  how: ReactNode;
  level?: Level;
  onLevel?: (l: Level) => void;
  extra?: ReactNode;
  rules?: ReactNode;
  onNewGame: () => void;
  onClose: () => void;
}) {
  const t = useWords();
  const s = settings.use();
  const online = useOnline();
  const showTips = tips.use().on;
  const [reading, setReading] = useState(false);
  if (reading)
    return (
      <Sheet key="how" title={t("howToPlay")} onClose={() => setReading(false)}>
        <div className="how">{how}</div>
      </Sheet>
    );
  return (
    <Sheet key="menu" title={t("menu")} onClose={onClose}>
      <div className="menu-buttons">
        <button onClick={() => setReading(true)}>{t("howToPlay")}</button>
        {online ? <button disabled={online.lost} onClick={() => { online.link.leave(); location.hash = "#/online"; }}>{t("leaveTable")}</button> : <button className="gold" onClick={onNewGame}>{t("newGame")}</button>}
        {online?.table.seats[online.table.you]!.host && <button className="gold wide" disabled={online.lost} onClick={() => online.link.send({ t: "stop" })}>{t("changeGame")}</button>}
      </div>
      {online && <Invite code={online.table.code} />}
      {!online && level && onLevel && <Choice label={t("level")} value={level} options={(["easy", "normal", "strong"] as const).map((l) => [l, t(l)] as const)} onChange={onLevel} />}
      <Choice label={t("speed")} value={s.speed} options={(["slow", "medium", "fast", "still"] as const).map((v) => [v, t(v)] as const)} onChange={(speed) => settings.set({ speed })} />
      <OnOff label={t("sound")} value={s.sound} onChange={(sound) => settings.set({ sound })} />
      <OnOff label={t("tips")} note={t("tipsNote")} value={showTips} onChange={(on) => tips.set({ on, seen: "" })} />
      {extra}
      {!online && rules && (
        <>
          <h3>
            {t("houseRules")} <small>{t("houseRulesNote")}</small>
          </h3>
          {rules}
        </>
      )}
    </Sheet>
  );
}

export function OnOff({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="choice switch">
      <span className="choice-label">
        {label}
        {note && <small>{note}</small>}
      </span>
      <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
