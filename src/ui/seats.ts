import { useWords } from "../i18n";
import { useOnline } from "../online/context";
import { LOOKS, settings } from "../settings";
import type { Face } from "./Avatar";
import { ME, PLAYERS } from "./players";

// Who's at this table of `n`: your seat, everyone else's (on your right
// first), and what each is called.
export function useSeats(n: number): { me: number; others: number[]; name: (s: number) => string; face: (s: number) => Face } {
  const t = useWords();
  const online = useOnline();
  const { you } = settings.use();
  const me = online?.table.you ?? ME;
  return {
    me,
    others: Array.from({ length: n - 1 }, (_, i) => (me + 1 + i) % n),
    name: (s) => (s === me ? t("you") : (online?.table.seats[s]?.name ?? t(s === ME ? "keung" : PLAYERS[s]!.name))),
    face: (s) => (s === me && !online && LOOKS.includes(you) ? you : PLAYERS[s]!.face),
  };
}
