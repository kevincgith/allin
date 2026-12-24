import { idOf, pipsOf, type Tile } from "@allin/shared/games/paigow/tiles";
import { memo, useId } from "react";
import { useWords } from "../i18n";
import { PIPS, TILE_H, TILE_NAMES, TILE_W } from "./tileShape";

// A 牌九 tile, drawn from nothing but its pips: ones and fours in red, the
// rest in white, and half of each six on 天. Its name is small in the middle,
// as an index is on a card, wherever there's room to read it. `w`: how wide it's shown.
const WHITE = ["#ffffff", "#cfcabd"] as const;
const RED = ["#ff5a52", "#c81f28"] as const;

const Body = ({ id }: { id: string }) => (
  <>
    <defs>
      <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3b3c44" />
        <stop offset="0.35" stopColor="#1f2026" />
        <stop offset="1" stopColor="#0f1013" />
      </linearGradient>
      {([["w", WHITE], ["r", RED]] as const).map(([k, [light, dark]]) => (
        <radialGradient key={k} id={id + k} cx="0.5" cy="0.62" r="0.62">
          <stop offset="0.45" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      ))}
    </defs>
    <rect x="1" y="1" width={TILE_W - 2} height={TILE_H - 2} rx="13" fill={`url(#${id}b)`} stroke="#08090b" strokeWidth="2" />
    <rect x="4" y="3.5" width={TILE_W - 8} height={TILE_H - 8} rx="10.5" fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="1.6" />
  </>
);

export const TileFace = memo(function TileFace({ card, w = 48 }: { card: Tile; w?: number }) {
  const t = useWords();
  const id = useId();
  const [top, bottom] = pipsOf(card);
  const size = Math.max(19.5, 1150 / Math.max(w, 1)); // (never under 11 points)
  const name = t(TILE_NAMES[idOf(card)]);
  const half = (n: number, y: number, turned: boolean) =>
    PIPS[n]!.map(([dx, dy], i) => {
      const red = n === 1 || n === 4 || (idOf(card) === "heaven" && (dx < 0) !== turned);
      const r = n === 1 ? 17 : 12.5;
      return <circle key={`${y}-${i}`} cx={50 + dx} cy={y + (turned ? -dy : dy)} r={r} fill={`url(#${id}${red ? "r" : "w"})`} stroke="#000" strokeOpacity="0.55" strokeWidth="1.5" />;
    });
  return (
    <svg className="card" viewBox={`0 0 ${TILE_W} ${TILE_H}`} role="img" aria-label={`${name} ${top}-${bottom}`}>
      <Body id={id} />
      {half(top, 54, false)}
      {half(bottom, TILE_H - 54, true)}
      {w >= 44 && <text x="50" y={120 + size * 0.35} textAnchor="middle" fontSize={size} fontWeight="700" letterSpacing="-0.2" fill="#e8bd62">{name}</text>}
    </svg>
  );
});

export const TileBack = memo(function TileBack() {
  const id = useId();
  return (
    <svg className="card" viewBox={`0 0 ${TILE_W} ${TILE_H}`} aria-hidden="true">
      <Body id={id} />
      <rect x="13" y="13" width="74" height={TILE_H - 26} rx="6" fill="none" stroke="#c9994f" strokeWidth="2.4" strokeOpacity="0.85" />
      <path d="M50 88L71 120L50 152L29 120Z" fill="none" stroke="#c9994f" strokeWidth="3" />
      <path d="M50 103L61 120L50 137L39 120Z" fill="#c9994f" />
      <path d="M50 34L58 46L50 58L42 46ZM50 182L58 194L50 206L42 194Z" fill="#c9994f" fillOpacity="0.6" />
    </svg>
  );
});
