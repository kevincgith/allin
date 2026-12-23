// What an online game adds to the table: the clock, quick words, and word of
// the connection.
import { PHRASES } from "@allin/shared/online/protocol";
import { type CSSProperties, useState } from "react";
import { useWords, type Word } from "../i18n";
import { Icon, Sheet } from "../ui/ui";
import { useOnline } from "./context";

const PHRASE = (n: number) => `say${n}` as Word;

export function Said({ what }: { what: number }) {
  const t = useWords();
  return <span className="call said">{t(PHRASE(what))}</span>;
}

export function SayButton() {
  const t = useWords();
  const online = useOnline()!;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="round corner-say" onClick={() => setOpen(true)} aria-label={t("saySomething")}>
        <Icon name="say" />
      </button>
      {open && (
        <Sheet title={t("saySomething")} onClose={() => setOpen(false)}>
          <div className="phrases">
            {Array.from({ length: PHRASES }, (_, n) => (
              <button key={n} onClick={() => { online.link.send({ t: "say", what: n }); setOpen(false); }}>{t(PHRASE(n))}</button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

// Your time running out: a line above your buttons.
export function TurnClock() {
  const { table, said } = useOnline()!;
  const { left, total, waiting, you, seats } = table;
  const yours = waiting.length ? waiting.includes(you) : !seats[you]!.ready;
  return (
    <>
      {said?.seat === you && <div className="you-said"><Said key={said.k} what={said.what} /></div>}
      <div className="clock">{left !== null && yours && !seats[you]!.auto && <i key={`${table.round}-${table.n}-${left}`} className={waiting.length ? "" : "calm"} style={{ "--from": left / total, "--ms": `${left}ms`, "--late": `${left - 5000}ms` } as CSSProperties} />}</div>
    </>
  );
}

export function OnlineBar() {
  const t = useWords();
  const { table, lost, link } = useOnline()!;
  if (lost) return <div className="notice" role="status">{t("reconnecting")}</div>;
  if (!table.seats[table.you]!.auto) return null;
  return (
    <div className="notice" role="status">
      {t("botForYou")}
      <button className="gold" onClick={() => link.send({ t: "back" })}>{t("imBack")}</button>
    </div>
  );
}
