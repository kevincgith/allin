import { rules } from "@allin/shared/games/samgong/index";
import { read, samgong } from "@allin/shared/games/samgong/hands";
import { Example } from "../../ui/Example";
import { BankGame } from "../banking/BankTable";
import { lookOf } from "../banking/look";

const LOOK = lookOf({
  kind: samgong,
  rules,
  name(cards, t) {
    const { type, points } = read(cards);
    return type === "threes" ? t("threes") : type === "triple" ? t("threeKind") : type === "faces" ? t("threeFaces") : t(points === 1 ? "onePoint" : "handPoints", points);
  },
  show: (cards) => ({ cards: [...cards], gap: false }),
  pays: (t) => [t("feltSam"), t("feltSam1"), t("feltSam2")],
  how: (t) => (
    <>
      <p>{t("sam1")}</p>
      <p>{t("sam2")}</p>
      <Example name={`${t("threes")} \u00d75`} cards="3S 3H 3D" />
      <Example name={`${t("threeKind")} \u00d74`} cards="8S 8H 8C" />
      <Example name={`${t("threeFaces")} \u00d73`} cards="KS QH JD" />
      <Example name={`${t("handPoints", 9)} \u00d72`} cards="KC 7H 2S" />
      <Example name={`${t("handPoints", 4)} \u00d71`} cards="8D 6C TS" />
      <p>{t("sam3")}</p>
    </>
  ),
});

export default function SamGong() {
  return <BankGame look={LOOK} />;
}
