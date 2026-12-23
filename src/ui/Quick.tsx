// A row of ready-made choices over the status line, or in place of its words
// where there's no room above: a tap picks one.
export function Quick({ all }: { all: readonly { key: string; text: string; on?: boolean; pick: () => void }[] }) {
  return (
    <div className="quick">
      {all.map((x) => (
        <button key={x.key} className={x.on ? "on" : ""} aria-pressed={x.on} onClick={x.pick}>{x.text}</button>
      ))}
    </div>
  );
}
