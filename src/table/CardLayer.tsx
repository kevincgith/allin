import { memo, useLayoutEffect, useRef, useState } from "react";
import { type CardSet, PLAYING } from "../cards/sets";
import { pace } from "../settings";
import type { PlacedCard, Spot } from "./place";

const EASE = "cubic-bezier(.22,.9,.3,1)";
const SPRING = "cubic-bezier(.3,1.45,.5,1)";
const LEAVE = 300; // ms for the last hand to be gathered up

// The cards of a hand that's over, gathered off the top of the table while
// the next is dealt. (A copy: the real ones are already gone.)
function gather(layer: HTMLElement) {
  const stage = layer.parentElement;
  if (!stage?.isConnected || !pace()) return;
  const copy = layer.cloneNode(true) as HTMLElement;
  copy.classList.add("leaving");
  stage.append(copy);
  const ms = LEAVE * pace();
  const { width } = stage.getBoundingClientRect();
  const all = [...copy.children].map((card, i) => {
    const w = (card as HTMLElement).offsetWidth;
    return card.animate([{}, { transform: `translate3d(${(width - w) / 2}px,${-w * 2}px,0) rotate(${(i % 7) * 8 - 24}deg) scale(0.5)`, opacity: 0.6 }], { duration: ms, delay: (i % 13) * 7, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }).finished;
  });
  void Promise.allSettled(all).then(() => copy.remove());
}

// Every card is drawn at the layer's full size and scaled down from it, so
// growing or shrinking on the way somewhere stays sharp and smooth.
const transform = (s: Spot, size: number, ratio: number) =>
  `translate3d(${(s.x - size / 2).toFixed(1)}px,${(s.y - (size * ratio) / 2).toFixed(1)}px,0) rotate(${s.angle.toFixed(1)}deg) scale(${(s.w / size).toFixed(3)})`;

// A card thrown or carried is nearer you on the way: it swells a little.
const carry = (el: HTMLElement, ms: number, delay: number) => el.animate([{ scale: 1 }, { scale: 1.13, offset: 0.4 }, { scale: 1 }], { duration: ms, delay, easing: "ease-out" });

const TableCard = memo(function TableCard({ p, size, ms, set }: { p: PlacedCard; size: number; ms: number; set: CardSet }) {
  const { Face, Back, ratio } = set;
  const ref = useRef<HTMLDivElement>(null);
  // On its first showing only: arrive from somewhere, face down if it was
  // dealt, once the last hand has been gathered up.
  const [arrival] = useState({ p, size, ms, ratio });
  const flips = arrival.ms > 0 && !!arrival.p.from && !!arrival.p.flips && arrival.p.card !== null;
  useLayoutEffect(() => {
    const { p, size, ms, ratio } = arrival;
    const el = ref.current!;
    if (!p.from || ms === 0) return;
    const lead = el.closest(".stage")?.querySelector(".leaving") ? LEAVE * pace() : 0;
    const delay = (p.delay ?? 0) + lead;
    el.style.setProperty("--flip", `${Math.round(delay + ms * 0.62)}ms`);
    if (p.emerges && delay) el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: delay });
    const spin = p.z % 2 ? 28 : -22;
    el.animate([{ transform: transform({ ...p.from, angle: p.from.angle + spin }, size, ratio) }, { transform: transform(p, size, ratio) }], { duration: ms, delay, easing: EASE, fill: "backwards" });
    carry(el, ms, delay);
  }, [arrival]);
  // Later on, a long way to go is a throw too, over the buttons on its way.
  const at = useRef({ x: p.x, y: p.y });
  useLayoutEffect(() => {
    const far = Math.hypot(p.x - at.current.x, p.y - at.current.y) > size * 1.2;
    at.current = { x: p.x, y: p.y };
    if (!far || !ms) return;
    carry(ref.current!, ms, 0);
    ref.current!.animate([{ zIndex: 500 + p.z }, { zIndex: 500 + p.z }], ms * 0.8);
  }, [p.x, p.y, p.z, size, ms]);
  const move = p.tap ? `transform ${Math.min(ms, 200)}ms ${SPRING}` : `transform ${ms}ms ${EASE}`;
  return (
    <div
      ref={ref}
      className={`table-card ${set.id}${p.lifted ? " lifted" : ""}${p.turns ? " turns" : ""}${p.faded ? " faded" : ""}${p.best ? " best" : ""}${p.past ? " past" : ""}`}
      data-card={p.tap ? p.card : undefined}
      style={{ width: size, height: size * ratio, transform: transform(p, size, ratio), zIndex: p.z, opacity: p.opacity ?? 1, visibility: p.hidden ? "hidden" : undefined, transition: `${move}, opacity ${ms}ms, scale 0.16s, rotate 0.16s, box-shadow 0.16s, filter 0.3s` }}
    >
      {flips ? (
        <div className="flips">
          <Face card={p.card!} w={p.w} />
          <Back />
        </div>
      ) : p.card === null ? <Back /> : p.turns ? <div className="turned"><Face card={p.card} w={p.w} /></div> : <Face card={p.card} w={p.w} />}
    </div>
  );
});

