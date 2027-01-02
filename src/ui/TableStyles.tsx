import type { CSSProperties } from "react";
import { CardBack } from "../cards/PlayingCard";
import { useWords } from "../i18n";
import { settings, TABLES } from "../settings";

// The table to play at: rail, trim, what's woven in the cloth and the backs of
// the cards. (How each looks is in app.css, under data-table.)
export function TableStyles() {
  const t = useWords();
  const { table } = settings.use();
  return (
    <div className="choice">
      <div className="choice-label">{t("tableStyle")}</div>
      <div className="styles">
        {TABLES.map((id) => (
          <button key={id} aria-pressed={table === id} onClick={() => settings.set({ table: id })}>
            <span className="little-table" data-table={id} aria-hidden="true"><span className="art">{[-0.5, 0.5].map((i) => <span key={i} style={{ "--i": i } as CSSProperties}><CardBack /></span>)}</span></span>
            {t(id)}
          </button>
        ))}
      </div>
    </div>
  );
}
