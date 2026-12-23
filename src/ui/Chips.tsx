import type { CSSProperties } from "react";

export const Chip = () => <i className="chip" />;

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
        <Chip />
      </span>
    )),
  );
}
