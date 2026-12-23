import { cardCode, rankOf, suitOf, type Card } from "@allin/shared/cards/card";
import { memo, useId } from "react";
import { courtUrl, isCourt } from "./courts";
import { CARD_H, CARD_W, COURT_CROP, COURT_H, COURT_W, RANK_PATHS, SUIT_COLOURS, SUIT_PATHS } from "./faces";

// One figure from a court card, to fill whatever box it's given.
export function CourtFigure({ card, crop = COURT_CROP, ...box }: { card: Card; crop?: string; x?: number; y?: number; width?: number | string; height?: number | string }) {
  return (
    <svg {...box} viewBox={crop} preserveAspectRatio="xMidYMin slice">
      <image href={courtUrl(card)} width={COURT_W} height={COURT_H} />
    </svg>
  );
}

export const CardFace = memo(function CardFace({ card }: { card: Card }) {
  const suit = suitOf(card);
  const rank = rankOf(card);
  const colour = SUIT_COLOURS[suit];
  return (
    <svg className="card" viewBox={`0 0 ${CARD_W} ${CARD_H}`} role="img" aria-label={cardCode(card)}>
      <rect x="1" y="1" width={CARD_W - 2} height={CARD_H - 2} rx="22" fill="#fffefa" stroke="#c9c4b6" strokeWidth="2" />
      {isCourt(card) ? (
        <CourtFigure card={card} x={76} y={182} width={166} height={158} />
      ) : (
        <path d={SUIT_PATHS[suit]} transform={`translate(${rank === 1 ? 156 : 164} 246) scale(${rank === 1 ? 1.75 : 1.45})`} fill={colour} />
      )}
      <path d={RANK_PATHS[rank]} transform={rank === 10 ? "translate(23 25) scale(1.62 1.8)" : "translate(23 25) scale(1.8)"} fill="none" stroke={colour} strokeWidth="9.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={SUIT_PATHS[suit]} transform="translate(55 172) scale(.66)" fill={colour} />
    </svg>
  );
});

export const CardBack = memo(function CardBack() {
  const id = useId();
  return (
    <svg className="card" viewBox={`0 0 ${CARD_W} ${CARD_H}`} aria-hidden="true">
      <defs>
        <pattern id={id} width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="translate(125 175)">
          <path d="M0 14L14 0L28 14L14 28Z" fill="none" stroke="#d9a441" strokeWidth="1.6" />
          <path d={SUIT_PATHS[0]} transform="translate(14 14) scale(.1)" fill="#d9a441" />
        </pattern>
      </defs>
      <rect x="1" y="1" width={CARD_W - 2} height={CARD_H - 2} rx="22" fill="#fffefb" stroke="#b9b5aa" strokeWidth="2" />
      <rect x="13" y="13" width="224" height="324" rx="13" fill="#7c1626" />
      <rect x="21" y="21" width="208" height="308" rx="8" fill={`url(#${id})`} stroke="#d9a441" strokeWidth="2.5" />
      <circle cx="125" cy="175" r="50" fill="#7c1626" stroke="#d9a441" strokeWidth="4" />
      <path d={SUIT_PATHS[3]} transform="translate(125 175) scale(.6)" fill="#f3d489" />
    </svg>
  );
});
