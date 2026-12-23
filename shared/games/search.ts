// Picks the best of a few ideas by trying each over many random deals. All
// of them face the same deals, so luck cancels out, and the weaker half is
// dropped twice along the way: the time goes to the close calls.
export function pickBest(ideas: number, deals: number, deal: () => (idea: number) => number, prior: (idea: number) => number = () => 0): number {
  const sums = Array<number>(ideas).fill(0);
  let live = sums.map((_, i) => i);
  let done = 0;
  const order = () => live.sort((a, b) => sums[b]! / done + prior(b) - sums[a]! / done - prior(a));
  // A quarter of the time to all, a quarter to the best half, the rest to the best of those.
  for (const share of [0.25, 0.25, 0.5]) {
    const n = Math.max(1, Math.round((deals * share * ideas) / live.length));
    for (let d = 0; d < n; d++) {
      const play = deal();
      for (const i of live) sums[i]! += play(i);
    }
    done += n;
    order();
    if (share < 0.5) live = live.slice(0, Math.max(2, Math.ceil(live.length / 2)));
    if (ideas <= 1) break;
  }
  return live[0]!;
}

// A win nobody can stop, if there is one: hands led one after another that
// nothing still unseen beats, down to the last, which needn't be safe.
// Returns the first of them.
export function sureWin<H extends { cards: number[] }>(own: readonly number[], first: readonly H[], leads: (cards: readonly number[]) => H[], safe: (h: H) => boolean): H | null {
  const known = new Map<string, boolean>();
  const isSafe = (h: H) => {
    const key = [...h.cards].sort((a, b) => a - b).join();
    if (!known.has(key)) known.set(key, safe(h));
    return known.get(key)!;
  };
  const dead = new Set<string>();
  const from = (cards: readonly number[], open: readonly H[]): H | null => {
    const all = open.find((h) => h.cards.length === cards.length);
    if (all) return all;
    for (const h of open) {
      const left = cards.filter((c) => !h.cards.includes(c));
      const key = left.join();
      if (dead.has(key) || !isSafe(h)) continue;
      if (from(left, leads(left))) return h;
      dead.add(key);
    }
    return null;
  };
  return from(own, first);
}
