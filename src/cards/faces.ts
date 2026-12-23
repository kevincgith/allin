// The shapes a card is drawn from. Drawn, not typed: suit characters turn
// into emoji on some phones, and every device has different fonts.
//
// A card is 250 x 350 (a poker card's 2.5 x 3.5 inches), and made for small
// screens: one very large number and suit down the left, all that shows of a
// card held in a hand, and one bold picture instead of rows of pips.
import { type Rank, type Suit } from "@allin/shared/cards/card";

export const CARD_W = 250;
export const CARD_H = 350;

// Suits, each about 100 tall around 0,0. By Suit: diamonds, clubs, hearts, spades.
export const SUIT_PATHS: Record<Suit, string> = {
  0: "M0-50C10-32 24-14 39 0C24 14 10 32 0 50C-10 32-24 14-39 0C-24-14-10-32 0-50Z",
  1: "M-21.5-25a21.5 21.5 0 1 1 43 0a21.5 21.5 0 1 1-43 0ZM-45 10a21.5 21.5 0 1 1 43 0a21.5 21.5 0 1 1-43 0ZM2 10a21.5 21.5 0 1 1 43 0a21.5 21.5 0 1 1-43 0ZM-12-14H12V12H-12ZM-4 6H4C4 28 8 40 17 48H-17C-8 40-4 28-4 6Z",
  2: "M0 47C-10 28-46 8-46-18C-46-36-34-45-22-45C-11-45-3-37 0-27C3-37 11-45 22-45C34-45 46-36 46-18C46 8 10 28 0 47Z",
  3: "M0-49C10-30 44-10 44 14C44 28 34 36 24 36C15 36 8 31 4 23C5 34 9 42 17 49H-17C-9 42-5 34-4 23C-8 31-15 36-24 36C-34 36-44 28-44 14C-44-10-10-30 0-49Z",
};

export const SUIT_COLOURS: Record<Suit, string> = { 0: "#c9202e", 1: "#17181c", 2: "#c9202e", 3: "#17181c" };

// Corner numbers: lines to be stroked, in a box 36 x 50.
export const RANK_PATHS: Record<Rank, string> = {
  1: "M1 50L18 0L35 50M7.5 33H28.5",
  2: "M3 14A15 14 0 0 1 33 14C33 26 14 36 3 50H34",
  3: "M4 0H32L17 19A15.5 15.5 0 1 1 3 40",
  4: "M26 50V0L1 36H36",
  5: "M31 0H8L5 23A16 16 0 1 1 3 41",
  6: "M27 0C12 10 2.5 22 2.5 34.5M2.5 34.5a15.5 15.5 0 1 0 31 0a15.5 15.5 0 1 0-31 0Z",
  7: "M3 0H33L14 50",
  8: "M6 12a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM3 37a15 13 0 1 0 30 0a15 13 0 1 0-30 0Z",
  9: "M9 50C24 40 33.5 28 33.5 15.5M33.5 15.5a15.5 15.5 0 1 0-31 0a15.5 15.5 0 1 0 31 0Z",
  10: "M-3 8L5 0V50M15 25V13A11.5 13 0 0 1 38 13V37A11.5 13 0 0 1 15 37Z",
  11: "M15 0H28V35A12.5 15 0 0 1 3 36",
  12: "M2 25V17A16 17 0 0 1 34 17V33A16 17 0 0 1 2 33ZM22 36L36 52",
  13: "M4 0V50M33 0L4 31M14 21L35 50",
};

// The jokers' four suits, by Byron Knoll (public domain; see CREDITS.md), on
// a card 167 x 243: spade, heart, club, diamond.
export const JOKER_ART: { d: string; at: string; red: boolean }[] = [
  { red: false, at: "matrix(2.271 2.271 -2.077 2.077 117.07 94.44)", d: "M7.989 3.103C7.747-.954.242-8.59 0-10.5c-.242 1.909-7.747 9.545-7.989 13.603-.169 2.868 1.695 4.057 3.39 4.057 1.835-.022 3.351-2.801 3.873-3.341.242.716-1.603 6.682-2.179 6.682h5.811C2.33 10.501.485 4.535.727 3.819 1.184 4.315 2.524 7.077 4.601 7.16 6.295 7.159 8.158 5.971 7.989 3.103z" },
  { red: true, at: "matrix(2.374 -2.374 2.222 2.222 59.38 95.64)", d: "M3.676-9C.433-9 0-5.523 0-5.523S-.433-9-3.676-9C-5.946-9-8-7.441-8-4.5-8-.614-1.421 3.294 0 9 1.352 3.299 8-.614 8-4.5 8-7.441 5.946-9 3.676-9z" },
  { red: false, at: "matrix(-2.146 -2.146 2.146 -2.146 110.2 305.78)", d: "m50.291 22.698c0 0 2.375-1.9 2.375-4.534 0-1.542-1.369-4.102-4.534-4.102-3.165 0-4.534 2.561-4.534 4.102 0 2.634 2.375 4.534 2.375 4.534-2.638-2.055-7.341-.652-7.341 3.455 0 2.056 1.68 4.318 4.318 4.318 3.165 0 4.534-3.455 4.534-3.455 0 0 .402 3.938-1.943 6.046h5.182c-2.345-2.107-1.943-6.046-1.943-6.046 0 0 1.369 3.455 4.534 3.455 2.639 0 4.318-2.263 4.318-4.318 0-4.107-4.703-5.51-7.341-3.455z" },
  { red: true, at: "matrix(2.235 -2.235 2.235 2.235 117.79 156.17)", d: "M3.243-4.725C1.126-7.589 0-10.5 0-10.5s-1.126 2.911-3.243 5.775C-5.361-1.862-8 0-8 0s2.639 1.861 4.757 4.726C-1.126 7.589 0 10.5 0 10.5s1.126-2.911 3.243-5.774C5.361 1.861 8 0 8 0S5.361-1.862 3.243-4.725z" },
];
// The letters down their side (JOKER), each in the numbers' 36 x 50.
export const JOKER_LETTERS = [
  RANK_PATHS[11],
  "M2 25V17A16 17 0 0 1 34 17V33A16 17 0 0 1 2 33Z",
  RANK_PATHS[13],
  "M32 0H5V50H32M5 24H27",
  "M4 50V0H18A14 14 0 0 1 18 28H4M18 28L34 50",
];

// The part of a court picture (164.8 x 260.8, two figures end to end) that a
// card shows: one figure, close up.
export const COURT_W = 164.8;
export const COURT_H = 260.8;
export const COURT_CROP = "14 0 136.8 130.4";
