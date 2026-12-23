import { banking } from "../banking/game";
import { bankingBots } from "../banking/bots";
import { samgong } from "./hands";

export const rules = banking(samgong);
export const BOTS = bankingBots(samgong);
