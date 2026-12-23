// Bots for 十三張. Each sees only its own 13 cards.
//
// - easy: lays the strongest back row it can, then the strongest middle, as
//   most beginners do.
// - normal: weighs all three rows by how often such a row wins (table.ts),
//   but often settles for its second or third best idea.
// - strong: always the best of them. (Trying each against random deals was
//   no better: with nothing shown before everyone's laid, this is the game.)
import type { Card } from "../../cards/card";
import type { Bot } from "../rules";
import { type Move, type View } from "./game";
import { arrange, special, type Way } from "./hands";
import { rowScore } from "./score";
import { TABLE } from "./table";

export const LEVELS = ["easy", "normal", "strong"] as const;
export type Level = (typeof LEVELS)[number];

const score = rowScore(TABLE);
// The best ways to lay these out, for hints too.
export const suggest = (cards: readonly Card[], keep = 1): Way[] => arrange(cards, score, keep);

const laying = (way: (v: View, random: () => number) => Way): Bot<View, Move> => (v, random) =>
  v.settings.specials && special(v.cards) ? { t: "special" } : { t: "set", rows: way(v, random).rows };

export const BOTS: Record<Level, Bot<View, Move>> = {
  easy: laying((v) => arrange(v.cards, (row, x) => x * [1, 1e4, 1e8][row]!, 1)[0]!),
  normal: laying((v, random) => {
    const ways = suggest(v.cards, 3);
    return ways[random() < 0.5 ? 0 : Math.floor(random() * ways.length)]!;
  }),
  strong: laying((v) => suggest(v.cards)[0]!),
};
