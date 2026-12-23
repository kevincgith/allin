// What stands on a blackjack table, and what's printed on it.
import { CardBack } from "../../cards/PlayingCard";
import type { Spot } from "../../table/place";

// Cards come out of the front of it.
export const Shoe = ({ x, y }: Spot) => (
  <div className="shoe" style={{ left: x, top: y }} aria-hidden="true"><div><CardBack /></div></div>
);

const COLOURS = ["#d8892b", "#7a3fa0", "#33363e", "#c4323b", "#3b6fb5", "#2f8a57"];
export const Tray = ({ x, y }: { x: number; y: number }) => (
  <div className="tray" style={{ left: x, top: y }} aria-hidden="true">
    {[...COLOURS, ...COLOURS].map((c, i) => <i key={i} style={{ color: c }} />)}
  </div>
);

export const Rules = ({ x, y, w, lines }: { x: number; y: number; w: number; lines: [string, string, string] }) => (
  <svg className="felt-rules" viewBox="0 0 400 110" style={{ left: x, top: y, width: w }} aria-hidden="true">
    <defs>
      <path id="arc-1" d="M10 22Q200 74 390 22" />
      <path id="arc-2" d="M30 52Q200 98 370 52" />
      <path id="arc-3" d="M50 76Q200 118 350 76" />
    </defs>
    {lines.map((line, i) => <text key={i} className={`line-${i}`}><textPath href={`#arc-${i + 1}`} startOffset="50%">{line}</textPath></text>)}
  </svg>
);
