import type { Move } from "../scene/mini.js";
import { raspberry, room, sing, TAKES, type Mood } from "./georgie-voice";

/** When Georgie speaks, and every other small noise in the place. What he says, and how he sounds, is in `georgie-voice.ts`. */
export type { Mood };
let audio: AudioContext | null = null;
let out: GainNode | null = null;
/** His own way out. The softener on everything else would take the squeak off him. */
let his: GainNode | null = null;
let quiet = false;
export const hushed = () => quiet;
const ears = new Set<() => void>();
/** For anything that shows whether he's been hushed. */
export const onHush = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
export function hush(on: boolean) { quiet = on; ears.forEach((f) => f()); try { localStorage.setItem("georgie-quiet", on ? "1" : ""); } catch { /* Just for now, then. */ } for (const g of [out, his]) if (g) g.gain.value = on ? 0 : 1; }
try { quiet = typeof localStorage !== "undefined" && localStorage.getItem("georgie-quiet") === "1"; } catch { /* Private browsing. */ }
/** Phones only let a page make sound from inside a tap, and an iPhone goes quiet again after a call or a locked screen. This runs on every tap. */
export function wake() {
  try {
    audio ??= new AudioContext();
    if (!out) { out = audio.createGain(); out.gain.value = quiet ? 0 : 1; const soft = audio.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 5200; out.connect(soft).connect(audio.destination); }
    if (!his) {
      his = audio.createGain(); his.gain.value = quiet ? 0 : 1; his.connect(audio.destination);
      const [l, r2] = room(audio.sampleRate);
      const b = audio.createBuffer(2, l.length, audio.sampleRate); b.getChannelData(0).set(l); b.getChannelData(1).set(r2);
      const c = audio.createConvolver(); c.normalize = false; c.buffer = b; his.connect(c).connect(audio.destination);
    }
    if (audio.state !== "running") void audio.resume().catch(() => undefined);
  } catch { /* No sound on this device. */ }
}
/** An iPhone only counts the end of a tap, so that's what this listens for wherever he's standing about. */
let armed = false;
export function arm() {
  if (armed || typeof document === "undefined") return;
  armed = true;
  for (const k of ["touchend", "click", "keydown"] as const) document.addEventListener(k, wake, { capture: true, passive: true });
}
/** Straight away if sound's on, or the moment it comes on, unless that's so late it'd make no sense. */
function soon(f: () => void) {
  if (quiet || !audio || document.hidden) return;
  if (audio.state === "running") return f();
  const at = Date.now();
  void audio.resume().then(() => { if (Date.now() - at < 900) f(); }, () => undefined);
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
/** The level he's played at. Loud enough to hear over a phone's fan, never enough to jump at. */
const LEVEL = 0.07;
const lately = new Map<Mood, number>();
const mouths = new Map<number, { s: AudioBufferSourceNode; g: GainNode }>();
/** Out loud. He's only got one mouth, so anything he was still saying stops. */
function utter(make: (rate: number) => Float32Array, who: number) {
  if (!audio || !his) return;
  const d = make(audio.sampleRate);
  const b = audio.createBuffer(1, d.length, audio.sampleRate);
  b.getChannelData(0).set(d);
  const s = audio.createBufferSource();
  const g = audio.createGain();
  const was = mouths.get(who);
  if (was) { was.g.gain.setTargetAtTime(0, audio.currentTime, 0.008); try { was.s.stop(audio.currentTime + 0.05); } catch { /* Already finished. */ } }
  s.buffer = b;
  g.gain.value = LEVEL;
  s.connect(g).connect(his);
  mouths.set(who, { s, g });
  s.onended = () => { if (mouths.get(who)?.s === s) mouths.delete(who); };
  s.start();
}
/** Yours, at 0, is pitched just like the videos, give or take a hair. `who` gives everybody else's Georgie his own pitch. */
const pitch = (who: number) => [1, 1.09, 0.91, 1.14, 0.95, 1.05, 0.87][Math.abs(Math.trunc(who)) % 7] * r(0.985, 1.015);
/** Never the same take twice running, unless he's only got the one. */
export function speak(m: Mood, who = 0) {
  soon(() => {
    const all = TAKES[m];
    let i = Math.floor(Math.random() * all.length);
    if (i === lately.get(m)) i = (i + 1) % all.length;
    lately.set(m, i);
    utter((rate) => sing(all[i], rate, pitch(who)), who);
  });
}
/** For when he's had quite enough. */
const blow = () => soon(() => utter((rate) => raspberry(rate, r(0.95, 1.05)), 0));
/** What he might do when somebody taps him: how he sounds, how he moves, and what pops up over his head. */
export type Poke = { mood: Mood; move: Move; puff: string };
const POKES: Poke[] = [
  { mood: "giggle", move: "hop", puff: "♪" }, { mood: "what", move: "nod", puff: "?" }, { mood: "happy", move: "spin", puff: "♪" }, { mood: "love", move: "wave", puff: "♥" },
  { mood: "wow", move: "hop", puff: "!" }, { mood: "look", move: "nod", puff: "?" }, { mood: "hum", move: "dance", puff: "♪" }, { mood: "proud", move: "spin", puff: "★" },
  { mood: "shy", move: "nod", puff: "♥" }, { mood: "yes", move: "hop", puff: "!" }, { mood: "hello", move: "wave", puff: "♪" }, { mood: "try", move: "flip", puff: "!" },
];
let deck: Poke[] = [];
let taps: number[] = [];
/** Somebody tapped him. Never the same thing twice running, and he gets ticklish if they keep at it. */
export function poke(): Poke {
  wake();
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 2600), now];
  if (taps.length >= 8) { taps = []; blow(); sound("boing"); return { mood: "oops", move: "zoom", puff: "★" }; }
  if (taps.length >= 4) { speak("giggle"); return { mood: "giggle", move: taps.length % 2 ? "hop" : "roll", puff: "♪" }; }
  if (!deck.length) deck = [...POKES].sort(() => Math.random() - 0.5);
  const p = deck.pop()!;
  speak(p.mood);
  return p;
}
/**
 * Anywhere there's a picture of him, tapping it gets a sound and a squish. A picture that's a button still does what the
 * button does; he just pipes up on the way.
 */
