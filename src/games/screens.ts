import { createElement, lazy, type ReactElement } from "react";
import { GAMES } from "./registry";

// Each game's screen, its code fetched when first opened.
export const SCREENS = new Map<string, ReactElement>(GAMES.flatMap((g) => (g.load ? [[g.id, createElement(lazy(g.load))] as const] : [])));
