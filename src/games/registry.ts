import type { ComponentType } from "react";
import type { Word } from "../i18n";

// Every game in the lobby. To add one: its words in i18n, a line here. `load`
// fetches its screen the first time it's opened; without one, the lobby
// shows the game as in progress.
export interface GameEntry {
  id: string; // in the address: #/<id>
  name: Word;
  about: Word;
  art: string; // the cards on its tile in the lobby
  tiles?: boolean; // or 牌九's, by name
  chips?: boolean; // played for chips, the lobby's second part
  load?: () => Promise<{ default: ComponentType }>;
}

export const GAMES: readonly GameEntry[] = [
  { id: "bigtwo", name: "bigTwo", about: "bigTwoAbout", art: "AS KS QS JS TS", load: () => import("./bigtwo/BigTwo") },
  { id: "doudizhu", name: "doudizhu", about: "doudizhuAbout", art: "3S 3H RJ BJ 3C 3D", load: () => import("./doudizhu/DouDizhu") },
  { id: "thirteen", name: "thirteen", about: "thirteenAbout", art: "QS QH AD AC AH", load: () => import("./thirteen/Thirteen") },
  { id: "samgong", name: "samgong", about: "samgongAbout", art: "JH QS KD", chips: true, load: () => import("./samgong/SamGong") },
  { id: "blackjack", name: "blackjack", about: "blackjackAbout", art: "AS JH", chips: true, load: () => import("./blackjack/Blackjack") },
  { id: "holdem", name: "holdem", about: "holdemAbout", art: "AH AS", chips: true, load: () => import("./holdem/Holdem") },
  { id: "niuniu", name: "niuniu", about: "niuniuAbout", art: "TS QD KC 4H 6S", chips: true, load: () => import("./niuniu/NiuNiu") },
  { id: "paigow", name: "paigow", about: "paigowAbout", art: "heaven nine six three", tiles: true, chips: true, load: () => import("./paigow/PaiGow") },
  { id: "shengji", name: "shengji", about: "shengjiAbout", art: "KS QS JS BJ RJ", load: () => import("./shengji/ShengJi") },
];
