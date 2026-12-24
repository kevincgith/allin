// What fits over the status line on a table this tall: the card counter, the
// kinds of hand to pick from, and how far the cards in the middle move up to
// clear them.
export function roomAbove(H: number, counter: boolean, least = 620): { counter: boolean; quick: boolean; lift: number } {
  const counts = counter && H >= 560;
  const quick = H >= (counts ? 720 : least);
  return { counter: counts, quick, lift: (counts ? 38 : 0) + (quick ? 48 : 0) };
}
