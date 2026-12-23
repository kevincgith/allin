import { settings } from "../settings";

// The table's sounds, made on the spot: nothing to download.
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!settings.get().sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

// A card on felt: a short burst of dull noise.
function snap(at: number, loud: number, pitch: number) {
  const a = audio();
  if (!a) return;
  const n = Math.floor(a.sampleRate * 0.07);
  const buffer = a.createBuffer(1, n, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
  const source = a.createBufferSource();
  source.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = pitch;
  filter.Q.value = 0.7;
  const gain = a.createGain();
  gain.gain.value = loud;
  source.connect(filter).connect(gain).connect(a.destination);
  source.start(a.currentTime + at);
}

function note(at: number, hz: number, long: number, loud: number) {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = hz;
  const gain = a.createGain();
  const t = a.currentTime + at;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, t + long);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + long);
}

export const sounds = {
  deal: () => { for (let i = 0; i < 13; i++) snap(i * 0.045, 0.22, 2600); },
  play: () => snap(0.12, 0.7, 1500),
  bomb: () => { snap(0.1, 1, 300); snap(0.16, 0.9, 700); note(0.1, 82, 0.5, 0.3); },
  pick: () => snap(0, 0.12, 3200),
  chips: () => { for (let i = 0; i < 5; i++) note(i * 0.055 + 0.02 * (i % 2), 3100 + 260 * (i % 3), 0.07, 0.05); },
  pass: () => note(0, 220, 0.12, 0.06),
  turn: () => note(0, 660, 0.18, 0.05),
  win: () => [523, 659, 784, 1047].forEach((hz, i) => note(i * 0.11, hz, 0.5, 0.12)),
  lose: () => [330, 262].forEach((hz, i) => note(i * 0.16, hz, 0.4, 0.08)),
};
