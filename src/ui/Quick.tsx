// A row of ready-made choices over the status line, or in place of its words
// where there's no room above: a tap picks one. `even` shares the width out,
// with each part of a choice on a line of its own.
export function Quick({ all, even = false }: { all: readonly { key: string; text: string | readonly string[]; on?: boolean; off?: boolean; pick: () => void }[]; even?: boolean }) {
  return (
    <div className={`quick${even ? " even" : ""}`}>
      {all.map((x) => (
        <button key={x.key} className={x.on ? "on" : ""} aria-pressed={x.on} disabled={x.off} onClick={x.pick}>
          {typeof x.text === "string" ? x.text : even ? x.text.map((line, i) => <i key={i}>{line}</i>) : x.text.join(" / ")}
        </button>
      ))}
    </div>
  );
}
