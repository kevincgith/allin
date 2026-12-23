import type { Random } from "@allin/shared/cards/deck";

// The browser's secure random source, for real deals: 53 random bits as a
// number from 0 up to 1.
export const secureRandom: Random = () => {
  const [a, b] = crypto.getRandomValues(new Uint32Array(2)) as unknown as [number, number];
  return ((a >>> 5) * 2 ** 26 + (b >>> 6)) / 2 ** 53;
};
