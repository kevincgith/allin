import type { CSSProperties } from "react";
import { amount } from "./amount";

export const Chip = () => <i className="chip" />;

// What a sum looks like in chips: the fewest, biggest first, in piles of a
// kind. (Never more than a few: the figure beside it says how much.)
const KINDS = [[5000, "#d8892b"], [1000, "#2f8a57"], [500, "#7a3fa0"], [100, "#33363e"], [50, "#c4323b"], [10, "#3b6fb5"]] as const;
const piles = (n: number, most: number, high: number) =>
  KINDS.flatMap(([worth, colour]) => {
    const many = Math.floor(n / worth);
    n -= many * worth;
    return many ? [{ colour, many: Math.min(high, many) }] : [];
  }).slice(0, most);

// `w`: a chip's width.
export function Stack({ n, w = 18, most = 3, high = 5 }: { n: number; w?: number; most?: number; high?: number }) {
  const all = piles(n, most, high);
  if (!all.length) return null;
  const tallest = Math.max(...all.map((p) => p.many));
  const thick = 5;
  const width = all.length * 19 + 1;
  const height = tallest * thick + 13;
  return (
    <svg className="stack" viewBox={`0 0 ${width} ${height}`} width={(width * w) / 20} height={(height * w) / 20} aria-hidden="true">
      {all.map((p, k) => Array.from({ length: p.many }, (_, i) => {
        const x = k * 19 + 10 + (((i * 7 + k * 3) % 3) - 1) * 0.5;
        const y = height - 6.5 - (i + 1) * thick;
        return (
          <g key={`${k}-${i}`}>
            <path d={`M${x - 9} ${y}v${thick}a9 5.5 0 0 0 18 0v${-thick}`} fill={p.colour} stroke="rgb(0 0 0 / 0.45)" strokeWidth="0.6" />
            <path d={`M${x - 1.8} ${y + 5.4}v${thick}h3.6v${-thick}M${x - 8} ${y + 2.6}v${thick}l2.3 1.5v${-thick}M${x + 8} ${y + 2.6}v${thick}l-2.3 1.5v${-thick}`} fill="#fff4d9" />
            <ellipse cx={x} cy={y} rx="9" ry="5.5" fill={p.colour} stroke="rgb(255 255 255 / 0.35)" strokeWidth="0.6" />
            <ellipse cx={x} cy={y} rx="5.4" ry="3.2" fill="none" stroke="#fff4d9" strokeWidth="1.3" strokeDasharray="2.4 1.2" />
          </g>
        );
      }))}
    </svg>
  );
}

// A bet, slid out from whoever made it. (A raise comes out afresh.)
export const Bet = ({ n, at, from }: { n: number; at: Point; from: Point }) => (
  <div key={n} className="bet" style={{ left: at.x, top: at.y, "--dx": `${from.x - at.x}px`, "--dy": `${from.y - at.y}px` } as CSSProperties}><Stack n={n} most={2} />{amount(n)}</div>
);

interface Point { x: number; y: number }

// Chips on their way from one place to another.
export function Flights({ all }: { all: { from: Point; to: Point; wait?: number }[] }) {
  return all.flatMap((f, i) =>
    [0, 1, 2, 3, 4].map((k) => (
      <span
        key={`${i}-${k}`}
        className="flight"
        style={{ left: f.from.x + ((k * 7) % 11) - 5, top: f.from.y + ((k * 5) % 9) - 4, "--dx": `${f.to.x - f.from.x}px`, "--dy": `${f.to.y - f.from.y}px`, animationDelay: `calc(${(f.wait ?? 0) + k * 60}ms * var(--pace, 1))` } as CSSProperties}
      >
        <Stack n={KINDS[(k + i) % 5 + 1]![0]} w={21} />
      </span>
    )),
  );
}
