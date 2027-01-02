// The first day of each Lunar New Year, as month and day. (Written out, not
// worked out: the calendar browsers have built in is a day off in 2027 and
// 2030, when the new moon is minutes from midnight.)
const NEW_YEAR: Record<number, readonly [number, number]> = {
  2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23],
  2032: [2, 11], 2033: [1, 31], 2034: [2, 19], 2035: [2, 8], 2036: [1, 28],
};

// From two weeks before, when the lanterns go up, to the fifteenth day. The
// greeting waits for the day itself.
export function newYear(now: Date): "soon" | "now" | null {
  const first = NEW_YEAR[now.getFullYear()];
  if (!first) return null;
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const day = Math.round((Date.UTC(y, m, d) - Date.UTC(y, first[0] - 1, first[1])) / 864e5);
  return day < -14 || day > 14 ? null : day < 0 ? "soon" : "now";
}
