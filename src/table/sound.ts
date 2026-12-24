import { settings } from "../settings";

// The table's sounds, made on the spot: nothing to download, and nobody
// else's. They're one set: cards are soft noise, chips are clay clicks, and
// anything with a tune is the same mallet in the same key, all in one small
// room at one level.
interface Room { ctx: AudioContext; out: AudioNode; noise: AudioBuffer }
let room: Room | null = null;

function open(): Room {
  const ctx = new AudioContext();
  // Quiet when the phone is, and never stops your music, where that can be asked.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "ambient";
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const master = ctx.createGain();
  master.gain.value = 0.55;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -16;
  limit.ratio.value = 5;
  const echo = ctx.createConvolver();
  const tail = ctx.createBuffer(2, ctx.sampleRate * 0.45, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 5;
  }
  echo.buffer = tail;
  const wet = ctx.createGain();
  wet.gain.value = 0.14;
  master.connect(limit);
  master.connect(echo).connect(wet).connect(limit);
  limit.connect(ctx.destination);
  return { ctx, out: master, noise };
}

function audio(): Room | null {
  if (!settings.get().sound || document.hidden) return null;
  try {
    room ??= open();
    if (room.ctx.state !== "running") void room.ctx.resume();
    return room;
  } catch {
    return null;
  }
}

// Rises at once, then dies away.
function shaped(r: Room, at: number, loud: number, rise: number, long: number): [GainNode, number] {
  const gain = r.ctx.createGain();
  const t = r.ctx.currentTime + at;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(loud, t + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
  gain.connect(r.out);
  return [gain, t];
}

// Air and paper: noise through a band that may slide.
function brush(at: number, loud: number, from: number, to: number, long: number, rise = 0.004) {
  const r = audio();
  if (!r) return;
  const [gain, t] = shaped(r, at, loud, rise, long);
  const source = r.ctx.createBufferSource();
  source.buffer = r.noise;
  const band = r.ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.8;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + long);
  source.connect(band).connect(gain);
  source.start(t, Math.random() * 0.5, long + 0.02);
}

function tone(at: number, hz: number, loud: number, long: number, slide = hz) {
  const r = audio();
  if (!r) return;
  const [gain, t] = shaped(r, at, loud, 0.004, long);
  const osc = r.ctx.createOscillator();
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(slide, t + long);
  osc.connect(gain);
  osc.start(t);
  osc.stop(t + long + 0.02);
}

// D major, five notes to the octave: whatever overlaps still agrees.
const [D4, A4, B4, D5, E5, Fs5, A5, D6] = [293.7, 440, 493.9, 587.3, 659.3, 740, 880, 1174.7];
const mallet = (at: number, hz: number, loud = 0.2, long = 0.5) => {
  tone(at, hz, loud, long);
  tone(at, hz * 3.93, loud * 0.22, long * 0.25);
};
// A card meets the cloth.
const card = (at: number, loud = 1) => {
  brush(at, 0.5 * loud, 2600, 900, 0.06);
  tone(at, 170, 0.16 * loud, 0.05, 90);
};
const chip = (at: number, k = 0) => {
  brush(at, 0.16, 5200, 3600, 0.025, 0.001);
  tone(at, 2350 + (k % 3) * 210, 0.055, 0.05);
  tone(at, 3720 + (k % 2) * 330, 0.03, 0.035);
};
const clatter = (at: number, n: number, gap = 0.05) => { for (let i = 0; i < n; i++) chip(at + i * gap + (i % 3) * 0.009, i); };
const tile = (at: number, loud = 1) => { tone(at, 1450, 0.1 * loud, 0.045, 1050); tone(at, 520, 0.12 * loud, 0.05, 380); brush(at, 0.24 * loud, 4200, 2600, 0.022, 0.001); };
const thud = (at: number, loud = 0.7) => { tone(at, 120, loud, 0.42, 42); brush(at, 0.5 * loud, 900, 160, 0.2); };

export const sounds = {
  deal: (n = 13) => { for (let i = 0; i < n; i++) brush(i * 0.045, 0.2 + (i % 3) * 0.03, 3400, 1500, 0.055); },
  play: () => { brush(0, 0.12, 900, 2600, 0.12, 0.08); card(0.12); },
  flip: () => { brush(0, 0.16, 1800, 3600, 0.08, 0.03); card(0.09, 0.6); },
  bomb: () => { card(0.1); thud(0.17); mallet(0.2, D4, 0.16, 0.7); },
  sweep: () => { brush(0, 0.4, 600, 4200, 0.24, 0.16); thud(0.22, 0.6); },
  pick: () => brush(0, 0.13, 2200, 3200, 0.035),
  chips: () => clatter(0, 5),
  pass: () => { tone(0, 150, 0.2, 0.08, 95); tone(0.1, 150, 0.14, 0.08, 95); }, // a knock on the table
  turn: () => mallet(0, A5, 0.09, 0.35),
  // Tiles are hard: they click on each other and on the wood.
  tile: () => tile(0),
  tiles: (n = 4, gap = 0.17) => { for (let i = 0; i < n; i++) { brush(i * gap, 0.16, 1500, 3000, 0.12, 0.08); tile(i * gap + 0.13); tile(i * gap + 0.17, 0.6); } },
  dice: () => { for (const [i, at] of [0.05, 0.2, 0.31, 0.42, 0.5, 0.59, 0.66, 0.74, 0.8, 0.9].entries()) { tone(at, 780 + ((i * 211) % 420), 0.12 - i * 0.008, 0.045, 520); brush(at, 0.2 - i * 0.014, 2600, 1700, 0.025, 0.001); } },
  allin: () => { clatter(0, 14, 0.034); thud(0.12, 0.45); mallet(0.5, D4, 0.16, 0.9); mallet(0.5, A4, 0.12, 0.9); },
  blackjack: () => [D5, Fs5, A5, D6].forEach((hz, i) => mallet(i * 0.07, hz, 0.17, 0.9)),
  win: () => [A4, D5, Fs5, A5].forEach((hz, i) => mallet(i * 0.1, hz, 0.18, i === 3 ? 0.9 : 0.45)),
  lose: () => { mallet(0, B4, 0.09, 0.3); mallet(0.14, E5 / 2, 0.09, 0.45); },
};
