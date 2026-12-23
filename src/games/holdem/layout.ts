import type { Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/holdem/game";
import { arch, seatSize, tableShape } from "../../table/shape";
import { CARD_RATIO, type PlacedCard, row, type Spot } from "../../table/place";

// Everyone else across the top, the board between, your two by your thumb.
// `up` is how many of the board's cards show; `win`, the cards that won.
export function layoutTable(v: View, W: number, H: number, up: number, open: boolean, win: ReadonlySet<Card> | null) {
  const me = v.seat ?? 0;
  const low = H < 480;
  const wide = Math.min((W - (low ? 0 : 30)) / 3, 230);
  const top = low ? 40 : H < 720 ? 84 : 92;
  const back = low ? 0 : arch(H);
  const down = 30 + seatSize(H) / 2; // from a face to the cards under it
  const seats = [0, 1, 2, 3].map((s) => {
    const i = [0, 2, 1, 0][(s - me + 4) % 4]!; // on your right, across, on your left
    return s === me ? { x: W / 2, y: H * 0.7 } : { x: W / 2 + (i - 1) * wide, y: top - (i === 1 ? back : 0) };
  });
  const small = low ? 32 : H < 720 ? 38 : Math.min(50, W * 0.12);
  const theirs = top + down + (small * CARD_RATIO) / 2;
  const under = theirs + (small * CARD_RATIO) / 2;

  const controls = H - 8;
  const floor = controls - 106;
  // The board's top: nearer the middle where there's room to spare.
  const from = under + (low ? 38 : 68 + Math.max(0, Math.min(50, (H - 720) * 0.32)));
  const boardW = low ? Math.min(56, (floor - from) / CARD_RATIO) : Math.min((W - 50) / 5.25, (floor - from - 50) / 2.35 / CARD_RATIO, 84);
  const boardY = from + (boardW * CARD_RATIO) / 2;
  const left = low ? W * 0.34 : W / 2;
  const room = low ? floor - from : floor - boardY - (boardW * CARD_RATIO) / 2 - 46;
  const mineW = Math.min(low ? 62 : W * 0.27, room / CARD_RATIO, 112);
  const mineX = low ? W * 0.655 : W / 2;
  const mineY = low ? floor - (mineW * CARD_RATIO) / 2 : floor - 6 - (mineW * CARD_RATIO) / 2 - Math.max(0, room - mineW * CARD_RATIO) * 0.4;

  const deck: Spot = { x: W / 2, y: boardY, w: boardW, angle: 0 };
  const cards: PlacedCard[] = [];
  const part = (c: Card) => (win ? (win.has(c) ? { lifted: true } : { faded: true }) : {});
  row(5, left, boardW * 1.05).slice(0, up).forEach((x, i) => {
    const c = v.board[i]!;
    cards.push({ id: `t${i}`, card: c, x, y: boardY, w: boardW, angle: 0, z: 20 + i, from: { ...deck, x: low ? -boardW : W + boardW, w: boardW * 0.7 }, flips: true, delay: i < 3 ? i * 110 : 0, ...part(c) });
  });
  for (let s = 0; s < 4; s++) {
    const own = s === me;
    const w = own ? mineW : small;
    const at = own ? { x: mineX, y: mineY } : { x: seats[s]!.x, y: seats[s]!.y + down + (small * CARD_RATIO) / 2 };
    const hole = own || open ? v.hole[s] : null;
    row(2, at.x, w * (own ? 1.05 : 1.03)).forEach((x, i) => {
      const c = hole ? hole[i]! : null;
      const gone = v.folded[s] && !own; // thrown in
      cards.push({ id: `h${s}-${i}`, card: c, ...(gone ? { x: left, y: boardY - boardW * 0.6 } : { x, y: at.y }), w, angle: gone ? 50 : 0, z: (own ? 100 : 40) + s * 2 + i, turns: true, flips: own, opacity: gone ? 0 : own && v.folded[s] ? 0.45 : 1, from: deck, delay: (i * 4 + ((s - v.button + 3) % 4)) * 70, ...(c !== null && win && !v.folded[s] ? part(c) : {}) });
    });
  }
  const mineTop = mineY - (mineW * CARD_RATIO) / 2;
  return {
    size: Math.max(boardW, mineW), cards, seats, controls, low,
    foot: seats.map((s) => s.y + down + small * CARD_RATIO),
    shape: tableShape(W, controls, top - back, { dx: wide, dy: back }),
    bank: low || (W - mineW * 2.05) / 2 < 62 ? null : { x: (W - mineW * 2.05) / 4 + 2, y: mineY + (mineW * CARD_RATIO) / 2 },
    print: { left: left - boardW * 2.6 - 7, top: boardY - (boardW * CARD_RATIO) / 2 - 7, width: boardW * 5.2 + 14, height: boardW * CARD_RATIO + 14 },
    pot: { x: low ? (W - wide) / 2 : left, y: low ? from - 13 : from - 19 },
    slots: row(5, left, boardW * 1.05).slice(up).map((x) => ({ left: x, top: boardY, width: boardW })),
    mine: { x: mineX, y: mineY },
    tag: low ? { x: mineX + mineW * 1.05 + 46, y: mineY + 28 } : { x: mineX, y: mineTop - 16 },
    bet: low ? { x: mineX + mineW * 1.05 + 46, y: mineY } : { x: Math.min(W - 56, mineX + mineW * 1.05 + (W / 2 - mineW * 1.05) / 2), y: mineY },
  };
}
