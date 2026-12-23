import type { View } from "@allin/shared/games/blackjack/game";
import { seatSize, tableShape } from "../../table/shape";
import { CARD_RATIO, type PlacedCard, row, type Spot } from "../../table/place";

// The dealer above, your hands below, side by side once you split; on a phone
// held sideways, the dealer left and you right. `shown` is how many of the
// dealer's cards are up.
export function layoutTable(v: View, seat: number, W: number, H: number, shown: number) {
  const low = H < 480;
  const controls = H - 8;
  const floor = controls - 106;
  const dealerAt = { x: low ? W * 0.27 : W / 2, y: low ? 40 : H < 720 ? 52 : 60 };
  const top = dealerAt.y + 33 + seatSize(H) / 2 + (low ? 0 : 20); // the top of their cards
  const across = low ? W * 0.46 : W - 12;
  const mid = low ? W * 0.72 : W / 2;
  const space = low ? floor - top : (floor - top - 86) / 2;
  const w = Math.min(104, low ? W * 0.12 : W * 0.27, space / CARD_RATIO - (low ? 22 : 8));
  const high = w * CARD_RATIO;
  const shoe: Spot = low ? { x: W * 0.5, y: 46, w: w * 0.6, angle: 0 } : { x: W / 2 + Math.min(W / 2 - 58, 190), y: dealerAt.y + 82, w: 38, angle: 0 };

  const cards: PlacedCard[] = [];
  const place = (id: string, faces: (number | null)[], x: number, y: number, room: number, w: number, z: number, wait: (i: number) => number, from: (i: number) => Spot) => {
    const step = faces.length < 2 ? 0 : Math.min(w * 0.52, (room - w) / (faces.length - 1));
    row(faces.length, x, step).forEach((cx, i) => cards.push({ id: `${id}-${i}`, card: faces[i]!, x: cx, y, w, angle: 0, z: z + i, turns: true, flips: true, from: from(i), emerges: true, delay: wait(i) }));
    return step * (faces.length - 1) + w;
  };

  const over = v.phase === "over";
  const dealer: (number | null)[] = over ? v.dealer.slice(0, Math.max(2, shown)).map((c, i) => (i < shown ? c : null)) : v.dealer.length ? [v.dealer[0]!, null] : [];
  const dealerY = top + high / 2;
  place("d", dealer, dealerAt.x, dealerY, low ? W * 0.4 : W * 0.7, w, 20, (i) => (i < 2 ? 130 + i * 260 : 0), () => shoe);

  const mine = v.seats[seat]!.hands;
  const each = across / Math.max(1, mine.length);
  const small = Math.min(w, mine.length > 1 ? each * 0.62 : w);
  const y = low ? top + high / 2 : floor - high / 2 - 34;
  const hands = mine.map((h, k) => {
    const x = mid + (k - (mine.length - 1) / 2) * each;
    const wide = place(`h${k}`, h.cards, x, y, each - 12, small, 100 + k * 20, (i) => (h.split ? 0 : i < 2 ? i * 260 : 0), (i) => (h.split && i === 0 ? { x: mid, y, w: small, angle: 0 } : shoe));
    return { x, y, wide, high: small * CARD_RATIO };
  });
  // The rules, printed on an arc between the dealer and you.
  const gap = y - high / 2 - 34 - (dealerY + high / 2 + 22);
  const rules = low || gap < 76 ? null : { x: W / 2, y: dealerY + high / 2 + 22 + gap / 2, w: Math.min(W - 40, 460) };
  // Where you bet: under the rules if there's room, else in their place.
  const [below, above] = [rules ? rules.y + rules.w * 0.115 : 0, floor - 76];
  const under = rules !== null && above - below > 104;
  const from = under ? below : dealerAt.y + 62;
  const stake = { rules: under, size: low ? 104 : Math.min(150, above - from - 14) };
  const bank = low || mine.length > 1 || H < 720 ? null : { x: W / 2 - Math.min(w * 1.24, W / 2 - 52), y: floor - 6 };
  return { shoe, rules, bank, shape: tableShape(W, controls, dealerAt.y - (low ? 0 : 14)), size: w, cards, dealer: { ...dealerAt, cardsY: dealerY, foot: dealerY + high / 2 }, hands, controls, stake, mine: { x: low ? Math.max(mid, W / 2 + 180) : mid, y: low ? top + high / 2 : (from + above) / 2 }, low };
}
