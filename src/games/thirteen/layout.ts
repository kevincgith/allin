import type { Card } from "@allin/shared/cards/card";
import type { View } from "@allin/shared/games/thirteen/game";
import type { Rows } from "@allin/shared/games/thirteen/hands";
import { arch, seatSize, tableShape } from "../../table/shape";
import { CARD_RATIO, fan, type PlacedCard, row, type Spot } from "../../table/place";

const SIZES = [3, 5, 5] as const;

// Your three rows below, big enough to handle; everyone else's side by side
// above. `open` is how many rows have been turned up.
export function layoutTable(v: View, rows: Rows, W: number, H: number, picked: readonly Card[], open: number) {
  const me = v.seat ?? 0;
  const low = W > H * 1.25; // a wide screen: theirs left, yours right
  const short = H < 720;
  const left = low ? Math.max(58, W * 0.04) : 0; // (clear of the way out)
  const across = low ? W * 0.52 - left : W;
  const wide = Math.min((across - (low ? 0 : 26)) / 3, 200);
  const tiny = H < 620 && !v.result; // theirs small till they matter: little room
  const small = Math.min(wide * 0.31, 58, low ? (H - 262) / 3.4 : tiny ? 18 : short ? 30 : 58);
  const tall = small * CARD_RATIO;
  const top = low ? (H < 480 ? 40 : 130) : short ? 84 : 92;
  const back = low ? 0 : arch(H);
  const down = 37 + seatSize(H) / 2; // from a face to the front row
  const seats = [0, 1, 2, 3].map((s) => {
    const i = [0, 2, 1, 0][(s - me + 4) % 4]!; // on your right, across, on your left
    return s === me ? { x: W / 2, y: H * 0.7 } : { x: left + across / 2 + (i - 1) * wide, y: top - (i === 1 ? back : 0) };
  });
  const boards = top + down; // the top of their front rows
  const under = boards + tall * 2.45 + 4; // below their back rows

  // Yours: as large as fits between theirs and the buttons.
  const controls = H - 8;
  // Ready-made layouts get a row of their own only where the cards needn't
  // shrink for it.
  const roomy = !low && H >= 830;
  const quick = roomy && !v.mine && !v.result;
  const foot = roomy ? 170 : 106;
  const from = low ? 14 : under + (tiny ? 14 : short ? 26 : 32);
  const label = low ? 6 : short ? 20 : 25; // above each row
  const room = (controls - foot - from) / 3 - label;
  const mineAcross = low ? W * 0.45 - 86 : W;
  const size = Math.min((mineAcross - (low ? 20 : 46)) / 5.25, room / CARD_RATIO, 96);
  const high = size * CARD_RATIO;
  const x = low ? W - Math.max(16, W * 0.04 - 30) - size * 2.6 : W / 2;
  const slack = Math.max(0, controls - foot - from - 3 * (high + label)) / 2;
  const mineY = (r: number) => from + slack + label + high / 2 + r * (high + label);

  const middle: Spot = { x: W / 2, y: H * 0.42, w: 40, angle: 0 };
  const cards: PlacedCard[] = [];
  rows.forEach((cs, r) => row(SIZES[r]!, x, size * 1.05).forEach((cx, i) => {
    const c = cs[i]!;
    const lifted = picked.includes(c);
    cards.push({ id: `c${c}`, card: c, x: cx, y: mineY(r) - (lifted ? high * 0.08 : 0), w: size, angle: 0, z: 200 + r * 10 + i, tap: !v.mine, lifted, from: middle, flips: true, delay: (r * 5 + i) * 40 });
  }));

  for (let s = 0; s < 4; s++) {
    if (s === me) continue;
    const at = seats[s]!;
    const laid = v.ready[s];
    const held = laid ? [] : fan(13, at, 34 + (seatSize(H) - 54) / 2, 28, 180);
    let k = 0;
    SIZES.forEach((n, r) => {
      const xs = row(n, at.x, Math.min(small * 0.62, (wide - 12 - small) / 4));
      for (let i = 0; i < n; i++, k++) {
        const spot = laid ? { x: xs[i]!, y: at.y + down + tall / 2 + r * tall * 0.72, w: small, angle: 0 } : held[k]!;
        cards.push({ ...spot, id: `b${s}-${k}`, card: v.laid && open > r ? show(v.laid[s]!.rows[r]!)[i]! : null, z: 20 + s * 20 + k, turns: true, from: middle, delay: k * 40 });
      }
    });
  }
  return {
    size, cards, seats, controls, quick,
    foot: seats.map((s) => s.y + down + tall * 2.45 + 4),
    shape: tableShape(W, controls, top - back, { dx: wide, dy: back }, low),
    under,
    tags: SIZES.map((n, r) => (low ? { x: x - size * (n === 3 ? 1.6 : 2.65) - 8, y: mineY(r) } : { x, y: mineY(r) - high / 2 - label / 2 })),
    side: low,
    terse: low && H < 340, // no room for a third line: with a score up, which row it is goes unsaid
  };
}

// A row as it reads best: what makes the hand first, then high to low.
export function show(cards: readonly Card[]): Card[] {
  const rank = (c: Card) => ((c >> 2) + 12) % 13;
  const n = (c: Card) => cards.filter((d) => rank(d) === rank(c)).length;
  const sorted = [...cards].sort((a, b) => n(b) - n(a) || rank(b) - rank(a) || b - a);
  // (A 2 3 4 5 with its ace at the low end.)
  return sorted.map(rank).join() === "12,3,2,1,0" ? [...sorted.slice(1), sorted[0]!] : sorted;
}
