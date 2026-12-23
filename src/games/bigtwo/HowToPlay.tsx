import { SUIT_COLOURS, SUIT_PATHS } from "../../cards/faces";
import { useWords } from "../../i18n";
import { Example } from "../../ui/Example";

export function HowToPlay() {
  const t = useWords();
  return (
    <>
      <p>{t("how1")}</p>
      <p>{t("how2")}</p>
      <p>
        {t("how3")}
        <span className="suits">
          {([3, 2, 1, 0] as const).map((s, i) => (
            <span key={s}>
              {i > 0 && " > "}
              <svg viewBox="-50 -50 100 100" width="18" height="18">
                <path d={SUIT_PATHS[s]} fill={s % 2 ? "currentColor" : SUIT_COLOURS[s]} />
              </svg>
            </span>
          ))}
        </span>
      </p>
      <p>{t("how4")}</p>
      <Example name={t("straight")} cards="4D 5C 6S 7H 8D" />
      <Example name={t("flush")} cards="3H 6H 9H JH KH" />
      <Example name={t("fullHouse")} cards="9D 9S 9H 4C 4S" />
      <Example name={t("fourOfAKind")} cards="7D 7C 7H 7S 3D" />
      <Example name={t("straightFlush")} cards="5S 6S 7S 8S 9S" />
      <p>{t("how5")}</p>
      <p>{t("how6")}</p>
    </>
  );
}
