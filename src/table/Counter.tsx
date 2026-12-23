import { useWords } from "../i18n";

// 記牌器: what's still to come of each rank, not counting your own cards.
export function Counter({ left }: { left: readonly (readonly [label: string, n: number])[] }) {
  const t = useWords();
  return (
    <div className="counter" aria-label={t("counter")}>
      {left.map(([label, n]) => (
        <span key={label} className={n === 0 ? "none" : n === 4 ? "all" : ""}>
          <i>{label}</i>
          <b>{n}</b>
        </span>
      ))}
    </div>
  );
}
