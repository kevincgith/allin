let worker: Worker | null = null;
let asked = 0;
const waiting = new Map<number, (move: never) => void>();

// A bot's move, from the thread they think on.
export function think<View, Move>(game: string, level: string, view: View): Promise<Move> {
  if (!worker) {
    worker = new Worker(new URL("./bots.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", (e: MessageEvent<{ id: number; move: never }>) => {
      waiting.get(e.data.id)?.(e.data.move);
      waiting.delete(e.data.id);
    });
  }
  const id = ++asked;
  return new Promise((done) => {
    waiting.set(id, done);
    worker!.postMessage({ id, game, level, view });
  });
}
