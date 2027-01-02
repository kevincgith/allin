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
  // The rest are for you to choose from.
  // A red beret over long auburn waves.
  beret: ["#9fd0c0", "#4f9583", (mood) => (
    <>
      <path d="M24 40q-10 14-4 26-7 8 0 20l20 4h20l20-4q7-12 0-20 6-12-4-26z" fill="#7a3a1e" />
      <path d="M12 104q2-26 28-29 10 7 20 0 26 3 28 29z" fill="#2c3550" />
      <path d="M38 75q12 13 24 0l4 4q-16 17-32 0z" fill="#f7f3e8" />
      <Head skin="#fbdcc2" shade="#eab694" />
      <path d="M26 54q-4-30 22-32 28 0 26 32-5-4-7-14-18 2-29-9-2 15-12 23z" fill="#8f4725" />
      <path d="M22 30q0-20 30-20 28 0 27 14-1 8-14 5-22-3-37 5-6 2-6-4z" fill="#c9202e" /><path d="M52 10q0-5 4-6" fill="none" stroke="#8f1420" strokeWidth="3" strokeLinecap="round" />
      <path d="M30 22q8-8 22-8" fill="none" stroke="#f08a80" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <Eyes mood={mood} lashes />
      {nose}
      <g fill="#b9603c" opacity="0.5"><circle cx="35" cy="56" r="1" /><circle cx="38.500" cy="58" r="1" /><circle cx="62" cy="58" r="1" /><circle cx="65.500" cy="56" r="1" /></g>
      <Mouth mood={mood}><path d="M43 62.500q7 5.500 14 0" {...line} stroke="#b3302f" strokeWidth="2.7" /></Mouth>
    </>
  )],
  // Curls and a big pair of headphones.
  beats: ["#ffcf5c", "#dd942a", (mood) => (
    <>
      <path d="M12 104q2-26 28-29 10 7 20 0 26 3 28 29z" fill="#5a3d8f" />
      <path d="M36 76q14 14 28 0l3 5q-17 15-34 0z" fill="#432b70" />
      <path d="M45 88v11M55 88v11" stroke="#f7f3e8" strokeWidth="2.2" strokeLinecap="round" />
      <Head skin="#9a6238" shade="#774623" />
      <g fill="#1e1512"><circle cx="31" cy="31" r="8" /><circle cx="39" cy="23" r="9" /><circle cx="50" cy="19" r="9.500" /><circle cx="61" cy="23" r="9" /><circle cx="69" cy="31" r="8" /><path d="M28 40q-3-24 22-25 25 1 22 25-4-5-7-6-15-4-30 0-4 1-7 6z" /></g>
      <path d="M25 48q-3-38 25-38t25 38" fill="none" stroke="#2b2f3a" strokeWidth="5" /><path d="M31 25q7-11 19-11.500" fill="none" stroke="#8f97ab" strokeWidth="1.600" strokeLinecap="round" />
      <rect x="18" y="41" width="11" height="19" rx="5.500" fill="#c9202e" /><rect x="71" y="41" width="11" height="19" rx="5.500" fill="#c9202e" />
      <path d="M36 41.500q5-3 9-.8M55 40.700q5-2.200 9 .8" {...line} strokeWidth="2.400" />
      <Eyes mood={mood} />
      {nose}
      <Mouth mood={mood}><path d="M42 61q8 8 16 0-8 2-16 0z" fill="#fff" stroke={INK} strokeWidth="1.800" strokeLinejoin="round" /></Mouth>
    </>
  )],
  // A teal headscarf with a gold edge.
  scarf: ["#f3b7a6", "#cf7a66", (mood) => (
    <>
      <path d="M12 104q2-24 26-28h24q24 4 26 28z" fill="#3b2f5c" />
      <path d="M50 11q-31 0-31 36 0 27 12 38 19 9 38 0 12-11 12-38 0-36-31-36z" fill="#16808a" />
      <path d="M27 76q23 20 46 0 5 12-2 21-21 8-42 0-7-9-2-21z" fill="#1c98a3" />
      <path d="M33 84q18 10 34 0" fill="none" stroke="#0d5a62" strokeWidth="1.800" strokeLinecap="round" />
      <path d="M50 22q-22 0-22 25 0 24 22 26 22-2 22-26 0-25-22-25z" fill="#e0ab7c" />
      <path d="M64 27q8 7 8 20 0 24-22 26 14-7 14-26z" fill="#c1865a" opacity="0.55" />
      <path d="M27 50q-2-32 23-32t23 32q-3-16-23-17-20 1-23 17z" fill="#16808a" />
      <path d="M50 33q-23 1-23 17 1 22 23 24 22-2 23-24 0-16-23-17z" fill="none" stroke="#f0c65a" strokeWidth="2" />
      <path d="M29 22q8-7 19-7" fill="none" stroke="#7fd6db" strokeWidth="2.400" strokeLinecap="round" opacity="0.7" />
      <Eyes mood={mood} lashes />
      {nose}
      <Mouth mood={mood}><path d="M43 62.500q7 5 14 0" {...line} stroke="#8f2a2a" strokeWidth="2.700" /></Mouth>
    </>
  )],
  // An old hand: flat cap, white beard.
  sage: ["#b9c4d6", "#73819c", (mood) => (
    <>
      <path d="M12 104q2-26 28-29 10 7 20 0 26 3 28 29z" fill="#5c4632" />
      <path d="M38 75l12 12 12-12 4 3-10 22H44L34 78z" fill="#f2ead8" />
      <Head skin="#f0c4a0" shade="#d79c76" />
      <path d="M28 44q-3 10 1 20 5 18 21 20 16-2 21-20 4-10 1-20-3 11-8 13-14-5-28 0-5-2-8-13z" fill="#f4f1ea" />
      <path d="M71 52q0 24-21 32 16-2 21-20z" fill="#cfcabf" opacity="0.7" />
      <path d="M24 35q0-20 27-21 25 1 26 17l-1 5q-24-8-46 1z" fill="#6b5a46" />
      <path d="M22 37q24-13 46-5-16 2-38 12-9 1-8-7z" fill="#4f4132" /><path d="M32 22q8-5 18-5" fill="none" stroke="#a39078" strokeWidth="2.400" strokeLinecap="round" />
      <path d="M35 42.500q5-3.500 10-.8M55 41.700q5-2.700 10 .8" fill="none" stroke="#e9e4d8" strokeWidth="3.400" strokeLinecap="round" />
      <Eyes mood={mood} />
      {nose}
      <Mouth mood={mood}><path d="M44 65q6 4 12 0" {...line} strokeWidth="2.400" /></Mouth>
      <path d="M50 58.500q-6-3-13 2 7 3 13 .5 6 2.500 13-.5-7-5-13-2z" fill="#fffdf7" />
    </>
  )],
  // Dressed for New Year: a lion dancer's hood.
  lion: ["#ffe08a", "#e8a92e", (mood) => (
    <>
      <path d="M12 104q2-26 28-29 10 7 20 0 26 3 28 29z" fill="#c4232f" /><path d="M50 82v20" stroke="#f0c65a" strokeWidth="2.400" /><circle cx="50" cy="90" r="2.400" fill="#f0c65a" />
      <circle cx="24" cy="24" r="10" fill="#c4232f" /><circle cx="76" cy="24" r="10" fill="#c4232f" /><circle cx="24" cy="24" r="5" fill="#f7a8a0" /><circle cx="76" cy="24" r="5" fill="#f7a8a0" />
      <path d="M50 9Q17 9 19 48q1 24 15 32h32q14-8 15-32Q83 9 50 9z" fill="#d92b36" />
      <path d="M50 27q-24 0-23.500 23Q28 72 50 75q22-3 23.500-25Q74 27 50 27z" fill="#fffaf0" />
      <Head skin="#fbdcc2" shade="#eab694" />
      <path d="M28 41q2-13 22-13t22 13q-9-6-22-6t-22 6z" fill="#fffaf0" />
      <circle cx="39" cy="19" r="5.500" fill="#fff" stroke="#f0c65a" strokeWidth="2" /><circle cx="61" cy="19" r="5.500" fill="#fff" stroke="#f0c65a" strokeWidth="2" /><circle cx="39.500" cy="20" r="2.300" fill={INK} /><circle cx="60.500" cy="20" r="2.300" fill={INK} />
      <circle cx="50" cy="12" r="4.500" fill="#2fae74" stroke="#f0c65a" strokeWidth="1.500" /><path d="M46 26q4 3.500 8 0" fill="none" stroke="#f0c65a" strokeWidth="2.400" strokeLinecap="round" />
      <Eyes mood={mood} />
      {nose}
      <g fill="#ef8f7d" opacity="0.55"><circle cx="35" cy="57" r="4.200" /><circle cx="65" cy="57" r="4.200" /></g>
      <Mouth mood={mood}><path d="M43 61q7 7.500 14 0z" fill="#7a1f22" /></Mouth>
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
