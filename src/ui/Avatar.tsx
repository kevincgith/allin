import { type ReactNode, useEffect, useRef } from "react";
import { pace } from "../settings";

// The players, drawn for this game: head and shoulders in a 100 by 100 frame,
// in a few flat shapes that still read at the size of a thumbnail.
const INK = "#2a1a17";
const Head = ({ skin, shade }: { skin: string; shade: string }) => (
  <>
    <path d="M40 62h20v18q-10 9-20 0z" fill={shade} />
    <ellipse cx="27.5" cy="50" rx="4.5" ry="6.5" fill={skin} />
    <ellipse cx="72.5" cy="50" rx="4.5" ry="6.5" fill={shade} />
    <path d="M28 40q0-20 22-20t22 20v10q0 21-22 24-22-3-22-24z" fill={skin} />
    <path d="M62 22q10 5 10 18v10q0 21-22 24 14-7 14-26z" fill={shade} opacity="0.55" />
  </>
);
const line = { fill: "none", stroke: INK, strokeLinecap: "round" } as const;

export type Mood = "glad" | "sad" | "shocked" | undefined;

// Eyes shut with laughter, cast down, wide open, or as they usually are: those
// blink, and look about when it's their turn.
const Eyes = ({ mood, lashes = false }: { mood: Mood; lashes?: boolean }) =>
  mood === "glad" ? <path d="M36 51q5-7 10 0M54 51q5-7 10 0" {...line} strokeWidth="2.8" />
  : mood === "sad" ? <path d="M36 48q5 5.5 10 1M54 49q5 4.5 10-1M35 42l9-3.5M65 42l-9-3.5" {...line} strokeWidth="2.5" />
  : mood === "shocked" ? (
    <g fill={INK}>
      <g fill="#fff" stroke={INK} strokeWidth="1.5"><circle cx="41" cy="48.5" r="6" /><circle cx="59" cy="48.5" r="6" /></g>
      <circle cx="41" cy="48.5" r="2.4" /><circle cx="59" cy="48.5" r="2.4" />
      <path d="M35 39q5-4 10-1.5M65 39q-5-4-10-1.500" {...line} strokeWidth="2.4" />
    </g>
  ) : (
    <g className="eyes" fill={INK}>
      <ellipse cx="41" cy="49" rx="3" ry="3.7" />
      <ellipse cx="59" cy="49" rx="3" ry="3.7" />
      <g fill="#fff"><circle cx="42.1" cy="47.6" r="1.1" /><circle cx="60.1" cy="47.6" r="1.1" /></g>
      {lashes && <path d="M36 47.5q5-5 9.5-.5M64 47.5q-5-5-9.5-.5" {...line} strokeWidth="1.8" />}
    </g>
  );
// A mouth of their own, unless they've just won or lost.
const Mouth = ({ mood, children }: { mood: Mood; children: ReactNode }) =>
  mood === "glad" ? <><path d="M40 59.5q10 2.5 20 0-1.5 10.5-10 10.5t-10-10.5z" fill="#7a1f22" /><path d="M42 60.400q8 1.6 16 0l-.8 2.800q-7.2 1.2-14.4 0z" fill="#fff" /></>
  : mood === "sad" ? <path d="M43 65.5q7-5.5 14 0" {...line} strokeWidth="2.5" />
  : mood === "shocked" ? <ellipse cx="50" cy="65" rx="4.6" ry="5.6" fill="#7a1f22" stroke={INK} strokeWidth="1.6" />
  : children;
const nose = <path d="M50 52q2.5 4-.5 5.5" {...line} strokeWidth="1.6" opacity="0.45" />;

