import { banking } from "../banking/game";
import { bankingBots } from "../banking/bots";
import { niuniu } from "./hands";

export const rules = banking(niuniu);
export const BOTS = bankingBots(niuniu);
