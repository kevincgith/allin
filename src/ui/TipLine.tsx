import { useEffect } from "react";
import { useWords, type Word } from "../i18n";
import { markSeen } from "./tips";
import { Icon } from "./ui";

const READ = 3500; // ms

export function TipLine({ word }: { word: Word }) {
  const t = useWords();
  useEffect(() => {
    const from = Date.now();
    return () => {
      if (Date.now() - from > READ) markSeen(word);
    };
  }, [word]);
  return (
    <button className="tip" onClick={() => markSeen(word)}>
      <Icon name="hint" />
      <span>{t(word)}</span>
      <Icon name="close" />
    </button>
  );
}
