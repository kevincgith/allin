// What stands on a blackjack table, and what's printed on it.
import { CardBack } from "../../cards/PlayingCard";
import type { Spot } from "../../table/place";

// Cards come out of the front of it.
export const Shoe = ({ x, y }: Spot) => (
  <div className="shoe" style={{ left: x, top: y }} aria-hidden="true"><div><CardBack /></div></div>
);

const COLOURS = ["#d8892b", "#7a3fa0", "#33363e", "#c4323b", "#3b6fb5", "#2f8a57"];
export const Tray = ({ x, y }: { x: number; y: number }) => (
  <div className="tray" style={{ left: x, top: y }} aria-hidden="true">
    {[...COLOURS, ...COLOURS].map((c, i) => <i key={i} style={{ color: c }} />)}
  </div>
);
