import { useWords } from "../i18n";
import { LOOKS, settings } from "../settings";
import { Avatar } from "./Avatar";

// Who you are at the table. (Online each seat has a face of its own, the same
// for everyone there.)
export function Looks() {
  const t = useWords();
  const { you } = settings.use();
  return (
    <div className="choice">
      <div className="choice-label">{t("yourLook")}</div>
      <div className="looks">
        {LOOKS.map((id) => (
          <button key={id} aria-pressed={you === id} aria-label={t(`look_${id}`)} onClick={() => settings.set({ you: id })}>
            <Avatar face={id} mood={you === id ? "glad" : undefined} />
          </button>
        ))}
      </div>
    </div>
  );
}
