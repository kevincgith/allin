import { niuniu, read } from "@allin/shared/games/niuniu/hands";
import { rules } from "@allin/shared/games/niuniu/index";
import { Example } from "../../ui/Example";
import { BankGame } from "../banking/BankTable";
import { lookOf } from "../banking/look";

const DIGITS = "\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d"; // 1 to 9

const LOOK = lookOf({
  kind: niuniu,
  rules,
  name(cards, t) {
    const { type, bull } = read(cards);
    if (type === "small") return t("fiveSmall");
    if (type === "faces") return t("fiveFaces");
    if (type === "bomb") return t("bombHand");
    if (bull === 0) return t("noBull");
    return bull === 10 ? t("bullBull") : t("bull", t("banker") === "\u838a" ? DIGITS[bull - 1]! : bull);
  },
  show(cards) {
    const { type, bull, cards: best } = read(cards);
    return { cards: best, gap: type === "bull" && bull > 0 };
  },
  pays: (t) => [t("feltNiu"), t("feltNiu1"), t("feltNiu2")],
  how: (t) => (
    <>
      <p>{t("niu1")}</p>
      <p>{t("sam2")}</p>
      <Example name={`${t("fiveSmall")} \u00d78`} cards="AS 2H 2D 3C AC" />
      <Example name={`${t("fiveFaces")} \u00d75`} cards="KS QH JD JC KD" />
      <Example name={`${t("bombHand")} \u00d74`} cards="7S 7H 7C 7D 2S" />
      <Example name={`${t("bullBull")} \u00d73`} cards="KS 8H 2D 6C 4S" />
      <Example name={`${t("bull", "8-9")} \u00d72`} cards="KS QH TD 5C 4S" />
      <Example name={`${t("bull", "1-7")} \u00d71`} cards="9S 6H 5D 3C 2S" />
      <Example name={`${t("noBull")} \u00d71`} cards="AS 3H 4D 8C KS" />
      <p>{t("niu3")}</p>
    </>
  ),
});

export default function NiuNiu() {
  return <BankGame look={LOOK} />;
}
