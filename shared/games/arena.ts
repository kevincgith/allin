// Bots against each other, to see that each level beats the one below.
import { seededRandom } from "../cards/deck";
import type { Bot, Rules } from "./rules";

export interface Tally {
  hands: number;
  mean: number; // points a hand for the one seat playing `bot`
  error: number; // its standard error
  wins: number; // share of hands it came out ahead
  slowest: number; // ms, its longest think
}

// One `bot` against a table of `others`, a new seat each hand.
export function arena<Settings, State extends { result: { deltas: number[] } | null }, Move, Event, View>(
  rules: Rules<Settings, State, Move, Event, View>,
  settings: Settings,
  bot: Bot<View, Move>,
  others: Bot<View, Move>,
  hands: number,
  seed: number,
  now: () => number = () => 0,
): Tally {
  const random = seededRandom(seed);
  let [sum, squares, wins, slowest] = [0, 0, 0, 0];
  for (let h = 0; h < hands; h++) {
    const seat = h % rules.seats;
    let { state } = rules.start(settings, random);
    for (let turn = rules.toAct(state); turn !== null; turn = rules.toAct(state)) {
      const from = now();
      const move = (turn === seat ? bot : others)(rules.viewFor(state, turn), random);
      if (turn === seat) slowest = Math.max(slowest, now() - from);
      const r = rules.play(state, turn, move, random);
      if (!r.ok) throw new Error(`${rules.id}: ${r.why} ${JSON.stringify(move)}`);
      state = r.state;
    }
    const points = state.result!.deltas[seat]!;
    sum += points;
    squares += points * points;
    if (points > 0) wins++;
  }
  const mean = sum / hands;
  return { hands, mean, error: Math.sqrt((squares / hands - mean * mean) / hands), wins: wins / hands, slowest };
}

// How much better `bot` does than `other` from the same seat with the same
// cards, against the same opponents (who play as `other`): the luck of the
// deal cancels out, so far fewer hands tell them apart.
export function duel<Settings, State extends { result: { deltas: number[] } | null }, Move, Event, View>(
  rules: Rules<Settings, State, Move, Event, View>,
  settings: Settings,
  bot: Bot<View, Move>,
  other: Bot<View, Move>,
  hands: number,
  seed: number,
): { mean: number; error: number } {
  let [sum, squares] = [0, 0];
  for (let h = 0; h < hands; h++) {
    const seat = h % rules.seats;
    const points = (mine: Bot<View, Move>): number => {
      const random = seededRandom(seed * 100_003 + h);
      let { state } = rules.start(settings, random);
      for (let turn = rules.toAct(state); turn !== null; turn = rules.toAct(state)) {
        const r = rules.play(state, turn, (turn === seat ? mine : other)(rules.viewFor(state, turn), random), random);
        if (!r.ok) throw new Error(`${rules.id}: ${r.why}`);
        state = r.state;
      }
      return state.result!.deltas[seat]!;
    };
    const d = points(bot) - points(other);
    sum += d;
    squares += d * d;
  }
  const mean = sum / hands;
  return { mean, error: Math.sqrt((squares / hands - mean * mean) / hands) };
}
