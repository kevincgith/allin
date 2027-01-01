// The house rules of each game, as chosen in its own menu or, for an online
// table, by whoever set it up.
import type { ReactNode } from "react";
import { BASES } from "@allin/shared/games/banking/game";
import { DEFAULT_SETTINGS as BIG_TWO_USUAL, type Settings as BigTwo } from "@allin/shared/games/bigtwo/game";
import type { Settings as DouDizhu } from "@allin/shared/games/doudizhu/game";
import { BLINDS } from "@allin/shared/games/holdem/game";
import { BASES as PAIGOW_BASES } from "@allin/shared/games/paigow/game";
import { DEFAULT_SETTINGS as THIRTEEN_USUAL, type Settings as Thirteen } from "@allin/shared/games/thirteen/game";
import { type Settings as ShengJi, STARTS } from "@allin/shared/games/shengji/game";
import type { GameId, Settings } from "@allin/shared/online/games";
import { useWords, type Word } from "../i18n";
import { amount } from "../ui/amount";
import { Choice, OnOff } from "../ui/ui";

interface Props<S> {
  value: S;
  onChange: (change: Partial<S>) => void;
}

// Whole sets of rules, at a tap.
function Presets<S extends object>({ all, value, onChange }: Props<S> & { all: readonly (readonly [Word, S])[] }) {
  const t = useWords();
  return (
    <div className="presets" role="group" aria-label={t("presets")}>
      {all.map(([name, rules]) => {
        const on = (Object.keys(rules) as (keyof S)[]).every((k) => rules[k] === value[k]);
        return <button key={name} type="button" className={on ? "on" : ""} aria-pressed={on} onClick={() => onChange(rules)}>{t(name)}</button>;
      })}
    </div>
  );
}

const BIG_TWO: readonly (readonly [Word, BigTwo])[] = [
  ["presetStandard", BIG_TWO_USUAL],
  ["presetSimple", { ...BIG_TWO_USUAL, multiply: false, topCard: false }],
  ["presetStrict", { ...BIG_TWO_USUAL, lead: "threeOfDiamonds", passing: "out" }],
];
const THIRTEEN: readonly (readonly [Word, Thirteen])[] = [
  ["presetStandard", THIRTEEN_USUAL],
  ["presetSimple", { gun: false, homeRun: false, specials: false }],
  ["presetBig", { gun: true, homeRun: true, specials: true }],
];

export function BigTwoRules({ value: v, onChange }: Props<BigTwo>) {
  const t = useWords();
  return (
    <>
      <Presets all={BIG_TWO} value={v} onChange={onChange} />
      <Choice label={t("straightsRule")} value={v.straights} options={[["two", "A2345"], ["ace", "10JQKA"]]} onChange={(straights) => onChange({ straights })} />
      <Choice label={t("flushesRule")} value={v.flushes} options={[["suit", t("bySuit")], ["rank", t("byRank")]]} onChange={(flushes) => onChange({ flushes })} />
      <Choice label={t("leadRule")} value={v.lead} options={[["winner", t("winner")], ["threeOfDiamonds", t("threeOfDiamonds")]]} onChange={(lead) => onChange({ lead })} />
      <Choice label={t("passingRule")} value={v.passing} options={[["again", t("canReturn")], ["out", t("isOut")]]} onChange={(passing) => onChange({ passing })} />
      <OnOff label={t("multiplyRule")} value={v.multiply} onChange={(multiply) => onChange({ multiply })} />
      <OnOff label={t("topCardRule")} note={t("topCardNote")} value={v.topCard} onChange={(topCard) => onChange({ topCard })} />
    </>
  );
}

export function DouDizhuRules({ value: v, onChange }: Props<DouDizhu>) {
  const t = useWords();
  return <OnOff label={t("springRule")} note={t("springNote")} value={v.spring} onChange={(spring) => onChange({ spring })} />;
}

export function ThirteenRules({ value: v, onChange }: Props<Thirteen>) {
  const t = useWords();
  return (
    <>
      <Presets all={THIRTEEN} value={v} onChange={onChange} />
      <OnOff label={t("gunRule")} note={t("gunNote")} value={v.gun} onChange={(gun) => onChange({ gun })} />
      <OnOff label={t("homeRunRule")} value={v.homeRun} onChange={(homeRun) => onChange({ homeRun })} />
      <OnOff label={t("specialsRule")} value={v.specials} onChange={(specials) => onChange({ specials })} />
    </>
  );
}

export function BankRules({ value: v, onChange }: Props<{ bidding: boolean; base: number }>) {
  const t = useWords();
  return (
    <>
      <Choice label={t("bankRule")} note={t("bankNote")} value={v.bidding} options={[[false, t("inTurn")], [true, t("bidding")]]} onChange={(bidding) => onChange({ bidding })} />
      <Choice label={t("baseRule")} value={String(v.base)} options={BASES.map((n) => [String(n), amount(n)] as const)} onChange={(n) => onChange({ base: Number(n) })} />
    </>
  );
}

export function HoldemRules({ value: v, onChange }: Props<{ blind: number }>) {
  const t = useWords();
  return <Choice label={t("blindRule")} value={String(v.blind)} options={BLINDS.map((n) => [String(n), `${n / 2} / ${n}`] as const)} onChange={(n) => onChange({ blind: Number(n) })} />;
}

export function PaiGowRules({ value: v, onChange }: Props<{ small: boolean; base: number }>) {
  const t = useWords();
  return (
    <>
      <Choice label={t("sizeRule")} note={t("sizeNote")} value={v.small} options={[[false, t("bigGame")], [true, t("smallGame")]]} onChange={(small) => onChange({ small })} />
      <Choice label={t("baseRule")} value={String(v.base)} options={PAIGOW_BASES.map((n) => [String(n), amount(n)] as const)} onChange={(n) => onChange({ base: Number(n) })} />
    </>
  );
}

export function ShengJiRules({ value: v, onChange }: Props<ShengJi>) {
  const t = useWords();
  return (
    <>
      <Choice label={t("fromRule")} note={t("fromNote")} value={String(v.from)} options={STARTS.map((n) => [String(n), String(n + 2)] as const)} onChange={(n) => onChange({ from: Number(n) })} />
      <OnOff label={t("noTrumpRule")} note={t("noTrumpNote")} value={v.noTrump} onChange={(noTrump) => onChange({ noTrump })} />
      <OnOff label={t("stopsRule")} note={t("stopsNote")} value={v.stops} onChange={(stops) => onChange({ stops })} />
    </>
  );
}

const RULES = { bigtwo: BigTwoRules, doudizhu: DouDizhuRules, thirteen: ThirteenRules, samgong: BankRules, holdem: HoldemRules, niuniu: BankRules, paigow: PaiGowRules, shengji: ShengJiRules };

export function HouseRules({ game, value, onChange }: { game: GameId; value: Settings; onChange: (s: Settings) => void }) {
  const Rules = RULES[game] as unknown as (p: Props<Settings>) => ReactNode;
  return <Rules value={value} onChange={(change) => onChange(change as Settings)} />;
}
