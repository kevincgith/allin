import { memo, useLayoutEffect, useRef } from "react";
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
      className={`table-card${p.lifted ? " lifted" : ""}${p.turns ? " turns" : ""}`}
      data-card={p.tap ? p.card : undefined}
      style={{ width: size, height: size * CARD_RATIO, transform: transform(p, size), zIndex: p.z, opacity: p.opacity ?? 1, transition: `transform ${p.tap ? Math.min(ms, 220) : ms}ms ${EASE}, opacity ${ms}ms` }}
    >
      {p.card === null ? <CardBack /> : p.turns ? <div className="turned"><CardFace card={p.card} /></div> : <CardFace card={p.card} />}
    </div>
  );
});

const cardAt = (x: number, y: number): number | null => {
  const at = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-card]")?.dataset.card;
  return at === undefined ? null : Number(at);
};

// All the cards on a table. They only ever get new places, never new
// parents, so any card can move from anywhere to anywhere. Tap a card to
// pick it, or slide across several: the first one touched says whether the
// rest are picked or put back, and a slide may start beside the hand.
export function CardLayer({ cards, size, ms, picked, onPick, onSwept }: { cards: PlacedCard[]; size: number; ms: number; picked: readonly number[]; onPick: (card: number, on: boolean) => void; onSwept?: (() => void) | undefined }) {
  const slide = useRef<{ x: number; y: number; on: boolean | null; last: number | null; picked: number } | null>(null);
  const touch = (x: number, y: number) => {
    const s = slide.current!;
    const c = cardAt(x, y);
    if (c === null || c === s.last) return;
    s.on ??= !picked.includes(c);
    s.last = c;
    if (s.on) s.picked++;
    onPick(c, s.on);
  };
  const end = () => {
    if (slide.current && slide.current.picked > 1) onSwept?.();
    slide.current = null;
  };
  return (
    <div
      className="card-layer"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        slide.current = { x: e.clientX, y: e.clientY, on: null, last: null, picked: 0 };
        touch(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        const s = slide.current;
        if (!s) return;
        // Every card on the way, however fast the finger went.
        const [dx, dy] = [e.clientX - s.x, e.clientY - s.y];
        const steps = Math.ceil(Math.hypot(dx, dy) / 8);
        for (let i = 1; i <= steps; i++) touch(s.x + (dx * i) / steps, s.y + (dy * i) / steps);
        s.x = e.clientX;
        s.y = e.clientY;
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={end}
    >
      {[...cards].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => (
        <TableCard key={p.id} p={p} size={size} ms={ms} />
      ))}
    </div>
  );
}
