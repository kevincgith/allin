import { firstDealt, type View } from "@allin/shared/games/paigow/game";
import type { Tile } from "@allin/shared/games/paigow/tiles";
import { TILE_RATIO } from "../../cards/tileShape";
import type { PlacedCard, Spot } from "../../table/place";
import { arch, seatSize, tableShape } from "../../table/shape";

// How far things have been turned up once everyone is done.
export const OPEN = { none: 0, mine: 1, players: 2, banker: 3, paid: 4 } as const;
export const DICE = 1150; // ms at medium speed for the dice to come to rest
const STACKS = 8;

// `n` tiles side by side; four of them as two and two, once split.
const spread = (n: number, middle: number, step: number, gap: number): number[] =>
  Array.from({ length: n }, (_, i) => middle + (i - (n - 1) / 2) * step + (n === 4 ? (i < 2 ? -gap / 2 : gap / 2) : 0));

// Everyone else across the top, yours large by your thumb; sideways, theirs
// on the left and yours on the right. `mine`: yours as you've arranged them.
// `pace`: null when the deal isn't news, and nothing need arrive.
export function layoutTable(v: View, mine: readonly Tile[], W: number, H: number, open: number, picked: readonly Tile[] = [], pace: number | null = null) {
  const me = v.seat ?? 0;
  const n = v.settings.small ? 2 : 4;
  const low = H < 480;
  const left = low ? 58 : 0; // (clear of the way out)
  const across = low ? W * 0.56 - left : W;
  const wide = Math.min((across - (low ? 0 : 26)) / 3, 210);
  const small = Math.min((wide - 12) / (n === 4 ? 4.55 : 2.4), low ? 17 : H < 620 ? 18 : H < 720 ? 22 : 30);
  const tall = small * TILE_RATIO;
  const top = low ? 40 : H < 720 ? 84 : 92;
  const back = low ? 0 : arch(H);
  const down = 31 + seatSize(H) / 2;
  const seats = [0, 1, 2, 3].map((s) => {
    const i = [0, 2, 1, 0][(s - me + 4) % 4]!; // on your right, across, on your left
    return s === me ? { x: W / 2, y: H * 0.7 } : { x: left + across / 2 + (i - 1) * wide, y: top - (i === 1 ? back : 0) };
  });
  const foot = seats.map((s) => s.y + down + tall);
  const under = top + down + tall;

  // Yours, over room for the ready-made splits (kept, so nothing jumps).
  const controls = H - 8;
  const floor = controls - 106;
  const quick = !low && n === 4;
  const ground = floor - (quick ? 66 : 0) - 10;
  const label = 40; // over each hand: which it is, and what it's worth
  const from = low ? (H < 340 ? 50 : 54) : under + 44;
  const room = low ? W * 0.44 - 36 : Math.min(W - 24, 460);
  const w = Math.min(room / (n === 4 ? 4.5 : 2.3), (ground - from - label) / TILE_RATIO, low ? 58 : 66);
  const high = w * TILE_RATIO;
  const x = low ? W * 0.56 + (W * 0.44) / 2 - 6 : W / 2;
  const slack = ground - from - label - high;
  const y = ground - high / 2 - (low ? slack / 2 : Math.max(0, slack - 70) / 2.6);
  const step = w * 1.05;
  const gap = w * 0.3;
  const mineX = spread(n, x, step, gap);

  // The wall in the middle, dice beside it. Where there's no room once the
  // tiles are out, they lie where yours will be, and are gone by then.
  const space = low ? floor - under - 42 : y - high / 2 - label - from;
  const stays = space >= 58;
  const stack = low ? 13 : Math.min(24, W / 19, Math.max(17, (space - 14) / TILE_RATIO));
  // (With room to spare it sits high, and your stake lies in front of your tiles.)
  const wallY = !stays ? (low ? y : (from + ground) / 2) : low ? floor - 34 : from + Math.min(space / 2, 46);
  const wallX = (low && stays ? left + across / 2 : x) - 52;
  const stackX = (i: number) => wallX + (i - (STACKS - 1) / 2) * (stack + 2.5);
  const wall = { x: wallX, y: wallY, w: stack, step: stack + 2.5, stays };
  const dice = { x: stackX(STACKS - 1) + stack / 2 + 62, y: wallY, size: low ? 22 : 27 };

  // Dealt a stack at a time, starting where the dice pointed.
  const first = v.dice ? firstDealt(v.banker, v.dice) : 0;
  const order = (s: number) => (s - first + 4) % 4;
  const arrive = (s: number, i: number): Pick<PlacedCard, "from" | "delay" | "emerges"> => {
    if (pace === null) return {};
    const spot: Spot = { x: stackX(order(s)), y: wallY, w: stack, angle: 0 };
    return { from: spot, emerges: true, delay: (DICE + order(s) * 170 + i * 45) * pace };
  };

  const cards: PlacedCard[] = [];
  const over = v.phase === "over";
  mine.forEach((c, i) => {
    const lifted = picked.includes(c);
    const shut = v.settings.small && i === 1 && open < OPEN.mine;
    cards.push({ id: `m${v.settings.small ? i : c}`, card: shut ? null : c, x: mineX[i]!, y: y - (lifted ? high * 0.07 : 0), w, angle: 0, z: 200 + i, tap: v.phase === "set" && !v.mine, lifted, flips: true, turns: v.settings.small, ...arrive(me, i) });
  });
  if (v.phase !== "stake")
    for (let s = 0; s < 4; s++) {
      if (s === me) continue;
      const up = over && open >= (s === v.banker ? OPEN.banker : OPEN.players);
      const set = v.sets?.[s];
      const theirs = set ? [...set.low, ...set.high] : (v.hands?.[s] ?? []);
      const apart = n === 4 && (over || v.ready[s]);
      spread(n, seats[s]!.x, small * 1.05, apart ? small * 0.34 : 0).forEach((cx, i) =>
        cards.push({ id: `b${s}-${i}`, card: up ? theirs[i]! : null, x: cx, y: foot[s]! - tall / 2, w: small, angle: 0, z: 20 + s * 10 + i, turns: true, ...arrive(s, i) }));
    }
  const slots = [0, 1, 2, 3].flatMap((s) => (s === me ? (stays || low ? mineX.map((cx) => ({ x: cx, y, w })) : []) : spread(n, seats[s]!.x, small * 1.05, n === 4 ? small * 0.34 : 0).map((cx) => ({ x: cx, y: foot[s]! - tall / 2, w: small }))));
  const pairs = (xs: number[]) => (n === 4 ? [(xs[0]! + xs[1]!) / 2, (xs[2]! + xs[3]!) / 2] : [(xs[0]! + xs[1]!) / 2]);
  return {
    cards, seats, foot, under, controls, quick, wall, dice, slots, size: w, low, cramped: wide < 96,
    shape: tableShape(W, controls, top - back, { dx: wide, dy: back }, low),
    tags: pairs(mineX).map((px) => ({ x: px, y: y - high / 2 - label / 2 })),
    theirTags: seats.map((s, i) => pairs(spread(n, s.x, small * 1.05, n === 4 ? small * 0.34 : 0)).map((px) => ({ x: px, y: foot[i]! + 13 }))),
    bet: low ? null : space >= 126 ? { x, y: y - high / 2 - label - 18 } : v.phase === "set" ? null : { x: 54, y: controls - 124 },
    last: { x: mineX[n - 1]!, y, w },
    mine: { x, y: y - high / 2 },
  };
}
