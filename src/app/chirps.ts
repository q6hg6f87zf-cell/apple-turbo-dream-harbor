/** Georgie's voice. No words, ever: chirps, whirls and squeaks, a little different every time, made on the spot. */
export type Mood = "hello" | "yes" | "no" | "what" | "wow" | "happy" | "proud" | "shy" | "sad" | "sleepy" | "love" | "hum" | "try" | "giggle" | "oops" | "look";
let audio: AudioContext | null = null;
let out: GainNode | null = null;
let quiet = false;
export const hushed = () => quiet;
export function hush(on: boolean) { quiet = on; try { localStorage.setItem("georgie-quiet", on ? "1" : ""); } catch { /* Just for now, then. */ } if (out) out.gain.value = on ? 0 : 1; }
try { quiet = typeof localStorage !== "undefined" && localStorage.getItem("georgie-quiet") === "1"; } catch { /* Private browsing. */ }
/** Phones only let a page make sound after a tap, so this runs on the first one. */
export function wake() {
  try {
    audio ??= new AudioContext();
    if (!out) { out = audio.createGain(); out.gain.value = quiet ? 0 : 1; const soft = audio.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 5200; out.connect(soft).connect(audio.destination); }
    if (audio.state === "suspended") void audio.resume();
  } catch { /* No sound on this device. */ }
}
/** One chirp: slides from one pitch to another, with a wobble on top. */
function chirp(at: number, from: number, to: number, long: number, loud = 0.075, wob = 0, kind: OscillatorType = "sine") {
  if (!audio || !out) return;
  const t = audio.currentTime + at;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = kind;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(60, to), t + long);
  if (wob) { const v = audio.createOscillator(); const d = audio.createGain(); v.frequency.value = 24 + Math.random() * 10; d.gain.value = wob; v.connect(d).connect(o.frequency); v.start(t); v.stop(t + long); }
  // A second voice an octave up, very quiet, is what makes him sound like a small machine and not a whistle.
  const h = audio.createOscillator();
  const hg = audio.createGain();
  h.type = "square";
  h.frequency.setValueAtTime(from * 2, t);
  h.frequency.exponentialRampToValueAtTime(Math.max(60, to * 2), t + long);
  hg.gain.value = 0.045;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.02, long / 3));
  g.gain.setValueAtTime(loud, t + long * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g); h.connect(hg).connect(g); g.connect(out);
  o.start(t); h.start(t); o.stop(t + long + 0.02); h.stop(t + long + 0.02);
}
const r = (a: number, b: number) => a + Math.random() * (b - a);
const SAY: Record<Mood, (k: number) => void> = {
  hello: (k) => { chirp(0, 900 * k, 1500 * k, 0.1); chirp(0.13, 1300 * k, 1900 * k, 0.14); },
  yes: (k) => { chirp(0, 1100 * k, 1500 * k, 0.07); chirp(0.1, 1500 * k, 1750 * k, 0.09); },
  no: (k) => { chirp(0, 900 * k, 620 * k, 0.13); chirp(0.17, 760 * k, 520 * k, 0.16); },
  what: (k) => { chirp(0, 800 * k, 820 * k, 0.09); chirp(0.12, 900 * k, 1900 * k, 0.24, 0.07, 30); },
  wow: (k) => { chirp(0, 700 * k, 2300 * k, 0.32, 0.08, 60); chirp(0.36, 2200 * k, 1700 * k, 0.14); },
  happy: (k) => { for (let i = 0; i < 4; i += 1) chirp(i * 0.09, r(1200, 1500) * k, r(1700, 2300) * k, 0.07); },
  proud: (k) => { [880, 1108, 1318, 1760].forEach((f, i) => chirp(i * 0.1, f * k, f * k * 1.02, i === 3 ? 0.26 : 0.09, 0.075, i === 3 ? 26 : 0)); },
  shy: (k) => { chirp(0, 1300 * k, 1200 * k, 0.07, 0.035); chirp(0.18, 1250 * k, 1420 * k, 0.09, 0.03); },
  sad: (k) => { chirp(0, 1000 * k, 520 * k, 0.5, 0.06, 16); },
  sleepy: (k) => { chirp(0, 480 * k, 300 * k, 0.6, 0.045, 8, "triangle"); chirp(0.9, 320 * k, 460 * k, 0.5, 0.03, 0, "triangle"); },
  love: (k) => { chirp(0, 1100 * k, 1650 * k, 0.16, 0.06, 22); chirp(0.2, 1500 * k, 1250 * k, 0.12, 0.06); chirp(0.36, 1300 * k, 2000 * k, 0.26, 0.055, 30); },
  hum: (k) => { [659, 784, 880, 784, 988, 880, 784, 659].forEach((f, i) => chirp(i * 0.17, f * k, f * k, 0.15, 0.05, 10, "triangle")); },
  try: (k) => { chirp(0, 300 * k, 900 * k, 0.36, 0.06, 80, "triangle"); },
  giggle: (k) => { for (let i = 0; i < 6; i += 1) chirp(i * 0.065, (1900 - i * 90) * k, (1500 - i * 80) * k, 0.05, 0.06); },
  oops: (k) => { chirp(0, 1700 * k, 420 * k, 0.28, 0.075, 40); chirp(0.4, 700 * k, 720 * k, 0.08, 0.04); },
  look: (k) => { chirp(0, 1000 * k, 1180 * k, 0.06, 0.05); chirp(0.16, 1000 * k, 1240 * k, 0.06, 0.05); },
};
/** `who` keeps each Georgie at his own pitch, so a visitor doesn't sound like yours. */
export function speak(m: Mood, who = 0) { if (quiet || !audio || document.hidden) return; SAY[m](1 + (who % 7) * 0.045 - 0.08 + Math.random() * 0.05); }
/** Everything that isn't him: a bounce, a splash, a twang. */
export function sound(kind: "boing" | "splash" | "pop" | "twang" | "whoosh" | "ding" | "thud" | "crackle") {
  if (quiet || !audio || !out) return;
  if (kind === "boing") chirp(0, 180, 520, 0.22, 0.09, 40, "triangle");
  if (kind === "pop") chirp(0, 420, 1300, 0.05, 0.08);
  if (kind === "ding") { chirp(0, 1760, 1760, 0.5, 0.05); chirp(0, 2637, 2637, 0.4, 0.025); }
  if (kind === "thud") chirp(0, 150, 62, 0.16, 0.13, 0, "triangle");
  if (kind === "twang") [330, 415, 494, 659].forEach((f, i) => chirp(i * 0.05, f, f * 0.995, 0.7, 0.045, 5, "triangle"));
  if (kind === "splash" || kind === "whoosh" || kind === "crackle") {
    const long = kind === "crackle" ? 0.12 : 0.45;
    const b = audio.createBuffer(1, Math.round(audio.sampleRate * long), audio.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const s = audio.createBufferSource();
    const f = audio.createBiquadFilter();
    const g = audio.createGain();
    f.type = "bandpass";
    f.frequency.setValueAtTime(kind === "splash" ? 1800 : 500, audio.currentTime);
    f.frequency.exponentialRampToValueAtTime(kind === "splash" ? 600 : 1900, audio.currentTime + long);
    g.gain.value = 0.22;
    s.buffer = b;
    s.connect(f).connect(g).connect(out);
    s.start();
  }
}
