import { createContext, useContext } from "react";

// Every word the app shows, in both languages, side by side.
// 中文 is Hong Kong written Chinese, not spoken Cantonese.
const WORDS = {
  tagline: ["Card games", "啤牌遊戲"],
  bigTwo: ["Big Two", "鋤大弟"],
  bigTwoAbout: ["Be the first to play all 13 cards", "最先出清十三張牌者勝"],
  soon: ["In progress", "製作中"],
  play: ["Play", "開始"],
  resume: ["Continue", "繼續"],
  cards: ["The cards", "牌面"],
  lobby: ["Lobby", "大廳"],
  hand: ["A hand of 13", "十三張手牌"],
  deal: ["Deal again", "重新派牌"],
  deck: ["The full deck", "整副牌"],
  back: ["Card back", "牌背"],
  switchTo: ["中文", "English"],

  you: ["You", "你"],
  mei: ["Mei", "阿美"],
  fai: ["Fai", "阿輝"],
  ling: ["Ling", "阿玲"],
  handNo: ["Hand {0}", "第 {0} 局"],
  yourTurn: ["Your turn", "輪到你"],
  yourLead: ["Your lead: play anything", "由你先出，任何牌型均可"],
  leadThree: ["You start: include the 3 of diamonds", "由你先出，須包括階磚 3"],
  beatThis: ["Beat it or pass", "出更大的牌，或過牌"],
  nothingBeats: ["Nothing in your hand beats this", "你沒有更大的牌"],
  thinking: ["{0} is thinking", "{0} 思考中"],
  playCards: ["Play", "出牌"],
  pass: ["Pass", "過"],
  hint: ["Hint", "提示"],
  sort: ["Sort", "理牌"],
  single: ["Single", "單張"],
  pair: ["Pair", "一對"],
  triple: ["Triple", "三條"],
  straight: ["Straight", "蛇"],
  flush: ["Flush", "花"],
  fullHouse: ["Full house", "俘虜"],
  fourOfAKind: ["Four of a kind", "四條"],
  straightFlush: ["Straight flush", "同花順"],
  notAHand: ["Those cards don't make a hand", "這些牌不成牌型"],
  low: ["Not high enough", "不夠大"],
  size: ["Play {0} this round", "這一輪須出 {0} 張"],
  mustPlay: ["Include the 3 of diamonds", "須包括階磚 3"],
  owesPlay: ["Next player has 1 card: play your highest, or you may pay for all", "下家只剩一張，請出最大的牌，否則可能要包牌"],
  owesPass: ["Next player has 1 card: pass and you may pay for all", "下家只剩一張，過牌可能要包牌"],

  youWin: ["You win", "你贏了"],
  wins: ["{0} wins", "{0} 勝出"],
  nextHand: ["Next hand", "下一局"],
  paidForAll: ["Paid for everyone", "包牌"],
  cardsLeft: ["{0} left", "剩 {0} 張"],
  out: ["Out", "出清"],
  total: ["Total", "總分"],

  menu: ["Menu", "選單"],
  newGame: ["New game", "新遊戲"],
  newGameNote: ["Scores start again from 0", "分數由零開始"],
  level: ["Opponents", "對手"],
  easy: ["Easy", "初級"],
  normal: ["Normal", "中級"],
  strong: ["Strong", "高級"],
  speed: ["Speed", "速度"],
  slow: ["Slow", "慢"],
  medium: ["Normal", "中"],
  fast: ["Fast", "快"],
  still: ["No motion", "無動畫"],
  sound: ["Sound", "音效"],
  autoPass: ["Pass for me", "自動過牌"],
  autoPassNote: ["When nothing in my hand can beat it", "手上沒有更大的牌時"],
  on: ["On", "開"],
  off: ["Off", "關"],
  houseRules: ["House rules", "規則設定"],
  houseRulesNote: ["Changes start with a new game", "更改於新遊戲生效"],
  straightsRule: ["Highest straight", "最大的蛇"],
  flushesRule: ["Compare flushes by", "花的大小先比"],
  bySuit: ["Suit", "花色"],
  byRank: ["Highest card", "點數"],
  leadRule: ["Who leads next", "下一局先出"],
  winner: ["Winner", "贏家"],
  threeOfDiamonds: ["3 of diamonds", "階磚 3"],
  passingRule: ["After passing", "過牌後"],
  canReturn: ["Can play again", "可再出"],
  isOut: ["Out this round", "該輪不可再出"],
  multiplyRule: ["Extra for 8 or more cards left", "剩八張或以上加倍"],
  topCardRule: ["Must play highest on last card", "頂大"],
  topCardNote: ["When the next player has 1 card", "下家只剩一張時"],
  howToPlay: ["How to play", "玩法"],
  how1: ["Play all your cards before anyone else. The 3 of diamonds starts the first hand.", "最先出清手牌者勝。首局由持有階磚 3 者先出。"],
  how2: ["Beat the last play with the same number of cards, or pass. When everyone else passes, you lead anything you like.", "須以相同張數、更大的牌壓過上家，否則過牌。其他人全部過牌後，你可任意出牌。"],
  how3: ["2 is the highest card, then A, K, Q, down to 3. Equal cards go by suit:", "2 最大，其次 A、K、Q，直至 3。點數相同則比花色："],
  how4: ["Five-card hands, lowest to highest:", "五張牌型，由小至大："],
  how5: ["Losers pay a point for each card left: double for 8 or 9, triple for 10 to 12, four times for 13.", "輸家每剩一張牌付一分：剩八至九張兩倍，十至十二張三倍，十三張四倍。"],
  how6: ["If the next player has one card left, play your highest single. If you don't and they go out, you pay for everyone.", "下家只剩一張時，出單張須出最大的一張；否則下家隨即出清，你須代全部輸家付分。"],
} as const;

export type Lang = "en" | "zh";
export type Word = keyof typeof WORDS;
export type Say = (word: Word, ...fill: (string | number)[]) => string;
export const LangContext = createContext<Lang>("en");
export const translate = (lang: Lang, word: Word, ...fill: (string | number)[]): string =>
  WORDS[word][lang === "en" ? 0 : 1].replace(/\{(\d)\}/g, (_, i: string) => String(fill[Number(i)] ?? ""));

export function useWords(): Say {
  const lang = useContext(LangContext);
  return (word, ...fill) => translate(lang, word, ...fill);
}
