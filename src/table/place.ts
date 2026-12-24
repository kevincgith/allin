import type { Card } from "@allin/shared/cards/card";

// Where something is on the table: its middle, width and turn (degrees).
export interface Spot {
  x: number;
  y: number;
  w: number;
  angle: number;
}

export interface PlacedCard extends Spot {
  id: string; // the same card keeps its id wherever it goes
  card: Card | null; // null: face down
  z: number;
  from?: Spot; // where it first appears from
  emerges?: boolean; // not seen till it sets off
  delay?: number; // ms, for cards that arrive one after another
  flips?: boolean; // dealt face down, and turned up as it lands
  opacity?: number;
  hidden?: boolean; // shown some other way for now
  tap?: boolean; // can be picked
  lifted?: boolean;
  faded?: boolean; // no part of what won
  best?: boolean; // the hand to beat
  past?: boolean; // beaten since
  turns?: boolean; // turned over where it lies, when its face is shown
}

export const CARD_RATIO = 1.4;

// `n` places in a row around a middle.
export const row = (n: number, middle: number, step: number): number[] => Array.from({ length: n }, (_, i) => middle + (i - (n - 1) / 2) * step);

// `n` cards held in a fan behind a point, opening toward `facing` degrees
// (0 up, 90 right).
export function fan(n: number, at: { x: number; y: number }, reach: number, w: number, facing: number): Spot[] {
  const spread = Math.min(11, 120 / Math.max(1, n - 1));
  return row(n, facing, spread).map((angle) => {
    const a = (angle * Math.PI) / 180;
    return { x: at.x + Math.sin(a) * reach, y: at.y - Math.cos(a) * reach, w, angle };
  });
}