const cardAt = (x: number, y: number): number | null => {
  const at = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-card]")?.dataset.card;
  return at === undefined ? null : Number(at);
};

// Where cards are arranged by hand: a card follows the finger, with any
// others picked along with it. `at` is the card whose place it's over.
export interface Arrange {
  over: (cards: readonly number[], at: number | null) => void;
  drop: (cards: readonly number[], at: number | null) => void;
}
interface Drag { x: number; y: number; card: number; all: readonly number[]; els: HTMLElement[]; places: PlacedCard[]; left: number; top: number; last: number; tilt: number; moved: boolean; at: number | null }

// All the cards on a table. They only ever get new places, never new
// parents, so any card can move from anywhere to anywhere. Tap a card to
// pick it, or slide across several: the first one touched says whether the
// rest are picked or put back, and a slide may start beside the hand.
export function CardLayer({ cards, size, ms, picked, onPick, onSwept, arrange, set = PLAYING }: { set?: CardSet | undefined; cards: PlacedCard[]; size: number; ms: number; picked: readonly number[]; onPick: (card: number, on: boolean) => void; onSwept?: (() => void) | undefined; arrange?: Arrange | undefined }) {
  const slide = useRef<{ x: number; y: number; on: boolean | null; last: number | null; picked: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = layer.current!;
    const born = performance.now();
    return () => {
      if (performance.now() - born > 600) gather(el);
    };
  }, []);
  // The place under the finger, from where the cards lay when it set off
  // (they make room as it goes), with some reach beyond each.
  const placeAt = (d: Drag, x: number, y: number): number | null => {
    let [best, near] = [null as number | null, Infinity];
    for (const p of d.places) {
      const [dx, dy] = [Math.abs(x - d.left - p.x) / p.w, Math.abs(y - d.top - p.y) / (p.w * set.ratio)];
      if (dx < 1.7 && dy < 0.62 && dx + dy * 3 < near) [best, near] = [p.card, dx + dy * 3];
    }
    return best;
  };
  const carryTo = (x: number, y: number) => {
    const d = drag.current!;
    const [dx, dy] = [x - d.x, y - d.y];
    if (!d.moved && Math.hypot(dx, dy) < 9) return;
    if (!d.moved) for (const el of d.els) el.classList.add("held");
    d.moved = true;
    // It leans into the way it's going.
    d.tilt = d.tilt * 0.8 + Math.max(-14, Math.min(14, (x - d.last) * 1.6)) * 0.2;
    d.last = x;
    for (const el of d.els) {
      el.style.translate = `${dx}px ${dy}px`;
      el.style.rotate = `${d.tilt.toFixed(1)}deg`;
    }
    const at = placeAt(d, x, y);
    if (at !== d.at) arrange!.over(d.all, (d.at = at));
  };
  const drop = (x: number, y: number, off = false) => {
    const d = drag.current!;
    drag.current = null;
    for (const el of d.els) {
      el.classList.remove("held");
      el.style.translate = el.style.rotate = "";
      // From the finger to wherever it now belongs.
      if (ms && d.moved) el.animate([{ translate: `${x - d.x}px ${y - d.y}px` }, { translate: "0 0" }], { duration: 260, easing: EASE });
    }
    if (d.moved) arrange!.drop(d.all, off ? null : d.at);
    else if (!off) onPick(d.card, !picked.includes(d.card));
  };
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
      ref={layer}
      className="card-layer"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        if (arrange) {
          const el = (e.target as Element).closest<HTMLElement>("[data-card]");
          if (!el || drag.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const card = Number(el.dataset.card);
          const all = picked.includes(card) ? picked : [card];
          const { left, top } = e.currentTarget.getBoundingClientRect();
          const els = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-card]")].filter((x) => all.includes(Number(x.dataset.card)));
          drag.current = { x: e.clientX, y: e.clientY, card, all, els, places: cards.filter((p) => p.tap), left, top, last: e.clientX, tilt: 0, moved: false, at: null };
          el.classList.add("held");
          return;
        }
        slide.current = { x: e.clientX, y: e.clientY, on: null, last: null, picked: 0 };
        touch(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (drag.current) return carryTo(e.clientX, e.clientY);
        const s = slide.current;
        if (!s) return;
        // Every card on the way, however fast the finger went.
        const [dx, dy] = [e.clientX - s.x, e.clientY - s.y];
        const steps = Math.ceil(Math.hypot(dx, dy) / 8);
        for (let i = 1; i <= steps; i++) touch(s.x + (dx * i) / steps, s.y + (dy * i) / steps);
        s.x = e.clientX;
        s.y = e.clientY;
      }}
      onPointerUp={(e) => {
        if (!drag.current) return end();
        carryTo(e.clientX, e.clientY);
        drop(e.clientX, e.clientY);
      }}
      onPointerCancel={(e) => (drag.current ? drop(e.clientX, e.clientY, true) : end())}
      onPointerLeave={end}
    >
      {[...cards].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => (
        <TableCard key={p.id} p={p} size={size} ms={ms} set={set} />
      ))}
    </div>
  );
}
