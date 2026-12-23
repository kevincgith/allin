import type { ReactNode } from "react";

const ICONS = {
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  menu: "M4 7h16M4 12h16M4 17h16",
  say: "M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 4v-4H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z",
  close: "M6 6l12 12M18 6L6 18",
  hint: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z",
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
export function Sheet({ title, onClose, children, foot }: { title: ReactNode; onClose?: () => void; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet" role="dialog">
        <i className="grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          {onClose && (
            <button className="round" onClick={onClose} aria-label="Close">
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
