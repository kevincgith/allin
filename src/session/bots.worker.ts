// Where bots think: off the page's own thread, so nothing on it stutters.
import { secureRandom } from "../lib";
import { BOTS as bigtwo } from "@allin/shared/games/bigtwo/bots";
import { BOTS as doudizhu } from "@allin/shared/games/doudizhu/bots";
import { BOTS as thirteen } from "@allin/shared/games/thirteen/bots";
import { BOTS as samgong } from "@allin/shared/games/samgong/index";
import { BOTS as niuniu } from "@allin/shared/games/niuniu/index";
import { BOTS as holdem } from "@allin/shared/games/holdem/bots";
import { BOTS as paigow } from "@allin/shared/games/paigow/bots";
import { BOTS as shengji } from "@allin/shared/games/shengji/bots";
import type { Bot } from "@allin/shared/games/rules";

const GAMES: Record<string, Record<string, Bot<never, unknown>>> = { bigtwo, doudizhu, thirteen, samgong, niuniu, holdem, paigow, shengji };

addEventListener("message", (e: MessageEvent<{ id: number; game: string; level: string; view: never }>) => {
  const { id, game, level, view } = e.data;
  postMessage({ id, move: GAMES[game]![level]!(view, secureRandom) });
});
