import { START_CHIPS } from "@allin/shared/games/chips";
import { useEffect } from "react";
import { useWords } from "../i18n";
import { wallet } from "../settings";
import { addChips, forget, useAsked } from "../table/purse";
import { sounds } from "../table/sound";
import { amount } from "./amount";
import { Stack } from "./Chips";
import { Count } from "./Count";
import { Sheet } from "./ui";

// More play chips, whenever you like.
export function TopUp({ short = false, onAdd, onClose }: { short?: boolean; onAdd?: () => void; onClose: () => void }) {
  const t = useWords();
  const { chips } = wallet.use();
  return (
    <Sheet
      title={t(short ? "outOfChips" : "yourChips")}
      onClose={onClose}
      foot={
        <button className="gold" onClick={() => { sounds.chips(); addChips(); onAdd?.(); }}>{t("addChips", amount(START_CHIPS))}</button>
      }
    >
      <div className="top-up">
        <Stack n={chips} w={44} high={8} />
        <b><Count n={chips} /></b>
        <p>{t(short ? "outNote" : "topUpNote")}</p>
      </div>
    </Sheet>
  );
}

// At a table: only when there aren't enough for the next hand.
export function OutOfChips() {
  const asked = useAsked();
  useEffect(() => () => void forget(), []);
  if (!asked) return null;
  return (
    <TopUp
      short
      onClose={() => {
        forget();
        if (asked.leave) location.hash = "#/";
      }}
      onAdd={() => {
        if (wallet.get().chips < asked.least) return;
        forget();
        asked.then();
      }}
    />
  );
}
