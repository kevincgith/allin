// Short tips while you play: each once, in the status line, at a moment it
// helps. A tap puts one away; so does playing on after it's been up a while.
import type { Word } from "../i18n";
import { kept } from "../settings";

export type Tip = readonly [word: Word, now: boolean];

export const tips = kept("tips", () => ({ on: true, seen: "" }));
export const markSeen = (word: Word) => {
  const { seen } = tips.get();
  if (!seen.split(" ").includes(word)) tips.set({ seen: `${seen} ${word}`.trim() });
};

export function useTip(all: readonly Tip[] | undefined): Word | null {
  const { on, seen } = tips.use();
  if (!on) return null;
  const old = seen.split(" ");
  return all?.find(([word, now]) => now && !old.includes(word))?.[0] ?? null;
}
