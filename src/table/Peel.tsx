import type { Card } from "@allin/shared/cards/card";
import { type CSSProperties, useRef, useState } from "react";
import { type CardSet, PLAYING } from "../cards/sets";

// A card lying face down that you turn up yourself: drag its near edge away
// from you and what's under it shows, a little at a time.
export function Peel({ card, x, y, w, after, onLift, onOpen, set = PLAYING }: { set?: CardSet; card: Card; after: number; x: number; y: number; w: number; onLift: (up: boolean) => void; onOpen: () => void }) {
  const { Face, Back, ratio } = set;
  const h = w * ratio;
  const from = useRef<number | null>(null);
  const [lift, setLift] = useState(0); // how much of the card is turned up
  const to = (clientY: number) => Math.max(0, Math.min(h, (from.current! - clientY) / 2 + 3));
  const drop = (n: number) => {
    from.current = null;
    onLift(false);
    if (n > h * 0.42) onOpen();
    setLift(0);
  };
  return (
    <div
      className={`peel${lift === 0 ? " idle" : ""}`}
      style={{ left: x - w / 2, top: y - h / 2, width: w, height: h, "--after": `${after}s` } as CSSProperties}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = e.clientY;
        onLift(true);
      }}
      onPointerMove={(e) => from.current !== null && setLift(to(e.clientY))}
      onPointerUp={(e) => from.current !== null && drop(to(e.clientY))}
      onPointerCancel={() => drop(0)}
    >
      <div style={{ clipPath: `inset(0 0 ${lift}px 0)` }}>
        <Back />
      </div>
      {lift > 0 && (
        // The part turned up: the card's lowest strip, seen from below.
        <div className="under" style={{ top: h - 2 * lift, height: lift, bottom: "auto", transform: "scaleY(-1)" }}>
          <div style={{ top: lift - h, height: h }}>
            <Face card={card} />
          </div>
        </div>
      )}
    </div>
  );
}
