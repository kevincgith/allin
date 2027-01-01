import { type PointerEvent, type ReactNode, useRef } from "react";
import { pace } from "../settings";

const ICONS = {
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  menu: "M4 7h16M4 12h16M4 17h16",
  say: "M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 4v-4H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z",
  add: "M12 5v14M5 12h14",
  up: "M12 19V6M6 12l6-6 6 6",
  down: "M12 5v13M6 12l6 6 6-6",
  stay: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  settings: "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM8 14.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  hint: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5",
  sort: "M7 5v14M4 16l3 3 3-3M14 6h6M14 12h5M14 18h3",
};

// Filled, for the landlord.
export const Crown = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3 7l4.6 4L12 4l4.4 7L21 7l-1.8 11H4.8zM5 19.5h14V21H5z" />
  </svg>
);

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

// A panel over the table. Tapping outside closes it, when it can be closed.
// A panel from the foot of the screen. One that can be closed also goes when
// its top is dragged down, and slides away however it's closed.
export function Sheet({ title, onClose, children, foot }: { title: ReactNode; onClose?: () => void; children: ReactNode; foot?: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; by: number; at: number; speed: number } | null>(null);
  const leaving = useRef(false);
  const close = () => {
    if (!onClose || leaving.current) return;
    if (!pace()) return onClose();
    leaving.current = true;
    const el = sheet.current!;
    el.parentElement!.animate([{}, { backgroundColor: "transparent" }], { duration: 210, fill: "forwards" });
    const from = drag.current?.by ?? 0;
    el.animate([{ transform: `translateY(${from}px)` }, { transform: "translateY(100%)" }], { duration: 210, easing: "cubic-bezier(.4,0,.9,.6)", fill: "forwards" }).onfinish = onClose;
  };
  const grab = (e: PointerEvent<HTMLElement>) => {
    if (!onClose || (e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, by: 0, at: e.timeStamp, speed: 0 };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const by = Math.max(0, e.clientY - d.y);
    d.speed = (by - d.by) / Math.max(1, e.timeStamp - d.at);
    [d.by, d.at] = [by, e.timeStamp];
    sheet.current!.style.transform = `translateY(${by}px)`;
  };
  const drop = () => {
    const d = drag.current;
    if (!d) return;
    if (d.by > 110 || (d.by > 20 && d.speed > 0.5)) return close();
    sheet.current!.style.transform = "";
    if (d.by && pace()) sheet.current!.animate([{ transform: `translateY(${d.by}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,1.2,.4,1)" });
    drag.current = null;
  };
  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet" role="dialog" ref={sheet}>
        {onClose && <i className="grip" />}
        <div className="sheet-head" onPointerDown={grab} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}>
          <h2>{title}</h2>
          {onClose && (
            <button className="round" onClick={close} aria-label="Close">
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="sheet-body">{children}</div>
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}

// One of a few choices, side by side.
export function Choice<T extends string | boolean>({ label, note, value, options, onChange }: { label: string; note?: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="choice">
      <div className="choice-label">
        {label}
        {note && <small>{note}</small>}
      </div>
      <div className="segments">
        {options.map(([v, text]) => (
          <button key={String(v)} className={v === value ? "on" : ""} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function OnOff({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="choice switch">
      <span className="choice-label">
        {label}
        {note && <small>{note}</small>}
      </span>
      <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
