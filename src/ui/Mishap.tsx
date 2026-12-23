import { Component, type ContextType, type ReactNode } from "react";
import { LangContext, translate, type Word } from "../i18n";
import { save } from "../store";

// If a screen fails, a way on instead of a blank page. The game that was in
// progress there is let go, in case that's what it failed on; chips, scores
// and settings are kept.
export class Mishap extends Component<{ place: string; children: ReactNode }, { failed: boolean }> {
  static contextType = LangContext;
  declare context: ContextType<typeof LangContext>;
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    if (!this.state.failed) return this.props.children;
    const t = (word: Word) => translate(this.context, word);
    return (
      <main className="mishap">
        <h1>{t("mishap")}</h1>
        <p>{t("mishapNote")}</p>
        <button className="gold" onClick={() => { save(`${this.props.place}.game`, null); location.hash = "#/"; location.reload(); }}>{t("toLobby")}</button>
      </main>
    );
  }
}
