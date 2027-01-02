import { type CSSProperties, useEffect, useRef } from "react";
import { pace } from "../settings";
import { Suit } from "../ui/Suit";
import { Effect, type EffectName } from "./Effects";
import { sounds } from "./sound";

// A big moment, called out over the table. Each kind has its own size:
// a call is a word, a bomb shakes the table, a win rains suits.
export interface MomentInfo {
  key: string;
  kind: "call" | "bomb" | "sweep" | "allin" | "blackjack" | "win";
  text?: string;
  by?: number | undefined; // whose doing it is: the others are taken aback
  art?: EffectName | undefined; // a picture to go with it
  wait?: number; // ms at medium speed, till what it's about has landed
}
const LONG = { call: 1150, bomb: 1500, sweep: 1500, allin: 1500, blackjack: 1900, win: 2300 };
const SUITS = ["S", "H", "C", "D"] as const;

export function Moment({ kind, text, art, wait = 0, onDone }: MomentInfo & { onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const long = art ? 1700 : LONG[kind];
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!pace()) return done.current();
    const timers = [
      setTimeout(() => {
        if (kind === "allin" || kind === "blackjack") sounds[kind]();
        if (kind === "bomb" || kind === "sweep")
          ref.current?.closest(".stage")?.animate([0, -9, 8, -6, 4, -2, 0].map((x) => ({ transform: `translate(${x}px, ${x / -2}px)` })), { duration: 420, delay: art ? 510 * pace() : 170 });
      }, wait * pace()),
      setTimeout(() => done.current(), (wait + long) * pace() + 60),
    ];
    // A tap anywhere is the end of it, and still does what it was for.
    const skip = () => done.current();
    addEventListener("pointerdown", skip, { capture: true });
    return () => {
      timers.forEach(clearTimeout);
      removeEventListener("pointerdown", skip, { capture: true });
    };
  }, [kind, wait, art, long]);
  if (!pace()) return null;
  return (
    <div ref={ref} className={`moment is-${kind}${art ? " with-art" : ""}`} style={{ "--wait": `${wait * pace()}ms`, "--long": `${long * pace()}ms` } as CSSProperties}>
      {kind === "win" && Array.from({ length: 26 }, (_, i) => (
        <i key={i} className={i % 2 ? "red" : ""} style={{ left: `${(i * 37 + 9) % 100}%`, "--turn": `${((i * 83) % 500) - 250}deg`, "--sway": `${((i * 29) % 90) - 45}px`, fontSize: 15 + ((i * 7) % 14), animationDelay: `calc(var(--wait) + ${((i * 53) % 70) / 100}s)` } as CSSProperties}><Suit suit={SUITS[i % 4]!} /></i>
      ))}
      {kind !== "win" && kind !== "call" && <em />}
      {art && <Effect name={art} />}
      {text && <span data-text={text}>{text}</span>}
    </div>
  );
}
