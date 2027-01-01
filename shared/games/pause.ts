// How long each thing is shown before the next, in ms at medium speed. Bots
// wait a little longer than it takes to see what came before them.
interface HasType { t: string }
export const has = (events: readonly HasType[], t: string): boolean => events.some((e) => e.t === t);

export const showFor = (e: readonly HasType[]): number =>
  has(e, "batch") ? 500 + 430 * e.filter((x) => x.t === "batch").length + (has(e, "trump") ? 900 : 0) : has(e, "thrown") || has(e, "taken") ? 1500 : has(e, "trump") ? 1500 : has(e, "called") ? 900 : has(e, "buried") ? 700 : has(e, "rolled") ? 2500 : has(e, "dealt") || has(e, "redealt") ? 1000 : has(e, "banker") ? 1300 : has(e, "street") ? 900 : has(e, "ready") ? 130 : has(e, "landlord") ? 900 : has(e, "trick") ? 560 : has(e, "played") ? 440 : 320;
export const botPause = (e: readonly HasType[], pace = 1): number => (showFor(e) * 1.1 + 400) * pace || 350;
