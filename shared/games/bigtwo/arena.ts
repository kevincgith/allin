// Bots against each other, to see that each level beats the one below.
import { seededRandom } from "../../cards/deck";
import { BOTS, type Level } from "./bots";
import { bigTwo, DEFAULT_SETTINGS, type Settings } from "./game";

export interface Tally {
  hands: number;
  mean: number; // points a hand for the one seat playing `level`
  error: number; // its standard error
  wins: number; // share of hands it won (0.25 is even)
  slowest: number; // ms, its longest think
}

// One `level` against three `against`, a new seat each hand.
export function arena(level: Level, against: Level, hands: number, seed: number, settings: Settings = DEFAULT_SETTINGS, now: () => number = () => 0): Tally {
  const random = seededRandom(seed);
  let sum = 0;
  let squares = 0;
  let wins = 0;
  let slowest = 0;
  for (let h = 0; h < hands; h++) {
    const seat = h % 4;
    let { state } = bigTwo.start(settings, random);
    while (!state.result) {
      const turn = state.turn;
      const from = now();
      const move = BOTS[turn === seat ? level : against](bigTwo.viewFor(state, turn), random);
      if (turn === seat) slowest = Math.max(slowest, now() - from);
      const r = bigTwo.play(state, turn, move);
      if (!r.ok) throw new Error(`${turn === seat ? level : against}: ${r.why} ${JSON.stringify(move)}`);
      state = r.state;
    }
    const points = state.result.deltas[seat]!;
    sum += points;
    squares += points * points;
    if (state.result.winner === seat) wins++;
  }
  const mean = sum / hands;
  return { hands, mean, error: Math.sqrt((squares / hands - mean * mean) / hands), wins: wins / hands, slowest };
}
