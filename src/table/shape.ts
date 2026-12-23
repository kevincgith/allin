// The size and shape of the table every game is played on.
export interface TableShape { left: number; top: number; width: number; height: number; bend: number }

export const RAIL = 44; // the near side's depth: the status line lies on it

// A player's face. Everything round it is placed from its middle.
export const seatSize = (H: number): number => (H >= 720 ? 62 : 54);

// How far the player across sits behind the two beside them, where everyone's
// along the top: the table's far side is curved.
export const arch = (H: number): number => (H >= 720 ? 34 : H >= 620 ? 18 : 0);

// `top`: where the far rail runs. `side`: where players sit beside the one
// across, and how much nearer you: the curve passes under them.
export function tableShape(W: number, controls: number, top: number, side?: { dx: number; dy: number }, whole = false): TableShape {
  const width = whole ? W - 8 : Math.min(W - 12, 960);
  let bend = Math.min(130, (controls - top) * 0.3);
  if (side) bend = side.dy ? Math.min(230, side.dy / (1 - Math.sqrt(Math.max(0.05, 1 - (side.dx / (width / 2)) ** 2)))) : 46;
  return { left: (W - width) / 2, top: top - 7, width, height: controls - 53 - top + 7, bend };
}
