import { type ComponentType, createElement } from "react";
import { CardBack, CardFace } from "./PlayingCard";
import { TileBack, TileFace } from "./Tile";
import { CARD_RATIO } from "../table/place";
import { TILE_RATIO } from "./tileShape";

// What lies on a table: playing cards, or 牌九's tiles. Both are numbers, laid
// out and moved alike; only their shape and faces differ.
export interface CardSet {
  id: string; // its class
  ratio: number; // height over width
  Face: ComponentType<{ card: number; w?: number }>;
  Back: ComponentType;
}
export const PLAYING: CardSet = { id: "paper", ratio: CARD_RATIO, Face: CardFace, Back: CardBack };
// Two packs together: a card and its double look the same.
export const TWO_PACKS: CardSet = { ...PLAYING, Face: ({ card }) => createElement(CardFace, { card: card % 54 }) };
export const TILE_SET: CardSet = { id: "bone", ratio: TILE_RATIO, Face: TileFace, Back: TileBack };
