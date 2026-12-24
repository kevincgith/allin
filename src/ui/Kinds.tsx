import { useLayoutEffect, useRef } from "react";

// Every kind of hand, always there and always in the same place: grey when
// it can't be played now. A tap picks the cards for it, another the next best.
export function Kinds<K extends string>({ all, on, can, onPick }: { all: readonly (readonly [K, string])[]; on: K | undefined; can: ReadonlySet<K>; onPick: (k: K) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const first = all.find(([k]) => can.has(k))?.[0];
  // Where they don't all fit, what can be played is brought into view.
  useLayoutEffect(() => {
    const el = row.current!;
    const at = el.querySelector<HTMLElement>("button:not(:disabled)");
    if (at && el.scrollWidth > el.clientWidth + 2) el.scrollTo({ left: at.offsetLeft - 6, behavior: "smooth" });
  }, [first]);
  return (
    <div className="kinds" ref={row}>
      {all.map(([k, text]) => (
        <button key={k} className={k === on ? "on" : ""} aria-pressed={k === on} disabled={!can.has(k)} onClick={() => onPick(k)}>{text}</button>
      ))}
    </div>
  );
}
