import { CardBack } from "../cards/PlayingCard";
import { Suit } from "../ui/Suit";
import type { TableShape } from "./shape";

// The table itself: a wooden rail round the felt, with everyone sitting at it.
// The near side is deeper, as it is to you, and holds your name and status.
export function Felt({ shape: s }: { shape: TableShape }) {
  const round = `50% 50% 46px 46px / ${s.bend}px ${s.bend}px 46px 46px`;
  return (
    <div className="rail" style={{ left: s.left, top: s.top, width: s.width, height: s.height, borderRadius: round }}>
      <div className="felt" style={{ borderRadius: round }} />
    </div>
  );
}

// Printed on the cloth, under where the cards go.
export const Mark = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <div className="mark" style={{ left: x, top: y, width: r * 2, height: r * 2, fontSize: r }} aria-hidden="true">
    {(["S", "H", "C", "D"] as const).map((suit) => <Suit key={suit} suit={suit} />)}
    <b>ALL IN</b>
  </div>
);

// The rest of the pack, where cards are dealt from.
export const Deck = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <div className="deck-pile" style={{ left: x, top: y, width: w }} aria-hidden="true">
    {[0, 1, 2, 3].map((i) => <div key={i} style={{ transform: `translateY(${-i * 1.8}px)` }}><CardBack /></div>)}
  </div>
);

// What a table pays, printed on an arc.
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
