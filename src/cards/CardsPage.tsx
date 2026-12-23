import { BLACK_JOKER, card, RANKS, RED_JOKER, SUITS, type Card } from "@allin/shared/cards/card";
import { deal, fullDeck, shuffle } from "@allin/shared/cards/deck";
import { useState } from "react";
import { useWords } from "../i18n";
import { secureRandom } from "../lib";
import { CardBack, CardFace } from "./PlayingCard";

const dealHand = (): Card[] => deal(shuffle(fullDeck(), secureRandom), 4, 13).hands[0]!.sort((a, b) => a - b);

// The deck to look over: a hand as it's held, every card, and the back.
export function CardsPage() {
  const t = useWords();
  const [hand, setHand] = useState(dealHand);
  return (
    <main className="cards-page">
      <header>
        <a className="button" href="#/">{t("lobby")}</a>
        <h1>{t("cards")}</h1>
      </header>
      <section>
        <div className="heading">
          <h2>{t("hand")}</h2>
          <button onClick={() => setHand(dealHand())}>{t("deal")}</button>
        </div>
        <div className="hand-rows">
          {hand.map((c) => (
            <CardFace key={c} card={c} />
          ))}
        </div>
      </section>
      <section>
        <h2>{t("deck")}</h2>
        <div className="deck">
          {[...SUITS].reverse().flatMap((s) => RANKS.map((r) => <CardFace key={card(r, s)} card={card(r, s)} />))}
          <CardFace card={RED_JOKER} />
          <CardFace card={BLACK_JOKER} />
        </div>
      </section>
      <section>
        <h2>{t("back")}</h2>
        <div className="back">
          <CardBack />
        </div>
      </section>
    </main>
  );
}