const FACES = {
  // You: a card player's green visor.
  king: ["#f08c6c", "#c4513d", (mood) => (
    <>
      <path d="M12 104q2-26 28-29 10 7 20 0 26 3 28 29z" fill="#28456b" />
      <path d="M40 75l10 14 10-14 5 2-9 20H44l-9-20z" fill="#f7f3e8" />
      <path d="M26 46q-5-32 24-32t24 32l-5-8H31z" fill="#3b2620" />
      <Head skin="#f3c79d" shade="#dda275" />
      <path d="M27 40q-1-24 23-24t23 24q-23-7-46 0z" fill="#3b2620" />
      <path d="M26 35q24-9 48 0v6q-24-8-48 0z" fill="#136b4a" />
      <path d="M26 40q24-8 48 0 7 4 8 8-32-10-64 0 1-4 8-8z" fill="#2fae74" />
      <path d="M26 40q24-8 48 0" fill="none" stroke="#a9ecc8" strokeWidth="1.5" opacity="0.7" />
      <Eyes mood={mood} />
      {nose}
      <Mouth mood={mood}><path d="M42 62q8 6.5 16-1" {...line} strokeWidth="2.4" /></Mouth>
    </>
  )],
  // Fai: the croupier, in a waistcoat and bow tie.
  jack: ["#5fb0d9", "#2f79ad", (mood) => (
    <>
      <path d="M12 104q2-26 28-29 10 7 20 0 26 3 28 29z" fill="#f7f3e8" />
      <path d="M26 78l18 26H14q1-17 12-26zM74 78l-18 26h30q-1-17-12-26z" fill="#2b2530" />
      <path d="M50 82l-11-6v13zM50 82l11-6v13z" fill="#c9202e" /><circle cx="50" cy="82.5" r="3" fill="#8f1420" />
      <Head skin="#f6d0ab" shade="#e0a981" />
      <path d="M26 47q-6-33 22-35 30-2 27 35-3-4-4-10-19 1-29-10-3 10-12 11-2 5-4 9z" fill="#221a22" />
      <path d="M42 15q16-5 27 12" fill="none" stroke="#5a4a5c" strokeWidth="2.5" strokeLinecap="round" />
      {(!mood || mood === "glad") && <path d="M36 42.5q5-3 9-.8M55 41.7q5-2.2 9 .8" {...line} strokeWidth="2.6" />}
      <Eyes mood={mood} />
      {nose}
      <Mouth mood={mood}><path d="M42 61q8 8 16 0-8 2-16 0z" fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" /></Mouth>
    </>
  )],
  // Mei: a black bob, jade earrings, a red qipao.
  queen: ["#f5cf9a", "#e29f63", (mood) => (
    <>
      <path d="M22 78q-7-22-2-40Q25 11 50 11t30 27q5 18-2 40l-16 3H38z" fill="#1d1720" />
      <path d="M12 104q2-25 28-28 10 6 20 0 26 3 28 28z" fill="#c4232f" />
      <path d="M38 73q12 9 24 0l1 9q-13 8-26 0z" fill="#a3141f" stroke="#f0c65a" strokeWidth="1.7" />
      <path d="M50 86q7 4 13 14" fill="none" stroke="#f0c65a" strokeWidth="1.8" /><circle cx="50" cy="86" r="2.3" fill="#f0c65a" />
      <Head skin="#fadcc0" shade="#ebb795" />
      <path d="M26 54q-4-38 24-38t24 38q-4-7-5-15-19 3-38 0-1 8-5 15z" fill="#1d1720" />
      <path d="M33 25q7-7 18-6" fill="none" stroke="#56465e" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="26.5" cy="61" r="3.4" fill="#2fae74" /><circle cx="73.5" cy="61" r="3.4" fill="#2fae74" />
      <Eyes mood={mood} lashes />
      {nose}
      <g fill="#ef8f7d" opacity="0.5"><circle cx="35" cy="57" r="4" /><circle cx="65" cy="57" r="4" /></g>
      <Mouth mood={mood}><path d="M44 62.5q3-2 6-.5 3-1.5 6 .5-6 6.5-12 0z" fill="#c4232f" /></Mouth>
    </>
  )],
  // Ling: hair up with a gold pin, and glasses that miss nothing.
  lady: ["#c9a3dc", "#8a5cab", (mood) => (
    <>
      <path d="M26 20L76 5" stroke="#f0c65a" strokeWidth="3.4" strokeLinecap="round" /><circle cx="76.5" cy="5.5" r="4" fill="#c9202e" />
      <ellipse cx="50" cy="13" rx="14" ry="10.5" fill="#4a2a22" />
      <path d="M42 9q7-4 14 0" fill="none" stroke="#8a5a48" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 104q2-25 28-28 10 8 20 0 26 3 28 28z" fill="#1c6670" />
      <path d="M38 76q12 18 24 0l6 2q-18 27-36 0z" fill="#f7f3e8" />
      <Head skin="#f7d3b2" shade="#e3ad87" />
      <path d="M26 50q-5-32 24-32t24 32q-5-5-6-12-12-3-20-13-5 11-16 13-1 7-6 12z" fill="#4a2a22" />
      <Eyes mood={mood} lashes />
      <g fill="rgb(255 255 255 / 0.18)" stroke="#b3261e" strokeWidth="2.2"><circle cx="40.5" cy="49" r="8" /><circle cx="59.5" cy="49" r="8" /><path d="M48.5 48q1.5-1.5 3 0M32.5 47l-5-1M67.5 47l5-1" fill="none" /></g>
      <path d="M50 54q2 3-.5 4.5" {...line} strokeWidth="1.5" opacity="0.45" />
      <Mouth mood={mood}><path d="M43 63.5q8 5 14-1" {...line} stroke="#a3322c" strokeWidth="2.6" /></Mouth>
    </>
  )],
} satisfies Record<string, [string, string, (mood: Mood) => ReactNode]>;
export type Face = keyof typeof FACES;

export const Avatar = ({ face, mood }: { face: Face; mood?: Mood }) => {
  const [light, dark, figure] = FACES[face];
  const ref = useRef<HTMLSpanElement>(null);
  // A blink every few seconds, each in their own time. (By a timer: one that
  // ran all the while in CSS would keep the phone drawing.)
  useEffect(() => {
    let timer = 0;
    const blink = () => {
      if (pace() && !matchMedia("(prefers-reduced-motion: reduce)").matches) ref.current?.querySelector(".eyes")?.animate([{ scale: "1" }, { scale: "1 0.08" }, { scale: "1" }], 190);
      timer = window.setTimeout(blink, 2200 + Math.random() * 4200);
    };
    timer = window.setTimeout(blink, 600 + Math.random() * 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <span ref={ref} className={`avatar${mood ? ` ${mood}` : ""}`} style={{ background: `radial-gradient(circle at 50% 35%, ${light}, ${dark})` }}>
      <svg viewBox="10 2 80 80" width="100%" height="100%" aria-hidden="true">{figure(mood)}</svg>
    </span>
  );
};
