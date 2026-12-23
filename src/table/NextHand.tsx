import { useWords } from "../i18n";
import { useOnline } from "../online/context";
import type { Session } from "../session/session";

// On to the next hand. Online, once everyone's ready.
export function NextHand({ session, wait = false }: { session: Pick<Session<unknown, never, unknown>, "nextHand">; wait?: boolean }) {
  const t = useWords();
  const online = useOnline();
  const seats = online?.table.seats ?? [];
  const ready = online !== null && online.table.waiting.length === 0 && seats[online.table.you]!.ready;
  const slow = seats.filter((s) => s.name && !s.ready && s.here && !s.auto).map((s) => s.name!);
  return (
    <button className="gold" disabled={wait || ready} onClick={() => session.nextHand()}>
      {ready && slow.length ? t("waitingFor", slow.join(t("comma"))) : t("nextHand")}
    </button>
  );
}
