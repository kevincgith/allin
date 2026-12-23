import type { ReactNode } from "react";
import { useWords } from "../i18n";
import { Icon } from "./ui";

// A page of its own: a bar with the way back, what's on it, and perhaps a
// button that stays in reach at the foot.
export function Page({ title, back, children, foot, wide }: { title: ReactNode; back: string; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const t = useWords();
  return (
    <main className="online">
      <header>
        <a className="round" href={back} aria-label={t("lobby")}><Icon name="back" /></a>
        <h1>{title}</h1>
      </header>
      <div className={`online-body${wide ? " wide" : ""}`}>{children}</div>
      {foot && <footer>{foot}</footer>}
    </main>
  );
}
