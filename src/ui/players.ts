import type { Word } from "../i18n";
import type { Face, Mood } from "./Avatar";

// Who sits where: you, then on round the table to your right.
export const PLAYERS: { name: Word; face: Face }[] = [
  { name: "you", face: "king" },
  { name: "fai", face: "jack" },
  { name: "mei", face: "queen" },
  { name: "ling", face: "lady" },
];
export const ME = 0;

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : "0");

// How they take it.
export const moodOf = (won: number | undefined): Mood => (won ? (won > 0 ? "glad" : "sad") : undefined);
