// What a game screen plays through. It can't tell whether the game runs
// here (LocalSession) or on a server (OnlineTable).
export interface Session<View, Move, Event> {
  view(): View;
  // Called after every change, with what happened and how things now stand.
  subscribe(listener: (events: Event[], view: View) => void): () => void;
  play(move: Move): void;
  nextHand(): void;
  hurry?(): void; // no more waits till the hand's over (against bots)
}
