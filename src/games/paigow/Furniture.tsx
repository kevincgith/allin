import type { CSSProperties } from "react";
import { TileBack } from "../../cards/Tile";
import { DICE } from "./layout";

// The wall: eight stacks of four, taken from the left as they're dealt.
// `gone`: how many have been; `fresh`: just now, one after another.
export function Wall({ x, y, w, step, stays, gone, fresh, small }: { x: number; y: number; w: number; step: number; stays: boolean; gone: number; fresh: boolean; small: boolean }) {
  return (
    <div className={`wall${gone && !stays ? " cleared" : ""}${fresh ? " fresh" : ""}`} style={{ left: x, top: y, "--step": `${step}px` } as CSSProperties} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className={`stack4${i < gone ? (small ? " half" : " gone") : ""}`} style={{ left: (i - 3.5) * step - w / 2, width: w, "--at": `${DICE + i * 170}ms` } as CSSProperties}><TileBack /></div>
      ))}
    </div>
  );
}

const DOTS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
// Which way each face looks, and so how to turn the die to show it.
const FACES = [[1, "rotateY(0deg)"], [6, "rotateY(180deg)"], [2, "rotateX(90deg)"], [5, "rotateX(-90deg)"], [3, "rotateY(90deg)"], [4, "rotateY(-90deg)"]] as const;
const TURN: Record<number, readonly [x: number, y: number]> = { 1: [0, 0], 6: [0, 180], 2: [-90, 0], 5: [90, 0], 3: [0, -90], 4: [0, 90] };

// Three dice, thrown across the table: ones and fours in red, as they are here.
export function Dice({ values, x, y, size, fresh, stays }: { values: readonly number[]; x: number; y: number; size: number; fresh: boolean; stays: boolean }) {
  return (
    <div className={`dice${fresh ? " fresh" : ""}${stays ? "" : " cleared"}`} style={{ left: x, top: y, "--d": `${size}px` } as CSSProperties} role="img" aria-label={values.join(" ")}>
      {values.map((n, i) => (
        <div key={i} className="die" style={{ left: [-0.62, 0.62, 0][i]! * size, top: [0.42, 0.5, -0.66][i]! * size, "--rx": `${TURN[n]![0]}deg`, "--ry": `${TURN[n]![1]}deg`, "--i": i, "--lean": `${[-14, 11, 4][i]}deg` } as CSSProperties}>
          <div>
            {FACES.map(([f, turn]) => (
              <svg key={f} viewBox="-2 -2 4 4" style={{ transform: `${turn} translateZ(${size / 2}px)` }}>
                <rect x="-2" y="-2" width="4" height="4" rx="0.5" fill="#fdf8ea" />
                {DOTS[f]!.map(([dx, dy], k) => <circle key={k} cx={dx * 0.98} cy={dy * 0.98} r={f === 1 ? 0.72 : 0.42} fill={f === 1 || f === 4 ? "#c9202e" : "#1c1d22"} />)}
              </svg>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
