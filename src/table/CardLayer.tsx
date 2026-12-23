import { memo, type PointerEvent, useLayoutEffect, useRef } from "react";
import { CardBack, CardFace } from "../cards/PlayingCard";
import { CARD_RATIO, type PlacedCard, type Spot } from "./place";

const EASE = "cubic-bezier(.22,.9,.3,1)";

// Every card is drawn at the layer's full size and scaled down from it, so
// growing or shrinking on the way somewhere stays sharp and smooth.
const transform = (s: Spot, size: number) =>
  `translate3d(${(s.x - size / 2).toFixed(1)}px,${(s.y - (size * CARD_RATIO) / 2).toFixed(1)}px,0) rotate(${s.angle.toFixed(1)}deg) scale(${(s.w / size).toFixed(3)})`;

const TableCard = memo(function TableCard({ p, size, ms }: { p: PlacedCard; size: number; ms: number }) {
  const ref = useRef<HTMLDivElement>(null);
  // On its first showing only: arrive from somewhere.
  const arrival = useRef({ p, size, ms });
  useLayoutEffect(() => {
    const { p, size, ms } = arrival.current;
    if (!p.from || ms === 0) return;
    ref.current!.animate([{ transform: transform(p.from, size) }, { transform: transform(p, size) }], {
      duration: ms,
      delay: p.delay ?? 0,
      easing: EASE,
      fill: "backwards",
    });
  }, []);
  return (
    <div
      ref={ref}
      className={`table-card${p.lifted ? " lifted" : ""}`}
      data-card={p.tap ? p.card : undefined}
      style={{ width: size, height: size * CARD_RATIO, transform: transform(p, size), zIndex: p.z, opacity: p.opacity ?? 1, transition: `transform ${p.tap ? Math.min(ms, 220) : ms}ms ${EASE}, opacity ${ms}ms` }}
    >
      {p.card === null ? <CardBack /> : <CardFace card={p.card} />}
    </div>
  );
});

const cardAt = (e: PointerEvent): number | null => {
  const at = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-card]")?.dataset.card;
  return at === undefined ? null : Number(at);
};

// All the cards on a table. They only ever get new places, never new
// parents, so any card can move from anywhere to anywhere. Tap a card to
// pick it, or slide across several.
export function CardLayer({ cards, size, ms, picked, onPick }: { cards: PlacedCard[]; size: number; ms: number; picked: readonly number[]; onPick: (card: number, on: boolean) => void }) {
  const slide = useRef<{ on: boolean; last: number } | null>(null);
  return (
    <div
      className="card-layer"
      onPointerDown={(e) => {
        const c = e.button === 0 ? cardAt(e) : null;
        if (c === null) return;
        slide.current = { on: !picked.includes(c), last: c };
        onPick(c, slide.current.on);
      }}
      onPointerMove={(e) => {
        if (!slide.current) return;
        const c = cardAt(e);
        if (c === null || c === slide.current.last) return;
        slide.current.last = c;
        onPick(c, slide.current.on);
      }}
      onPointerUp={() => (slide.current = null)}
      onPointerCancel={() => (slide.current = null)}
      onPointerLeave={() => (slide.current = null)}
    >
      {[...cards].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => (
        <TableCard key={p.id} p={p} size={size} ms={ms} />
      ))}
    </div>
  );
}
