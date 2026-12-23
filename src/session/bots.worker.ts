// Where bots think: off the page's own thread, so nothing on it stutters.
import { secureRandom } from "../lib";
import { BOTS as bigtwo } from "@allin/shared/games/bigtwo/bots";
import { BOTS as doudizhu } from "@allin/shared/games/doudizhu/bots";
import { BOTS as thirteen } from "@allin/shared/games/thirteen/bots";
import type { Bot } from "@allin/shared/games/rules";

const GAMES: Record<string, Record<string, Bot<never, unknown>>> = { bigtwo, doudizhu, thirteen };

addEventListener("message", (e: MessageEvent<{ id: number; game: string; level: string; view: never }>) => {
  const { id, game, level, view } = e.data;
  postMessage({ id, move: GAMES[game]![level]!(view, secureRandom) });
});
