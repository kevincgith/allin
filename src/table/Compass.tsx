import type { CSSProperties, ReactNode } from "react";
import { type TurnTime, useSeconds } from "./clock";

const run = (t: TurnTime) => ({ "--from": 1 - t.left / t.total, "--ms": `${t.left}ms` }) as CSSProperties;

// The time left, round a player's face.
export const TurnRing = ({ time }: { time: TurnTime }) => (
  <svg className="turn-ring" viewBox="0 0 100 100" aria-hidden="true" style={run(time)}>
    <circle cx="50" cy="50" r="47" pathLength="1" />
  </svg>
);

const Seconds = ({ time }: { time: TurnTime }) => <>{useSeconds(time.left, false)}</>;

export interface CompassSpot { x: number; y: number; size: number }

// In the middle of the table: a light toward whoever's turn it is, and the
// seconds they have. `sides`: each seat's side, 0 nearest you, then on round
// to your right.
export function Compass({ x, y, size, sides, turn, time, children }: CompassSpot & { sides: readonly number[]; turn: number | null; time: TurnTime | null; children: ReactNode }) {
  return (
    <div className="compass" style={{ left: x, top: y, width: size, height: size, fontSize: size }} aria-hidden="true">
      {time && (
        <svg key={time.key} viewBox="0 0 100 100" style={run(time)}>
          <path d="M50 2H76A22 22 0 0 1 98 24V76A22 22 0 0 1 76 98H24A22 22 0 0 1 2 76V24A22 22 0 0 1 24 2H50" pathLength="1" />
        </svg>
      )}
      {sides.map((side, seat) => <i key={seat} className={turn === seat ? "on" : ""} style={{ rotate: `${-side * 90}deg` }} />)}
      <b>{time ? <Seconds key={time.key} time={time} /> : children}</b>
    </div>
  );
}