export function listenForHim(): () => void {
  const tap = (e: MouseEvent) => {
    const him = (e.target as Element | null)?.closest?.("[data-him]") ?? (e.target as Element | null)?.closest?.("button,a")?.querySelector("[data-him]");
    if (!him) return;
    wake();
    if (him.closest("button,a,label,summary")) return speak((["hello", "yes", "look"] as const)[Math.floor(Math.random() * 3)]);
    poke();
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches) him.animate([{ scale: "1" }, { scale: "1.12 .84", offset: 0.25 }, { scale: ".94 1.1", offset: 0.55 }, { scale: "1" }], { duration: 420, easing: "ease-out" });
  };
  document.addEventListener("click", tap);
  return () => document.removeEventListener("click", tap);
}
/** Everything that isn't him: a bounce, a splash, a twang. */
export type Noise = "boing" | "splash" | "pop" | "twang" | "whoosh" | "ding" | "thud" | "crackle" | "wind" | "bells" | "birds" | "rustle" | "snip";
export const sound = (kind: Noise) => soon(() => noise(kind));
function noise(kind: Noise) {
  if (!audio || !out) return;
  if (kind === "bells") [1568, 1976, 2349].forEach((f, i) => chirp(i * 0.16, f, f * 0.998, 0.7, 0.028));
  if (kind === "birds") { chirp(0, 2600, 3400, 0.08, 0.028, 60); chirp(0.12, 3100, 2500, 0.1, 0.028, 60); chirp(0.42, 2800, 3500, 0.07, 0.022, 60); }
  if (kind === "boing") chirp(0, 180, 520, 0.22, 0.09, 40, "triangle");
  if (kind === "pop") chirp(0, 420, 1300, 0.05, 0.08);
  if (kind === "ding") { chirp(0, 1760, 1760, 0.5, 0.05); chirp(0, 2637, 2637, 0.4, 0.025); }
  if (kind === "thud") chirp(0, 150, 62, 0.16, 0.13, 0, "triangle");
  if (kind === "twang") [330, 415, 494, 659].forEach((f, i) => chirp(i * 0.05, f, f * 0.995, 0.7, 0.045, 5, "triangle"));
  if (kind === "snip") { chirp(0, 3200, 2100, 0.03, 0.05); chirp(0.06, 2600, 3600, 0.03, 0.05); }
  if (kind === "rustle" || kind === "splash" || kind === "whoosh" || kind === "crackle" || kind === "wind") {
    const long = kind === "crackle" ? 0.12 : kind === "wind" ? 1.6 : kind === "rustle" ? 0.22 : 0.45;
    const b = audio.createBuffer(1, Math.round(audio.sampleRate * long), audio.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (kind === "wind" ? Math.sin((i / d.length) * Math.PI) ** 2 : (1 - i / d.length) ** 2);
    const s = audio.createBufferSource();
    const f = audio.createBiquadFilter();
    const g = audio.createGain();
    f.type = "bandpass";
    f.frequency.setValueAtTime(kind === "splash" ? 1800 : 500, audio.currentTime);
    f.frequency.exponentialRampToValueAtTime(kind === "splash" ? 600 : 1900, audio.currentTime + long);
    g.gain.value = kind === "rustle" ? 0.05 : 0.22;
    s.buffer = b;
    s.connect(f).connect(g).connect(out);
    s.start();
  }
}

let falling: { stop(): void } | null = null;
/** Moon Dust pouring: a soft hiss with little bells in it, for as long as it's coming out. */
export function pouring(on: boolean) {
  if (!on) { falling?.stop(); falling = null; return; }
  if (falling || quiet || !audio || !out) return;
  const a = audio;
  const b = a.createBuffer(1, a.sampleRate, a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.03 ? 1 : 0.25);
  const s = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  s.buffer = b;
  s.loop = true;
  f.type = "bandpass";
  f.frequency.value = 3900;
  f.Q.value = 0.7;
  g.gain.setValueAtTime(0.0001, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.055, a.currentTime + 0.5);
  s.connect(f).connect(g).connect(out);
  s.start();
  const notes = [1568, 1760, 2093, 2349, 2637, 3136];
  const t = setInterval(() => { if (a.state === "running") chirp(0, notes[Math.floor(Math.random() * notes.length)], notes[Math.floor(Math.random() * notes.length)], 0.16, 0.012 + Math.random() * 0.01); }, 85);
  falling = { stop() { clearInterval(t); g.gain.cancelScheduledValues(a.currentTime); g.gain.setTargetAtTime(0.0001, a.currentTime, 0.12); s.stop(a.currentTime + 0.7); } };
}

let raining: { stop(): void } | null = null;
/** Water out of a can: soft noise with drops in it. */
export function watering(on: boolean) {
  if (!on) { raining?.stop(); raining = null; return; }
  if (raining || quiet || !audio || !out) return;
  const a = audio;
  const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = b.getChannelData(0);
  let low = 0;
  for (let i = 0; i < d.length; i += 1) { low += (Math.random() * 2 - 1 - low) * 0.32; d[i] = low * (0.7 + (Math.random() < 0.004 ? 2 : 0)); }
  const s = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  s.buffer = b;
  s.loop = true;
  f.type = "bandpass";
  f.frequency.value = 2300;
  f.Q.value = 0.5;
  g.gain.setValueAtTime(0.0001, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.11, a.currentTime + 0.25);
  s.connect(f).connect(g).connect(out);
  s.start();
  const t = setInterval(() => { if (a.state === "running") { const p = r(700, 1500); chirp(0, p, p * 1.7, 0.035, 0.012); } }, 120);
  raining = { stop() { clearInterval(t); g.gain.cancelScheduledValues(a.currentTime); g.gain.setTargetAtTime(0.0001, a.currentTime, 0.09); s.stop(a.currentTime + 0.6); } };
}
/** Notes that always sound right together, one for each thing that grows. */
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136];
/** Dust coming off a flower: three notes going up from its own. */
export const chime = (i: number) => soon(() => { for (const [k, n] of [0, 2, 4].entries()) chirp(k * 0.085, SCALE[Math.min(13, (i % 10) + n)], SCALE[Math.min(13, (i % 10) + n)] * 1.002, 0.55, 0.034); });
/** Something brushed on the way past. Bluebells ring. */
export const brush = (bells: boolean) => soon(() => { if (bells) { const n = SCALE[8 + Math.floor(Math.random() * 6)]; chirp(0, n, n * 0.999, 0.6, 0.016); } else noise("rustle"); });

let outside: { stop(): void } | null = null;
/** The garden when nobody's saying anything: the pond, birds while it's light and crickets once it's not. All very quiet. */
export function evening(on: boolean, dark = false) {
  outside?.stop();
  outside = null;
  if (!on) return;
  let stop = false;
  let t: ReturnType<typeof setTimeout>;
  const next = () => {
    if (stop) return;
    if (audio?.state === "running" && !quiet && !document.hidden) {
      if (dark) { const p = r(3900, 4500); for (let i = 0; i < 4; i += 1) chirp(i * 0.075, p, p * 0.99, 0.035, 0.006, 0); } else if (Math.random() < 0.6) { const p = r(2400, 3300); for (let i = 0; i < 2 + Math.floor(r(0, 3)); i += 1) chirp(i * r(0.1, 0.16), p * r(0.9, 1.2), p * r(0.9, 1.3), 0.07, 0.011, 40); }
      if (Math.random() < 0.3) { const p = r(420, 760); chirp(0.2, p, p * 1.9, 0.07, 0.014); }
    }
    t = setTimeout(next, dark ? r(700, 2600) : r(1600, 5200));
  };
  t = setTimeout(next, 900);
  outside = { stop() { stop = true; clearTimeout(t); } };
}
