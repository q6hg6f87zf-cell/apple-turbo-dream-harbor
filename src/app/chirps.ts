import type { Move } from "../scene/mini.js";
import { raspberry, room, sing, TAKES, type Mood } from "./georgie-voice";
import type { Noise, Play } from "./foley";

/** When things make a noise. How Georgie sounds is in `georgie-voice.ts`, and how everything else does is in `foley.ts`. */
export type { Mood, Noise };
let audio: AudioContext | null = null;
/** Two ways out, his and everything else's, so either can be turned down. Both go through a bit of the same room. */
let his: GainNode | null = null;
let things: GainNode | null = null;
let play: Play | null = null;
let shop: Promise<typeof import("./foley")> | null = null;
/** The workshop's fetched when somebody turns up, not before the page is. */
const open = () => (shop ??= import("./foley").catch((e: unknown) => { shop = null; throw e; }));
let quiet = false;
export const hushed = () => quiet;
const ears = new Set<() => void>();
/** For anything that shows whether he's been hushed. */
export const onHush = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
export function hush(on: boolean) { quiet = on; ears.forEach((f) => f()); try { localStorage.setItem("georgie-quiet", on ? "1" : ""); } catch { /* Just for now, then. */ } for (const g of [his, things]) if (g) g.gain.value = on ? 0 : 1; }
try { quiet = typeof localStorage !== "undefined" && localStorage.getItem("georgie-quiet") === "1"; } catch { /* Private browsing. */ }
/** Phones only let a page make sound from inside a tap, and an iPhone goes quiet again after a call or a locked screen. This runs on every tap. */
export function wake() {
  try {
    audio ??= new AudioContext();
    if (!his || !things) {
      const a = audio;
      const [l, r2] = room(a.sampleRate);
      const b = a.createBuffer(2, l.length, a.sampleRate); b.getChannelData(0).set(l); b.getChannelData(1).set(r2);
      const hall = a.createConvolver(); hall.normalize = false; hall.buffer = b; hall.connect(a.destination);
      const way = (far: number) => { const g = a.createGain(), s = a.createGain(); g.gain.value = quiet ? 0 : 1; s.gain.value = far; g.connect(a.destination); g.connect(s).connect(hall); return g; };
      his = way(1); things = way(0.6);
    }
    if (!play) void open().then((m) => { if (audio && things) play ??= m.player(audio, things); }, () => undefined);
    if (audio.state !== "running") void audio.resume().catch(() => undefined);
  } catch { /* No sound on this device. */ }
}
/** An iPhone only counts the end of a tap, so that's what this listens for wherever he's standing about. */
let armed = false;
export function arm() {
  if (armed || typeof document === "undefined") return;
  armed = true;
  void open().catch(() => undefined);
  for (const k of ["touchend", "click", "keydown"] as const) document.addEventListener(k, wake, { capture: true, passive: true });
}
/** Straight away if sound's on, or the moment it comes on, unless that's so late it'd make no sense. */
function soon(f: () => void) {
  if (quiet || !audio || document.hidden) return;
  if (audio.state === "running") return f();
  const at = Date.now();
  void audio.resume().then(() => { if (Date.now() - at < 900) f(); }, () => undefined);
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
  if (taps.length >= 8) { taps = []; blow(); sound("boing", 0.7); return { mood: "oops", move: "zoom", puff: "★" }; }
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
  void open().catch(() => undefined);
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
/** Everything that isn't him. `foley.ts` has the list, and what `n` means for each: how small it is, how long, or which note. */
export const sound = (kind: Noise, n?: number, loud?: number) => soon(() => { if (play) return play(kind, n, loud); const at = Date.now(); void open().then(() => { if (Date.now() - at < 500) play?.(kind, n, loud); }, () => undefined); });
/** Whatever's still going, gone: for when they've shut what was making it. */
export const still = () => play?.stop();
/** Worked out now, for something big that's nearly here. */
export const ready = (kind: Noise, n?: number) => { if (!quiet) play?.ready(kind, n); };

type Going = { stop(): void };
/** Something that keeps on until it's told not to. */
function goes(kind: "stream" | "dust" | "wheel", loud: number, up: number, down: number): Going | null {
  if (quiet || !audio || !things) return null;
  const a = audio;
  const g = a.createGain();
  let s: AudioBufferSourceNode | null = null;
  let done = false;
  g.gain.setValueAtTime(0.0001, a.currentTime);
  g.connect(things);
  void open().then((m) => {
    if (done) return;
    const d = m.loop(kind, a.sampleRate);
    const b = a.createBuffer(1, d.length, a.sampleRate);
    b.getChannelData(0).set(d);
    s = a.createBufferSource();
    s.buffer = b;
    s.loop = true;
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(loud, a.currentTime + up);
    s.connect(g);
    s.start();
  }, () => undefined);
  return { stop() { done = true; g.gain.cancelScheduledValues(a.currentTime); g.gain.setTargetAtTime(0.0001, a.currentTime, down); try { s?.stop(a.currentTime + down * 6); } catch { /* It never got going. */ } } };
}
let falling: Going | null = null;
/** Moon Dust pouring: sand with little bells in it, for as long as it's coming out. */
export function pouring(on: boolean) { if (!on) { falling?.stop(); falling = null; } else falling ??= goes("dust", 1.7, 0.5, 0.12); }
let raining: Going | null = null;
/** Water out of a can. */
export function watering(on: boolean) { if (!on) { raining?.stop(); raining = null; } else raining ??= goes("stream", 1.7, 0.25, 0.09); }

let turning: { s: AudioBufferSourceNode | null; g: GainNode; f: BiquadFilterNode; a: AudioContext; off: boolean } | null = null;
/** How it sounds through each kind of ground: how much of the top gets through, and how loud. */
const ROAD: Record<string, [bright: number, loud: number]> = { grass: [900, 0.8], snow: [620, 0.75], sand: [560, 0.8], moon: [420, 0.55], deck: [1900, 0.9], planks: [1500, 0.7], cobble: [1700, 1], stones: [1500, 0.85], chime: [1600, 0.5], glow: [2100, 0.7], track: [2600, 1], creek: [480, 0.5], bed: [700, 0.7] };
/** His wheel, for as long as somebody's driving. `v` is how fast, 0 to 1. Nothing and "" turns it off. */
export function rolling(v: number, on: string) {
  if (!on && v === 0) {
    const w = turning;
    turning = null;
    if (w) { w.off = true; w.g.gain.setTargetAtTime(0, w.a.currentTime, 0.08); try { w.s?.stop(w.a.currentTime + 0.5); } catch { /* It never got going. */ } }
    return;
  }
  if (quiet || !audio || !things) return;
  if (!turning) {
    const a = audio, g = a.createGain(), f = a.createBiquadFilter();
    f.type = "lowpass";
    g.gain.value = 0;
    f.connect(g).connect(things);
    const w = (turning = { s: null as AudioBufferSourceNode | null, g, f, a, off: false });
    void open().then((m) => { if (w.off) return; const d = m.loop("wheel", a.sampleRate), b = a.createBuffer(1, d.length, a.sampleRate); b.getChannelData(0).set(d); w.s = a.createBufferSource(); w.s.buffer = b; w.s.loop = true; w.s.connect(f); w.s.start(); }, () => undefined);
  }
  const { a, g, f, s } = turning, [bright, loud] = ROAD[on] ?? ROAD.grass;
  g.gain.setTargetAtTime(v < 0.03 ? 0 : (0.25 + 0.75 * v) * loud * 1.5, a.currentTime, 0.07);
  f.frequency.setTargetAtTime(bright * (0.55 + 0.9 * v), a.currentTime, 0.09);
  s?.playbackRate.setTargetAtTime(0.62 + 1.15 * v, a.currentTime, 0.09);
}

/** Dust coming off a flower: three notes going up from its own. They always sound right together. */
export const chime = (i: number) => [0, 2, 4].forEach((k) => setTimeout(() => sound("twinkle", (i % 10) + k - 3, 0.8), k * 43));
/** Something brushed on the way past. Bluebells ring. */
export const brush = (bells: boolean) => (bells ? sound("twinkle", 3 + Math.floor(Math.random() * 6), 0.4) : sound("rustle"));

let outside: Going | null = null;
/** The garden when nobody's saying anything: the pond, birds while it's light, and crickets and a frog once it's not. All very quiet. */
export function evening(on: boolean, dark = false) {
  outside?.stop();
  outside = null;
  if (!on) return;
  let stop = false;
  let t: ReturnType<typeof setTimeout>;
  const next = () => {
    if (stop) return;
    if (audio?.state === "running") {
      if (dark) sound(Math.random() < 0.16 ? "frog" : "crickets", undefined, r(0.4, 0.9)); else if (Math.random() < 0.6) sound("birds", undefined, r(0.25, 0.7));
      if (Math.random() < 0.25) sound("drip", undefined, r(0.25, 0.5));
    }
    t = setTimeout(next, dark ? r(700, 2600) : r(1800, 5600));
  };
  t = setTimeout(next, 900);
  outside = { stop() { stop = true; clearTimeout(t); } };
}
