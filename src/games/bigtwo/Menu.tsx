import { parseCard } from "@allin/shared/cards/card";
import { LEVELS } from "@allin/shared/games/bigtwo/bots";
import type { Settings } from "@allin/shared/games/bigtwo/game";
import { useState } from "react";
import { CardFace } from "../../cards/PlayingCard";
import { SUIT_COLOURS, SUIT_PATHS } from "../../cards/faces";
import { useWords } from "../../i18n";
import { Choice, Sheet } from "../../ui/ui";
import { type Prefs, SPEEDS, type Speed } from "./prefs";

const SHOWN = [
  ["straight", "4D 5C 6S 7H 8D"],
  ["flush", "3H 6H 9H JH KH"],
  ["fullHouse", "9D 9S 9H 4C 4S"],
  ["fourOfAKind", "7D 7C 7H 7S 3D"],
  ["straightFlush", "5S 6S 7S 8S 9S"],
] as const;

function HowToPlay() {
  const t = useWords();
  return (
    <div className="how">
      <p>{t("how1")}</p>
      <p>{t("how2")}</p>
      <p>
        {t("how3")}
        <span className="suits">
          {([3, 2, 1, 0] as const).map((s, i) => (
            <span key={s}>
              {i > 0 && " > "}
              <svg viewBox="-50 -50 100 100" width="18" height="18">
                <path d={SUIT_PATHS[s]} fill={s % 2 ? "#fff" : SUIT_COLOURS[s]} />
              </svg>
            </span>
          ))}
        </span>
      </p>
      <p>{t("how4")}</p>
      {SHOWN.map(([kind, cards]) => (
        <div key={kind} className="example">
          <span>{t(kind)}</span>
          <div className="mini">
            {cards.split(" ").map((c) => (
              <CardFace key={c} card={parseCard(c)} />
            ))}
          </div>
        </div>
      ))}
      <p>{t("how5")}</p>
      <p>{t("how6")}</p>
    </div>
  );
}

export function Menu({ prefs, onChange, onNewGame, onClose }: { prefs: Prefs; onChange: (p: Prefs) => void; onNewGame: () => void; onClose: () => void }) {
  const t = useWords();
  const [page, setPage] = useState<"menu" | "how">("menu");
  const set = <K extends keyof Prefs>(key: K, value: Prefs[K]) => onChange({ ...prefs, [key]: value });
  const rule = <K extends keyof Settings>(key: K, value: Settings[K]) => set("rules", { ...prefs.rules, [key]: value });
  const onOff = [[true, t("on")], [false, t("off")]] as const;
  if (page === "how")
    return (
      <Sheet title={t("howToPlay")} onClose={() => setPage("menu")}>
        <HowToPlay />
      </Sheet>
    );
  return (
    <Sheet title={t("menu")} onClose={onClose}>
      <div className="menu-buttons">
        <button onClick={() => setPage("how")}>{t("howToPlay")}</button>
        <button className="gold" onClick={onNewGame}>{t("newGame")}</button>
      </div>
      <Choice label={t("level")} value={prefs.level} options={LEVELS.map((l) => [l, t(l)] as const)} onChange={(v) => set("level", v)} />
      <Choice label={t("speed")} value={prefs.speed} options={(Object.keys(SPEEDS) as Speed[]).map((s) => [s, t(s)] as const)} onChange={(v) => set("speed", v)} />
      <Choice label={t("sound")} value={prefs.sound} options={onOff} onChange={(v) => set("sound", v)} />
      <Choice label={t("autoPass")} note={t("autoPassNote")} value={prefs.autoPass} options={onOff} onChange={(v) => set("autoPass", v)} />
      <h3>
        {t("houseRules")} <small>{t("houseRulesNote")}</small>
      </h3>
      <Choice label={t("straightsRule")} value={prefs.rules.straights} options={[["two", "A2345"], ["ace", "10JQKA"]]} onChange={(v) => rule("straights", v)} />
      <Choice label={t("flushesRule")} value={prefs.rules.flushes} options={[["suit", t("bySuit")], ["rank", t("byRank")]]} onChange={(v) => rule("flushes", v)} />
      <Choice label={t("leadRule")} value={prefs.rules.lead} options={[["winner", t("winner")], ["threeOfDiamonds", t("threeOfDiamonds")]]} onChange={(v) => rule("lead", v)} />
      <Choice label={t("passingRule")} value={prefs.rules.passing} options={[["again", t("canReturn")], ["out", t("isOut")]]} onChange={(v) => rule("passing", v)} />
      <Choice label={t("multiplyRule")} value={prefs.rules.multiply} options={onOff} onChange={(v) => rule("multiply", v)} />
      <Choice label={t("topCardRule")} note={t("topCardNote")} value={prefs.rules.topCard} options={onOff} onChange={(v) => rule("topCard", v)} />
    </Sheet>
  );
}
