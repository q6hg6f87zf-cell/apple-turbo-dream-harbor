/**
 * Every sound that isn't Georgie, built from what's making it: rock knocks like rock, water's made of bubbles, a fire's made of
 * snaps. No files to download. Each one's worked out the first time it's wanted, a few ways, so it's never quite the same twice.
 *
 * `n` is the one thing you can say about a sound. For most it's how small it is, 0 to 1. For the ones that go on, it's seconds.
 * For the musical ones, it's which note. What it means is beside each name in KIT.
 */
const TAU = Math.PI * 2;
type Of = (u: number) => number;
const fade = (k: number): Of => (u) => Math.exp(-k * u);
const swell = (p = 1): Of => (u) => Math.sin(Math.PI * u) ** p;
/** Comes on over the first `a` of it and goes over the last `z`. */
const hold = (a = 0.1, z = 0.2): Of => (u) => Math.min(1, u / a, (1 - u) / z);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const any = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];

/** Something to make a sound on. All times are seconds from the start of it. */
class Bench {
  readonly d: Float32Array;
  readonly rate: number;
  constructor(rate: number, secs: number) { this.rate = rate; this.d = new Float32Array(Math.ceil(secs * rate)); }
  /** One note of something struck, dying away. `t` is how long till you can't hear it. */
  ring(at: number, f: number, t: number, a: number) {
    if (f > this.rate * 0.45 || a === 0) return;
    const w = (TAU * f) / this.rate, r = Math.exp(-6.9 / (t * this.rate)), c = 2 * r * Math.cos(w), q = r * r, i0 = Math.max(0, Math.floor(at * this.rate)), end = Math.min(this.d.length, i0 + Math.ceil(t * this.rate * 1.15));
    let y1 = 0, y2 = -a * Math.sin(w) / r;
    for (let i = i0; i < end; i += 1) { const y = c * y1 - q * y2; this.d[i] += y; y2 = y1; y1 = y; }
  }
  /** Something with its own set of notes: how far apart they are is what says rock, or wood, or tin. */
  hit(at: number, f: number, of: readonly (readonly [ratio: number, secs: number, loud: number])[], a = 1, loose = 0.03) { for (const [k, t, v] of of) this.ring(at, f * k * rnd(1 - loose, 1 + loose), t * rnd(0.85, 1.15), a * v * rnd(0.75, 1.1)); }
  /** Moving air, or anything rubbing. `rough` breaks it into that many scraps a second. */
  air(at: number, secs: number, f: number | Of, q: number, env: Of, a: number, rough = 0) {
    const i0 = Math.max(0, Math.floor(at * this.rate)), n = Math.min(this.d.length - i0, Math.floor(secs * this.rate)), of = typeof f === "number" ? () => f : f, k = 1 / q;
    let g = 0, h = 0, s1 = 0, s2 = 0, e = 0, de = 0, m = 1, dm = 0, left = 0;
    for (let i = 0; i < n; i += 1) {
      if (!(i & 31)) { const u = i / n; g = Math.tan(Math.PI * Math.min(0.45, of(u) / this.rate)); h = 1 / (1 + g * (g + k)); const to = Math.max(0, env(Math.min(1, (i + 32) / n))); if (!i) e = Math.max(0, env(0)); de = (to - e) / 32; }
      if (rough) { if (left-- <= 0) { left = Math.max(4, Math.floor((this.rate / rough) * rnd(0.4, 1.6))); dm = (Math.random() ** 2.4 * 3.4 - m) / (left + 1); } m += dm; }
      const v1 = h * (s1 + g * (Math.random() * 2 - 1 - s2)), v2 = s2 + g * v1;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; e += de;
      this.d[i0 + i] += v1 * k * e * m * a;
    }
  }
  /** A note that moves. `fold` roughens it: 0 is a whistle, 1 is a buzz. */
  tone(at: number, secs: number, f: number | Of, env: Of, a: number, fold = 0) {
    const i0 = Math.max(0, Math.floor(at * this.rate)), n = Math.min(this.d.length - i0, Math.floor(secs * this.rate)), of = typeof f === "number" ? () => f : f;
    const over = Math.max(40, n * 0.12);
    let p = 0, w = 0, e = 0, de = 0;
    for (let i = 0; i < n; i += 1) {
      if (!(i & 15)) { const u = i / n; w = (TAU * of(u)) / this.rate; if (!i) e = env(0); de = (env(Math.min(1, (i + 16) / n)) - e) / 16; }
      p += w; e += de;
      this.d[i0 + i] += Math.sin(p + (fold ? fold * Math.sin(p) : 0)) * e * a * Math.min(1, i / 40, (n - i) / over);
    }
  }
  /** The first instant of two things touching. */
  tap(at: number, f: number, a: number, secs = 0.005) { this.air(at, secs, f, 0.9, fade(4), a); }
  /** A bubble closing up in water: small ones are high, and every one of them slides up as it goes. */
  bubble(at: number, f: number, a: number) { const t = Math.min(0.14, 34 / f); this.tone(at, t, (u) => f * (1 + 0.45 * u * u), (u) => Math.min(1, u * 14) * Math.exp(-4.5 * u), a); }
  /** A string. */
  pluck(at: number, f: number, secs: number, a: number, bright = 0.5) {
    const span = this.rate / f, size = Math.floor(span), part = span - size, s = new Float32Array(size + 1), i0 = Math.floor(at * this.rate), n = Math.min(this.d.length - i0, Math.floor(secs * this.rate)), keep = Math.exp(-6.9 / (secs * f));
    let low = 0;
    for (let i = 0; i <= size; i += 1) { low += (Math.random() * 2 - 1 - low) * (0.25 + bright * 0.75); s[i] = low; }
    let j = 0, was = 0;
    for (let i = 0; i < n; i += 1) { const x = s[j], y = s[(j + 1) % (size + 1)], v = x + (y - x) * (1 - part); this.d[i0 + i] += v * a * Math.min(1, (n - i) / 400); s[j] = (v * (0.5 + bright * 0.42) + was * (0.5 - bright * 0.42)) * keep; was = v; j = (j + 1) % (size + 1); }
  }
}

// ---- what things are made of ----
const ROCK = [[1, 1, 0.5], [1.52, 0.85, 0.95], [2.17, 0.7, 0.8], [2.83, 0.55, 0.62], [3.71, 0.42, 0.42], [4.63, 0.35, 0.3]] as const;
const WOOD = [[1, 0.11, 1], [2.42, 0.06, 0.55], [3.9, 0.035, 0.3], [5.6, 0.02, 0.15]] as const;
const CARD = [[1, 0.07, 1], [1.63, 0.05, 0.7], [2.5, 0.03, 0.4]] as const;
const TIN = [[1, 0.42, 0.7], [1.51, 0.34, 0.6], [2.32, 0.28, 0.8], [3.4, 0.18, 0.5], [4.25, 0.14, 0.45], [6.6, 0.08, 0.3]] as const;
const GLASS = [[1, 0.9, 1], [2.32, 0.6, 0.45], [4.25, 0.35, 0.25], [6.63, 0.18, 0.12]] as const;
const TUBE = [[1, 2, 1], [2.76, 1.2, 0.5], [5.4, 0.5, 0.22]] as const;
const MUSICBOX = [[1, 1.1, 1], [2, 0.6, 0.32], [4.02, 0.3, 0.2], [6.8, 0.1, 0.1]] as const;

/** One stone against another. 0's as big as he is, 1's a pebble. */
const rock = (b: Bench, at: number, n: number, a: number) => {
  const f = 640 * 4.7 ** n, long = 0.085 - 0.045 * n;
  for (const [k, t, v] of ROCK) b.ring(at, f * k * rnd(0.93, 1.07), long * t * rnd(0.8, 1.2), a * v * rnd(0.6, 1.1));
  b.tap(at, Math.min(7000, f * 2.6), a * 1.5, 0.006);
  if (n < 0.75) b.tone(at, 0.09, (u) => (105 + 130 * n) * (1.5 - 0.5 * Math.min(1, u * 5)), fade(5), a * 0.75 * (0.8 - n));
};
const grit = (b: Bench, at: number, secs: number, a: number) => b.air(at, secs, (u) => 3300 - 900 * u, 0.7, swell(0.7), a, 420);
const box = (b: Bench, at: number, f: number, a: number) => { b.hit(at, f, CARD, a, 0.06); b.air(at, 0.03, f * 5, 0.7, fade(5), a * 0.8); };
/** The notes everything musical is in: D major, five to the octave, so nothing ever clashes. */
const FIVE = [587.3, 659.3, 740, 880, 987.8];
const step = (n: number) => { const i = Math.max(0, Math.round(n)); return FIVE[i % 5] * 2 ** Math.floor(i / 5); };
const snap = (b: Bench, at: number, a: number) => { const f = rnd(1300, 5200); b.ring(at, f, rnd(0.008, 0.024), a); b.ring(at, f * rnd(1.4, 2.1), 0.01, a * 0.6); b.tap(at, f, a * 1.3, rnd(0.002, 0.006)); };
const fire = (b: Bench, at: number, secs: number, a: number) => {
  b.air(at, secs, (u) => 330 + 110 * Math.sin(u * secs * 5), 0.5, hold(0.15, 0.25), a * 0.26, 26);
  for (let t = at + 0.03; t < at + secs - 0.05; t += -Math.log(1 - Math.random()) / 15) { const v = Math.random() ** 3.2; snap(b, t, a * (0.12 + 1.1 * v)); if (v > 0.5) for (let i = 0; i < 3; i += 1) snap(b, t + rnd(0.012, 0.07), a * rnd(0.1, 0.35)); }
};
const water = (b: Bench, at: number, secs: number, a: number, thick = 95, lo = 480, hi = 2700) => { for (let t = at; t < at + secs; t += -Math.log(1 - Math.random()) / thick) { const e = Math.min(1, (t - at) / 0.12, (at + secs - t) / 0.2); b.bubble(t, lo * (hi / lo) ** Math.random(), a * (0.15 + 0.85 * Math.random() ** 2) * Math.max(0, e)); } };
const piano = (b: Bench, at: number, f: number, a: number, long = 1.5) => { for (let h = 1; h < 8; h += 1) b.ring(at, f * h * Math.sqrt(1 + 0.0004 * h * h), long / (0.7 + h * 0.35), (a * 0.9 ** h) / h ** 1.1); b.tap(at, 1800, a * 0.35, 0.012); };
const note = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** How loud, in decibels, how long, and how it's made. Quieter ones are the ones you'd hear a lot of. */
type Made = readonly [loud: number, secs: number | Of, make: (b: Bench, n: number) => void];
export const KIT = {
  // ---- rock ----
  /** A stone put down on a stone: the knock, two or three smaller ones as it finds its seat, and a bit of grit. 0 big, 1 a pebble. */
  stone: [-28, 0.4, (b, n) => { rock(b, 0, n, 1); let t = rnd(0.042, 0.06), v = 0.42; for (let i = 0; i < 3; i += 1) { rock(b, t, Math.min(1, n + rnd(0.02, 0.12)), v); t += rnd(0.022, 0.04) / (1 + i * 0.4); v *= 0.45; } grit(b, 0.03, 0.12, 0.14); }],
  /** The first one, set down on the ground. */
  setdown: [-28, 0.45, (b, n) => { b.tone(0, 0.16, (u) => 95 + 60 * Math.exp(-u * 9), fade(5), 1.7); rock(b, 0.002, n, 0.35); b.air(0, 0.2, (u) => 1500 - 700 * u, 0.5, fade(4), 0.55, 300); grit(b, 0.04, 0.2, 0.3); }],
  /** One picked up off the others. */
  grit: [-36, 0.3, (b) => { grit(b, 0, 0.24, 0.8); rock(b, 0.02, 0.8, 0.22); rock(b, 0.13, 0.9, 0.12); }],
  /** A stack making up its mind. */
  teeter: [-32, 1.15, (b) => { for (let t = 0.1; t < 1.05; t += rnd(0.09, 0.2) * (1.3 - t * 0.8)) rock(b, t, rnd(0.45, 0.95), rnd(0.15, 0.4) * (0.4 + t)); grit(b, 0.55, 0.5, 0.18); }],
  /** Down it comes, all at once. */
  topple: [-27, 0.8, (b) => { for (const [t, n, v] of [[0, 0.35, 0.8], [0.06, 0.6, 0.6], [0.13, 0.2, 1], [0.2, 0.7, 0.5], [0.31, 0.45, 0.6], [0.42, 0.8, 0.3]]) rock(b, t + rnd(0, 0.03), n, v); grit(b, 0.02, 0.6, 0.35); }],
  /** One stone landing in the dirt and rolling. */
  tumble: [-29, 0.5, (b, n) => { b.tone(0, 0.1, (u) => 130 + 60 * Math.exp(-u * 8), fade(5), 1); rock(b, 0, n, 0.45); let t = 0.09; for (let i = 0; i < 4; i += 1) { rock(b, t, Math.min(1, n + 0.1), 0.24 / (i + 1)); t += rnd(0.05, 0.1); } grit(b, 0.03, 0.34, 0.32); }],
  /** A spade's worth, or something small getting planted. */
  dig: [-30, 0.42, (b) => { b.air(0, 0.17, (u) => 1900 - 1100 * u, 0.6, swell(0.6), 0.9, 330); b.tone(0.1, 0.14, (u) => 120 - 40 * u, fade(4), 0.8); for (let i = 0; i < 9; i += 1) b.tap(rnd(0.16, 0.38), rnd(1500, 4200), rnd(0.1, 0.4), 0.004); }],
  /** Pawing at the ground before a charge. */
  hoof: [-30, 0.3, (b) => { b.tone(0, 0.1, (u) => 150 - 60 * u, fade(5), 1.2); b.air(0.01, 0.24, (u) => 1700 - 900 * u, 0.6, fade(4), 0.9, 260); }],

  // ---- paper, card and boxes ----
  /** A map shaking out, crease by crease. */
  unfold: [-30, 1.05, (b) => { let t = 0; for (let i = 0; i < 6; i += 1) { b.air(t, 0.15, (u) => 2500 + 1700 * u, 0.55, fade(4), rnd(0.6, 1), 520); b.air(t + 0.01, 0.07, 420, 0.6, fade(4), 0.6); t += rnd(0.12, 0.19); } b.air(0, 1, 5200, 0.6, swell(0.8), 0.16, 260); }],
  fold: [-32, 0.5, (b) => { for (const t of [0, 0.09, 0.17, 0.26]) { b.air(t, 0.11, (u) => 3600 - 1600 * u, 0.6, fade(4), rnd(0.5, 1), 520); b.tap(t + 0.04, 2400, 0.7, 0.006); } }],
  /** Laid flat, with a hand smoothing it. */
  flat: [-31, 0.55, (b) => { b.air(0, 0.09, (u) => 700 - 300 * u, 0.6, fade(4), 1.2); b.air(0, 0.06, 3000, 0.6, fade(4), 0.8, 500); b.air(0.13, 0.38, (u) => 2300 + 1200 * u, 0.7, swell(1), 0.3, 700); }],
  page: [-35, 0.3, (b) => { b.air(0, 0.24, (u) => 1900 + 3300 * u, 0.7, swell(0.9), 0.9, 700); b.air(0.17, 0.05, 900, 0.7, fade(4), 0.5); }],
  /** A score going up on a stick. */
  card: [-30, 0.35, (b) => { b.air(0, 0.1, (u) => 900 + 2600 * u, 1, swell(0.7), 0.8); box(b, 0.1, rnd(330, 370), 1.1); b.tone(0.1, 0.18, (u) => 210 + 16 * Math.sin(u * 40), fade(5), 0.4); }],
  /** Him with a marker and his tongue out. */
  scribble: [-35, 1, (b) => { for (let i = 0, t = 0; i < 9; i += 1) { const s = rnd(0.07, 0.11); b.air(t, s, (u) => (i % 2 ? 3100 + 900 * u : 4000 - 900 * u), 1.6, swell(0.6), rnd(0.6, 1), 900); b.tone(t, s, 1750 + i * 25, swell(1), 0.05); t += s + rnd(0, 0.025); } }],
  /** A box shoved along the ground. */
  shove: [-31, 0.45, (b) => { b.air(0, 0.42, (u) => 620 + 300 * u, 0.5, swell(0.6), 1, 170); b.air(0, 0.42, 2700, 0.6, swell(0.8), 0.25, 420); box(b, 0.01, 190, 0.5); }],
  /** Something in there wants out. */
  rattle: [-30, 0.92, (b) => { for (let i = 0, t = 0.04; t < 0.86; i += 1) { box(b, t, rnd(170, 260), 0.35 + t * 0.8); b.hit(t + 0.012, rnd(1900, 2600), WOOD, 0.12 + t * 0.25); t += 0.15 - t * 0.09; } }],
  /** The lid coming off. */
  lid: [-27, 0.5, (b) => { b.tone(0, 0.07, (u) => 190 + 260 * u, fade(3), 1.3); box(b, 0.005, 260, 0.9); b.air(0.02, 0.4, (u) => 3000 + 3200 * u, 0.7, fade(4), 0.5, 600); }],
  /** A party popper, and the paper coming down after. */
  popper: [-26, 1, (b) => { b.tap(0, 2600, 3, 0.012); b.tone(0, 0.07, (u) => 420 - 290 * u, fade(4), 1.6); b.air(0, 0.2, (u) => 2600 - 1700 * u, 0.5, fade(5), 1.1); for (let i = 0; i < 26; i += 1) b.air(rnd(0.1, 0.92), rnd(0.02, 0.05), rnd(3200, 6500), 1.2, swell(1), rnd(0.06, 0.2)); }],

  // ---- cloth, hats and what blows past ----
  /** Something soft landing. */
  flump: [-33, 0.3, (b) => { b.air(0, 0.14, (u) => 420 - 200 * u, 0.5, fade(4), 1.6); b.air(0.01, 0.2, 1700, 0.6, fade(4), 0.35, 300); }],
  /** A finger along the brim, and a glint off it. */
  brim: [-33, 0.9, (b) => { b.air(0, 0.17, (u) => 1900 + 1500 * u, 0.8, swell(1), 0.8, 700); b.hit(0.16, 2349, MUSICBOX, 0.34); }],
  /** A hat going round on the end of an antenna, slower and slower. */
  twirl: [-34, 1.7, (b) => { let t = 0; for (let i = 0; t < 1.6; i += 1) { b.air(t, 0.13, (u) => 380 + 420 * Math.sin(Math.PI * u), 1.1, swell(1), 1 - t * 0.35); t += 0.072 + t * 0.045; } b.tone(0, 1.6, (u) => 700 - 190 * u, hold(0.1, 0.4), 0.045); }],
  /** It's four and a half bounces from one side to the other, so that's what this is. */
  tumbleweed: [-31, 2.5, (b) => { b.air(0, 2.4, (u) => 560 + 170 * Math.sin(u * 7), 5, swell(0.8), 0.32); for (let i = 0; i < 5; i += 1) { const t = (i / 4.5) * 2.5, v = i ? 1 : 0.4; b.air(t, 0.2, 2900, 0.7, fade(4), v, 330); for (let k = 0; k < 8; k += 1) b.tap(t + rnd(0, 0.16), rnd(2200, 5200), v * rnd(0.2, 0.7), 0.004); } b.air(0, 2.4, 3800, 0.8, swell(0.6), 0.1, 90); }],
  rustle: [-37, 0.3, (b) => { b.air(0, 0.27, (u) => 3200 + 1600 * Math.sin(u * 9), 0.8, swell(0.8), 1, 260); b.air(0.02, 0.2, 1300, 0.7, swell(1), 0.35, 150); }],
  /** A zip, all the way. */
  zip: [-32, 0.5, (b) => { b.air(0, 0.42, (u) => 1500 + 2900 * u, 1.6, hold(0.08, 0.06), 1, 190); b.tone(0, 0.42, (u) => 150 + 260 * u, hold(0.1, 0.1), 0.2, 0.9); b.tap(0.42, 2900, 0.9, 0.008); }],

  // ---- wood, tin and hinges ----
  /** Wood on wood. 0 a log, 1 a peg. */
  knock: [-29, 0.25, (b, n) => { b.hit(0, 210 * 5 ** n, WOOD, 1); b.tap(0, 1200 + 2200 * n, 0.7); }],
  /** A few logs set on a fire. */
  logs: [-29, 0.75, (b) => { for (const [t, n, v] of [[0, 0.1, 1], [0.21, 0.2, 0.8], [0.43, 0.05, 0.9], [0.5, 0.3, 0.3]]) { b.hit(t, 210 * 5 ** n, WOOD, v, 0.08); b.tap(t, 1500, v * 0.6); } grit(b, 0.05, 0.5, 0.12); }],
  /** An enamel mug put down on a stump. */
  mug: [-29, 0.7, (b) => { b.hit(0, 250, WOOD, 1.1); b.hit(0, 810, TIN, 0.4); b.tap(0, 2600, 0.8); b.hit(0.075, 830, TIN, 0.14); b.hit(0.075, 270, WOOD, 0.3); }],
  /** A tin watering can, and its handle. */
  can: [-31, 0.65, (b) => { b.hit(0, 540, TIN, 0.7); b.tap(0, 2200, 0.8); b.hit(0.08, 1950, TIN, 0.16); b.hit(0.14, 2080, TIN, 0.09); }],
  /** Him getting bumped. He's hollow. */
  bonk: [-28, 0.5, (b, n) => { b.hit(0, 330 * 2.2 ** n, TIN, 0.6); b.tone(0, 0.12, (u) => 230 - 90 * u, fade(4), 1); b.tap(0, 1800, 0.8); }],
  /** Two of them, in mid-air. */
  bump: [-26, 0.9, (b) => { b.hit(0, 520, TIN, 0.5); b.hit(0.004, 640, TIN, 0.5); b.tone(0, 0.09, (u) => 260 - 120 * u, fade(4), 1); b.tap(0, 2600, 1.3, 0.01); [5, 7, 9].forEach((k, i) => b.hit(0.07 + i * 0.05, step(k), MUSICBOX, 0.28)); }],
  /** Something clipping on. */
  latch: [-33, 0.2, (b) => { b.hit(0, 1900, WOOD, 0.6); b.tap(0, 4200, 0.9, 0.003); b.hit(0.055, 1400, WOOD, 1); b.tap(0.055, 3000, 1.1, 0.004); }],
  /** An old hinge. 0 opening, 1 shutting, and the thump at the end of it. */
  creak: [-32, 0.75, (b, n) => { let t = 0; while (t < 0.5) { const u = t / 0.5; for (const f of [610, 1170, 1890]) b.ring(t, f * (1 + 0.25 * (n ? 1 - u : u)), 0.022, rnd(0.3, 0.6) * Math.sin(Math.PI * Math.min(1, u + 0.12))); t += 1 / (38 + 55 * (n ? 1 - u : u) + rnd(-6, 6)); } if (n) { b.hit(0.52, 150, WOOD, 2.4); b.tap(0.52, 900, 1, 0.012); } }],
  /** The front door. */
  door: [-31, 0.65, (b) => { b.hit(0, 1500, WOOD, 0.9); b.tap(0, 3600, 0.8); let t = 0.12; while (t < 0.5) { const u = (t - 0.12) / 0.38; for (const f of [480, 910]) b.ring(t, f * (1 + 0.2 * u), 0.03, rnd(0.2, 0.4) * Math.sin(Math.PI * u)); t += 1 / (44 + 30 * u + rnd(-6, 6)); } b.air(0.1, 0.45, 420, 0.6, swell(1), 0.4); }],
  /** A spanner taking up the slack. */
  spanner: [-31, 0.6, (b) => { for (let i = 0, t = 0; i < 7; i += 1) { b.hit(t, 2100 + i * 45, WOOD, 0.7); b.tap(t, 4600, 0.7, 0.003); t += 0.055; } b.hit(0.46, 1250, TIN, 0.5); b.tap(0.46, 2400, 1, 0.006); }],
  /** Something spun, running down click by click. */
  spinner: [-34, 3, (b) => { let t = 0; while (t < 2.9) { b.hit(t, rnd(1250, 1400), WOOD, 0.8 - t * 0.14); b.tap(t, 3000, 0.4, 0.003); t += 0.034 + 0.02 * t ** 2.2; } }],
  /** One peg going past the pointer. */
  peg: [-33, 0.09, (b, n) => { b.hit(0, 1150 * 1.5 ** n, [[1, 0.035, 1], [2.42, 0.02, 0.5], [4.1, 0.01, 0.3]], 1); b.tap(0, 3600, 0.8, 0.003); }],
  /** A big coat button getting out, and taking its time to lie down. */
  button: [-30, 1.25, (b) => { let t = 0, gap = 0.17, v = 1; while (t < 1.15) { b.hit(t, rnd(1650, 1800), [[1, 0.05, 1], [1.71, 0.035, 0.7], [2.9, 0.02, 0.4]], v); b.tap(t, 3400, v * 0.5, 0.003); t += gap; gap = Math.max(0.016, gap * 0.82); v *= 0.93; } }],

  // ---- water ----
  /** Out of a watering can and onto the ground. n is seconds. */
  water: [-31, (n) => n + 0.6, (b, n) => { water(b, 0.22, n + 0.2, 0.7); b.air(0.12, n + 0.35, 5200, 0.6, hold(0.12, 0.15), 0.16); b.air(0.22, n + 0.25, 950, 0.5, hold(0.12, 0.2), 0.2, 70); }],
  /** 0 is all of him, 1 is a pebble. */
  splash: [-28, 0.8, (b, n) => { b.air(0, 0.09, (u) => 950 + 900 * n - 420 * u, 0.6, fade(3), 1.4 - n); b.air(0.02, 0.4, (u) => 4200 - 2300 * u, 0.5, fade(5), 0.5); b.tone(0.01, 0.1, (u) => 190 + 210 * u, fade(3), 0.9 * (1 - n)); for (let i = 0; i < 20 - 10 * n; i += 1) { const t = 0.04 + Math.random() ** 1.6 * 0.6; b.bubble(t, rnd(420, 1500) * (1 + n), rnd(0.2, 0.8) * (1 - t)); } }],
  drip: [-33, 0.3, (b) => { const f = rnd(900, 1500); b.tap(0, 3200, 0.25, 0.003); b.bubble(0.012, f, 1); if (Math.random() < 0.5) b.bubble(0.09, f * 1.4, 0.4); }],
  /** Under water. n is seconds. */
  bubbles: [-33, (n) => n + 0.15, (b, n) => { water(b, 0, n, 0.9, 20, 300, 1300); b.air(0, n, 260, 0.6, swell(0.7), 0.5); }],
  /** A soap bubble going. */
  burst: [-29, 0.2, (b) => { b.tap(0, 5200, 1.4, 0.004); b.tone(0, 0.035, (u) => 700 + 1500 * u, fade(3), 1); for (let i = 0; i < 5; i += 1) b.tap(rnd(0.02, 0.14), rnd(3500, 7000), rnd(0.1, 0.3), 0.003); }],
  /** Waves on a beach. */
  waves: [-32, 2.6, (b) => { b.air(0, 2.5, (u) => 500 + 1500 * Math.sin(Math.PI * Math.min(1, u * 1.2)), 0.45, (u) => Math.min(1, u * 2.6) ** 2 * (1 - u) ** 0.9, 1); b.air(0.8, 1.7, 5200, 0.5, fade(3), 0.3, 160); water(b, 1, 1.4, 0.16, 40, 700, 2600); }],
  /** A lot of water a long way down. */
  falls: [-33, 2.2, (b) => { b.air(0, 2.1, 620, 0.35, swell(0.6), 1); b.air(0, 2.1, 2700, 0.4, swell(0.6), 0.4, 120); water(b, 0, 2, 0.14, 70); }],

  // ---- air ----
  /** Something going past. 0 big and slow, 1 small and quick. */
  whoosh: [-32, (n) => 0.62 - 0.3 * n, (b, n) => { const s = 0.58 - 0.3 * n, k = 1.9 ** n; b.air(0, s, (u) => (330 + 1250 * Math.sin(Math.PI * u ** 0.8) ** 1.5) * k, 1.1, (u) => Math.sin(Math.PI * u ** 0.75) ** 1.6, 1); b.air(0, s, (u) => (900 + 2600 * Math.sin(Math.PI * u ** 0.8)) * k, 0.6, swell(2.4), 0.3); }],
  /** In, before he blows. */
  breath: [-35, 0.62, (b) => { b.air(0, 0.58, (u) => 750 + 1300 * u, 1.3, (u) => u ** 0.7 * Math.min(1, (1 - u) * 8), 1); }],
  /** And out. n is seconds. */
  blow: [-32, (n) => n + 0.1, (b, n) => { b.air(0, n, (u) => 1500 - 850 * u, 0.7, (u) => Math.min(1, u * 9) * (1 - u) ** 0.8, 1); b.air(0, n, 340, 0.6, (u) => Math.min(1, u * 9) * (1 - u), 0.5); }],
  /** Shaking his head till it rattles. */
  shake: [-32, 0.8, (b) => { for (let i = 0; i < 7; i += 1) { const t = i * 0.112, v = 1 - i * 0.11; b.air(t, 0.1, (u) => 480 + 650 * Math.sin(Math.PI * u), 1, swell(1), v); b.hit(t + 0.05, rnd(2200, 2600), WOOD, v * 0.16); } }],
  /** n is seconds. */
  wings: [-32, (n) => n + 0.1, (b, n) => { for (let t = 0; t < n; t += 0.088) { const v = Math.min(1, 0.5 + t * 2, (n - t) * 3 + 0.2); b.air(t, 0.075, (u) => 700 - 380 * u, 0.7, fade(2.5), v); b.air(t + 0.01, 0.04, 2300, 0.8, swell(1), v * 0.25); } }],
  wind: [-33, 2.1, (b) => { const p = rnd(0, 6); b.air(0, 2, (u) => 430 + 190 * Math.sin(u * 5 + p), 3.2, swell(1.2), 1); b.air(0, 2, (u) => 900 + 420 * Math.sin(u * 7 + p), 6, swell(1.6), 0.4); b.air(0, 2, 240, 0.5, swell(1), 0.6); }],

  // ---- fire ----
  /** A campfire. n is seconds. */
  crackle: [-29, (n) => n + 0.1, (b, n) => fire(b, 0, n, 1)],
  /** Catching, all at once. */
  ignite: [-28, 1, (b) => { b.air(0, 0.5, (u) => 180 + 720 * Math.sin(Math.PI * u ** 0.6), 0.6, (u) => Math.min(1, u * 7) * (1 - u) ** 1.4, 1.5); b.tone(0, 0.22, (u) => 95 - 40 * u, swell(0.6), 0.8); fire(b, 0.15, 0.8, 0.5); }],
  /** n is seconds. */
  rocket: [-28, (n) => n + 0.1, (b, n) => { b.air(0, n, (u) => 240 + 260 * Math.sin(Math.PI * Math.min(1, u * 1.1)), 0.45, (u) => Math.min(1, u * 12) * (0.6 + 0.4 * Math.sin(Math.PI * u)) * Math.min(1, (1 - u) * 6), 1.2, 60); b.air(0, n, 1700, 0.5, hold(0.05, 0.3), 0.3, 110); b.tone(0, n, (u) => 52 + 26 * Math.sin(Math.PI * u), hold(0.05, 0.2), 0.4, 0.6); }],
  /** A long way off, and not happy. */
  rumble: [-31, 2, (b) => { b.air(0, 1.9, (u) => 130 + 70 * Math.sin(u * 9), 0.6, swell(0.7), 1.4, 18); b.air(0, 1.9, 480, 0.5, swell(1), 0.5, 22); fire(b, 0.4, 1.4, 0.35); }],
  /** Going up, then the bang, then what comes down. */
  firework: [-28, 2.3, (b) => { b.tone(0, 0.75, (u) => 900 + 1500 * u ** 0.7 + 45 * Math.sin(u * 60), swell(1), 0.12); b.air(0, 0.75, (u) => 1200 + 2400 * u, 1.4, swell(1), 0.2); b.tone(0.8, 0.4, (u) => 95 - 50 * u, fade(4), 1.8); b.air(0.8, 0.6, (u) => 900 - 600 * u, 0.5, fade(6), 1.3); for (let i = 0; i < 70; i += 1) { const t = 0.95 + Math.random() ** 1.3 * 1.25; snap(b, t, rnd(0.05, 0.4) * (2.4 - t)); } }],

  // ---- springs, seats and feet ----
  /** 0 big, 1 small. */
  boing: [-28, 0.6, (b, n) => { const f = 190 * 2 ** n; b.tone(0, 0.55, (u) => f * (1 + 0.35 * u + 0.38 * Math.sin(u * 0.55 * TAU * 15) * Math.exp(-3.2 * u)), (u) => Math.min(1, u * 60) * Math.exp(-4.2 * u), 1, 0.85); b.ring(0, f * 7.3, 0.2, 0.12); b.ring(0, f * 11.1, 0.14, 0.09); b.tap(0, 2600, 0.5); }],
  /** A trampoline: the bed, then every spring round the edge. n is how high he's going. */
  trampoline: [-30, 0.65, (b, n) => { b.tone(0, 0.3, (u) => 78 + (70 + 40 * n) * u, (u) => Math.min(1, u * 20) * Math.exp(-3.5 * u), 1.6, 0.4); b.air(0, 0.1, 520, 0.6, fade(4), 0.9); for (let i = 0; i < 12; i += 1) b.ring(rnd(0, 0.05), rnd(420, 1500), rnd(0.12, 0.36), rnd(0.04, 0.12)); b.tone(0.03, 0.45, (u) => 260 + 130 * u + 26 * Math.sin(u * 50), fade(5), 0.3, 0.7); }],
  /** A camp chair opening. */
  chair: [-30, 0.4, (b) => { b.hit(0, 1350, TIN, 0.22); b.tap(0, 3000, 0.7); b.air(0.04, 0.13, (u) => 700 + 700 * u, 0.6, swell(0.7), 0.9, 240); b.tone(0.15, 0.08, (u) => 210 - 90 * u, fade(4), 1); b.hit(0.16, 980, TIN, 0.28); b.tap(0.16, 2100, 0.8, 0.007); }],
  /** Getting down into one. */
  sit: [-31, 0.45, (b) => { b.tone(0, 0.13, (u) => 135 - 50 * u, fade(4), 1.3); b.air(0, 0.18, 620, 0.6, fade(4), 0.9, 180); let t = 0.07; while (t < 0.36) { b.ring(t, rnd(780, 900), 0.018, 0.22); b.ring(t, 1650, 0.012, 0.1); t += 1 / rnd(48, 80); } }],
  /** Up he goes. */
  hop: [-33, 0.22, (b) => { b.tone(0, 0.16, (u) => 260 + 330 * u ** 0.7, (u) => Math.min(1, u * 16) * (1 - u) ** 1.2, 0.8, 0.35); b.tap(0, 1700, 0.5, 0.006); b.air(0.01, 0.12, 900, 0.8, swell(1), 0.3); }],
  /** One wheel, back on the ground. 0 heavy, 1 light. */
  land: [-31, 0.3, (b, n) => { b.tone(0, 0.12, (u) => (120 + 90 * n) * (1.5 - 0.6 * Math.min(1, u * 3)), fade(4.5), 1.3); b.air(0, 0.1, 850 + 700 * n, 0.6, fade(4), 0.9, 240); b.tone(0.05, 0.12, (u) => 420 - 110 * u, fade(4), 0.18, 0.5); }],
  /** Little feet, all of them. */
  scurry: [-33, 0.4, (b) => { for (let i = 0, t = 0; t < 0.34; i += 1) { b.tap(t, rnd(2300, 3800), rnd(0.5, 1), 0.006); b.ring(t, rnd(900, 1300), 0.012, 0.35); t += rnd(0.02, 0.034); } b.air(0, 0.36, 2400, 0.8, swell(0.8), 0.25, 300); }],
  /** A rubber ball. 0 dropped from high up, 1 nearly done bouncing. */
  ball: [-29, 0.25, (b, n) => { const v = 1 - 0.75 * n; b.tone(0, 0.11, (u) => 210 + 150 * Math.exp(-u * 7), fade(4), v, 0.3); b.ring(0, 690, 0.06, v * 0.3); b.ring(0, 1130, 0.045, v * 0.2); b.air(0, 0.03, 1500, 0.7, fade(4), v * 0.7); }],
  kick: [-27, 0.3, (b) => { b.tone(0, 0.13, (u) => 110 + 170 * Math.exp(-u * 8), fade(4), 1.7, 0.3); b.air(0, 0.05, 1300, 0.6, fade(4), 1.3); b.ring(0, 690, 0.07, 0.3); }],
  catch: [-31, 0.18, (b) => { b.tone(0, 0.08, (u) => 300 - 100 * u, fade(4), 1); b.air(0, 0.05, 1100, 0.6, fade(4), 1); }],
  /** Nothing in particular, landing. */
  thud: [-30, 0.25, (b) => { b.tone(0, 0.14, (u) => 85 + 95 * Math.exp(-u * 9), fade(4.5), 1.6); b.air(0, 0.07, 650, 0.6, fade(4), 1); b.tap(0, 1500, 0.4); }],

  // ---- camp food, and a night out ----
  crunch: [-30, 0.4, (b) => { for (const t of [0, 0.15]) { b.air(t, 0.11, 2300, 0.6, fade(3.5), 1, 480); for (let i = 0; i < 9; i += 1) b.tap(t + rnd(0, 0.09), rnd(1500, 4800), rnd(0.3, 0.9), 0.004); b.tone(t, 0.05, 190, fade(4), 0.4); } }],
  popcorn: [-29, 0.8, (b) => { box(b, 0, 230, 0.6); for (let i = 0; i < 17; i += 1) { const t = Math.random() ** 1.3 * 0.7; b.tone(t, 0.022, (u) => rnd(380, 420) + 500 * u, fade(3), rnd(0.3, 0.8)); b.tap(t, rnd(1700, 3600), rnd(0.4, 1), 0.007); } }],
  /** The crack, the glass inside it, and the light coming up. */
  glowstick: [-29, 0.8, (b) => { b.tap(0, 2900, 2, 0.006); b.hit(0, 1500, WOOD, 0.8); for (let i = 0; i < 8; i += 1) b.ring(rnd(0.02, 0.14), rnd(3800, 7200), 0.03, rnd(0.08, 0.25)); b.tone(0.08, 0.65, (u) => 390 + 390 * u, swell(1), 0.2, 0.2); b.tone(0.08, 0.65, (u) => 588 + 588 * u, swell(1), 0.1); }],
  /** A good crowd, clapping. n is seconds. */
  claps: [-31, (n) => n + 0.1, (b, n) => { for (let t = 0; t < n; t += -Math.log(1 - Math.random()) / 85) { const v = Math.min(1, t / 0.5, (n - t) / 0.9); b.air(t, 0.014, rnd(850, 2100), 1.4, fade(4), rnd(0.2, 1) * v); } }],
  shutter: [-31, 0.22, (b) => { b.tap(0, 3600, 1.2, 0.006); b.hit(0, 1700, WOOD, 0.6); b.air(0.03, 0.05, 2600, 1, swell(1), 0.3); b.tap(0.09, 2700, 1.1, 0.008); b.hit(0.09, 1300, WOOD, 0.6); }],
  /** Two snips. */
  snip: [-31, 0.32, (b) => { for (const t of [0, 0.15]) { b.air(t, 0.05, (u) => 3600 + 2600 * u, 2, swell(1), 0.7); b.hit(t + 0.045, 3300, TIN, 0.24); b.tap(t + 0.045, 5200, 1.1, 0.004); } }],
  /** The seal, the hum and a couple of bottles. */
  fridge: [-31, 0.9, (b) => { b.air(0, 0.07, (u) => 400 + 700 * u, 0.7, swell(0.6), 1); b.tone(0, 0.08, (u) => 90 + 60 * u, fade(3), 1); b.tone(0.08, 0.75, 120, swell(0.6), 0.22, 0.7); b.hit(0.14, 2300, GLASS, 0.25); b.hit(0.21, 2750, GLASS, 0.18); }],
  /** A knuckle on a window: the pane more than the knuckle. 0 a big window, 1 a small one. */
  pane: [-28, 0.4, (b, n) => { const f = 300 * 2 ** n; for (const [k, t, v] of [[1, 0.11, 1], [1.83, 0.09, 0.55], [2.71, 0.07, 0.5], [4.2, 0.05, 0.28], [6.9, 0.03, 0.14]]) b.ring(0, f * k * rnd(0.98, 1.02), t * rnd(0.9, 1.1), v); b.tone(0, 0.05, (u) => 190 - 70 * u, fade(4), 0.7); b.tap(0, 2600, 0.5, 0.004); }],
  /** All of him against the inside of the glass: a clonk with some tin in it. 0 hard, 1 hardly. */
  smack: [-26, 0.5, (b, n) => { b.tone(0, 0.1, (u) => 150 + 60 * n - 60 * u, fade(4.5), 1.2 * (1 - n * 0.6)); b.hit(0, 380 * 1.7 ** n, TIN, 0.45); for (const [k, t, v] of [[340, 0.12, 0.6], [622, 0.1, 0.35], [921, 0.07, 0.3]]) b.ring(0, k * 1.4 ** n * rnd(0.97, 1.03), t, v); b.tap(0, 2100, 0.6); }],
  /** A rubber wheel going round on glass and getting nowhere. */
  skid: [-33, 0.62, (b) => { for (let t = 0; t < 0.5; t += rnd(0.045, 0.08)) { const f = rnd(980, 1500) * (1 + t * 0.5), s = rnd(0.03, 0.055); b.tone(t, s, (u) => f * (1 + 0.12 * Math.sin(u * 9)), swell(0.7), rnd(0.4, 0.8), 0.5); } b.air(0, 0.58, (u) => 1500 + 700 * u, 1.3, hold(0.08, 0.35), 0.9, 90); }],
  /** His antenna taking his weight all at once, and thinking about it. */
  spring: [-29, 0.95, (b) => { const f = rnd(150, 172); b.tone(0, 0.9, (u) => f * (1 + 0.55 * Math.exp(-u * 5) * Math.sin(TAU * (13 * u + 5 * u * u))), fade(3.6), 1, 0.9); b.tone(0, 0.6, (u) => f * 3.02 * (1 + 0.5 * Math.exp(-u * 5) * Math.sin(TAU * (9 * u + 2.2 * u * u))), fade(5), 0.35, 0.4); b.tap(0, 1900, 0.7); }],
  /** A dry cloth on a clean window. */
  rub: [-34, 0.34, (b) => { const f = rnd(1050, 1500), up = rnd(-0.18, 0.28); b.tone(0.02, 0.26, (u) => f * (1 + up * u + 0.02 * Math.sin(u * 70)), (u) => swell(0.6)(u) * (0.6 + 0.4 * Math.sin(u * 46)), 0.75, 0.55); b.air(0, 0.32, 2300, 0.9, swell(0.7), 0.7, 60); }],
  /** Breathing on it first. */
  huff: [-35, 0.62, (b) => { b.air(0, 0.6, (u) => 950 - 380 * u, 0.8, (u) => Math.min(1, u * 5) * (1 - u) ** 0.8, 1); b.air(0, 0.5, 260, 1.2, swell(0.8), 0.5); }],
  /** A line of light pulled tight round something. */
  cinch: [-32, 0.45, (b) => { b.air(0, 0.22, (u) => 1500 + 4200 * u ** 1.6, 1.8, swell(0.8), 0.9, 240); for (const [k, v] of [[1, 0.5], [2, 0.28], [3.01, 0.14]] as const) b.tone(0.03, 0.34, (u) => 587 * k * (1 + 0.5 * Math.min(1, u * 3)), (u) => Math.min(1, u * 14) * (1 - u) ** 2.4, v, 0.1); b.tap(0.17, 5200, 0.5, 0.004); }],
  /** A firefly dropping into a jar: its wings, its feet on the glass, and its light coming on. `n` is which one of them it is. */
  plink: [-30, 0.95, (b, n) => { b.air(0, 0.07, 2100, 2.4, swell(1), 0.5, 130); b.hit(0.055, 3100 + 260 * n, GLASS, 0.16, 0.001); b.tap(0.055, 5600, 0.35, 0.003); b.hit(0.06, step(n + 3), GLASS, 0.5, 0.001); b.hit(0.06, step(n + 3) / 2, MUSICBOX, 0.38, 0.001); }],
  /** A moth sitting down on something, all fluff and no apology. The rope takes it. */
  moth: [-31, 0.75, (b) => { for (const [t, v] of [[0, 0.8], [0.09, 0.9], [0.18, 1]] as const) b.air(t, 0.1, (u) => 520 - 260 * u, 0.6, fade(2.6), v); b.air(0.27, 0.16, 300, 0.5, fade(4), 1.5); b.tone(0.27, 0.14, (u) => 130 - 50 * u, fade(4), 0.9); for (let t = 0.34; t < 0.62; t += 1 / 46) b.ring(t, 340 + 120 * (t - 0.34), 0.03, 0.22 * Math.sin((Math.PI * (t - 0.34)) / 0.3)); }],
  /** The ropes, when it's leaning further than anybody'd like. */
  ropes: [-33, 0.8, (b) => { for (const [s, f, v] of [[0, 300, 1], [0.34, 240, 0.8]] as const) for (let t = s; t < s + 0.3; t += 1 / (34 + 40 * (t - s))) { const e = Math.sin((Math.PI * (t - s)) / 0.3); b.ring(t, f * (1 + 0.4 * (t - s)), 0.035, 0.5 * v * e); b.ring(t, f * 2.7, 0.02, 0.2 * v * e); } b.hit(0.02, 420, WOOD, 0.35); }],
  /** Every one of them at once, off to catch him. */
  swarm: [-29, 1.9, (b) => { for (let i = 0; i < 9; i += 1) { const s = rnd(0, 0.5), f = rnd(150, 240), g = rnd(0.7, 1.1); b.tone(s, 1.1, (u) => f * (1 + 0.5 * Math.sin(Math.PI * u) + 0.03 * Math.sin(u * 60 + i)), swell(0.9), 0.10 * g, 0.9); } b.air(0, 1.2, (u) => 1700 + 1500 * Math.sin(Math.PI * u), 1.6, swell(0.9), 0.3, 170); [3, 5, 7, 8, 10, 12].forEach((k, i) => b.hit(0.5 + i * 0.075, step(k), MUSICBOX, 0.34)); b.air(0.95, 0.25, 420, 0.5, fade(4), 0.8); }],
  /** Two pieces of glass, or a jar that's full. */
  glass: [-30, 1, (b) => { b.hit(0, 1760, GLASS, 0.8); b.tap(0, 5000, 0.4, 0.003); }],
  /** Paid for. */
  bought: [-28, 1.2, (b) => { for (const t of [0, 0.07, 0.12]) { b.hit(t, rnd(4100, 4900), [[1, 0.22, 1], [1.37, 0.16, 0.7], [1.81, 0.1, 0.5]], 0.34); b.tap(t, 6000, 0.35, 0.003); } [5, 7, 10].forEach((k, i) => b.hit(0.16 + i * 0.075, step(k), MUSICBOX, 0.5)); }],

  // ---- growing things, and the weather ----
  /** Something green coming up. */
  sprout: [-31, 0.5, (b) => { for (let i = 0; i < 6; i += 1) b.tap(rnd(0, 0.12), rnd(1500, 3600), rnd(0.2, 0.5), 0.004); b.tone(0.05, 0.3, (u) => 330 + 560 * u ** 1.4, swell(0.7), 0.8, 0.25); b.hit(0.32, step(7), MUSICBOX, 0.22); }],
  /** A flower opening, a petal at a time. n is seconds. */
  grow: [-31, (n) => n + 0.7, (b, n) => { b.tone(0, n, (u) => 230 + 230 * u, swell(0.8), 0.22, 0.3); const c = Math.round(n * 6); for (let i = 0; i < c; i += 1) { const t = (i / c) * n; b.hit(t, step(i % 9 + 2), MUSICBOX, 0.34 + 0.2 * (i / c)); b.air(t, 0.08, 3000, 0.9, swell(1), 0.08, 260); } }],
  birds: [-34, 1.3, (b) => { const f = rnd(2900, 3700), k = Math.floor(rnd(0, 3)); if (k === 0) { b.tone(0, 0.34, (u) => f * (1.12 - 0.02 * u), swell(0.5), 1); b.tone(0.46, 0.42, (u) => f * (1 - 0.02 * u), swell(0.5), 0.9); } else if (k === 1) for (let i = 0, t = 0; i < 7; i += 1) { b.tone(t, 0.07, (u) => f * (1.35 - 0.5 * u), swell(0.7), 1 - i * 0.09); t += 0.11; } else for (let i = 0, t = 0; i < 5; i += 1) { const a = f * rnd(0.8, 1.2), c = f * rnd(0.8, 1.35), s = rnd(0.07, 0.16); b.tone(t, s, (u) => a + (c - a) * u + 130 * Math.sin(u * 28), swell(0.6), rnd(0.5, 1)); t += s + rnd(0.02, 0.08); } }],
  crickets: [-41, 0.75, (b) => { const f = rnd(4100, 4700); for (let k = 0; k < 3; k += 1) for (let i = 0; i < 4; i += 1) b.tone(k * 0.23 + i * 0.026, 0.021, f, swell(0.8), 1); }],
  frog: [-37, 0.5, (b) => { const f = rnd(270, 420); for (const t of any([[0], [0, 0.2]])) for (let i = 0; i < 9; i += 1) { b.ring(t + i * 0.016, f * (1 + i * 0.02), 0.03, 0.6 * Math.sin((Math.PI * (i + 1)) / 10)); b.ring(t + i * 0.016, f * 2.9, 0.018, 0.4 * Math.sin((Math.PI * (i + 1)) / 10)); } }],

  // ---- lights, stars and gadgets ----
  /** Something rather good happening. */
  shimmer: [-30, 1.8, (b) => { for (let i = 0; i < 16; i += 1) b.hit(Math.random() ** 1.2 * 0.8, step(Math.floor(rnd(6, 16))), MUSICBOX, rnd(0.12, 0.4)); b.air(0, 1.2, (u) => 5200 + 2400 * u, 1.4, swell(1), 0.07, 90); }],
  /** One star. n is which note, going up. */
  twinkle: [-32, 1.2, (b, n) => { b.hit(0, step(n + 5), MUSICBOX, 0.9); b.hit(0.05, step(n + 10), MUSICBOX, 0.2); }],
  /** A shooting star. */
  comet: [-32, 1.2, (b) => { b.air(0, 0.95, (u) => 6200 - 3800 * u, 2, swell(1), 0.16); for (let i = 0; i < 14; i += 1) b.hit(i * 0.055, step(16 - i), MUSICBOX, 0.3 * (1 - i / 18)); }],
  /** Lit up. A sign, a screen, a picture hanging in the air. */
  lightup: [-31, 0.8, (b) => { for (const t of [0, 0.07, 0.11]) b.tone(t, 0.03, 118, hold(), 0.6, 1); b.tone(0.17, 0.55, (u) => 220 + 220 * u ** 0.5, (u) => Math.min(1, u * 8) * (1 - u), 0.5, 0.35); b.hit(0.2, step(7), MUSICBOX, 0.4); b.hit(0.27, step(9), MUSICBOX, 0.35); }],
  /** Static, off a raven. */
  zap: [-30, 0.4, (b) => { for (let i = 0; i < 16; i += 1) snap(b, Math.random() ** 1.5 * 0.3, rnd(0.3, 1)); b.tone(0, 0.2, (u) => 130 + 70 * Math.sin(u * 60), fade(3), 0.5, 1); }],
  /** n is seconds. */
  ufo: [-32, (n) => n + 0.1, (b, n) => { b.tone(0, n, (u) => 330 + 260 * Math.sin(Math.PI * u) + 22 * Math.sin(u * n * TAU * 5.5), swell(0.6), 0.8, 0.15); b.tone(0, n, (u) => 82 + 40 * Math.sin(Math.PI * u), swell(0.6), 0.6, 0.6); }],
  /** Somebody out there, answering. */
  signal: [-31, 1.1, (b) => { [0, 0.16, 0.32, 0.62, 0.78].forEach((t, i) => b.tone(t, 0.1, i < 3 ? 1175 : 1568, hold(0.1, 0.4), 0.8 - (i > 2 ? 0.35 : 0))); b.air(0, 1, 2600, 1.2, swell(1), 0.08, 60); }],
  /** An old sign on a windy street. */
  ghosttown: [-32, 2.1, (b) => { b.air(0, 2, (u) => 430 + 160 * Math.sin(u * 6), 4, swell(1), 0.9); for (const s of [0.3, 1.15]) { let t = s; while (t < s + 0.45) { for (const f of [540, 1010]) b.ring(t, f * (1 + 0.3 * Math.sin((Math.PI * (t - s)) / 0.45)), 0.026, rnd(0.2, 0.4)); t += 1 / rnd(42, 66); } } }],
  /** Over the joints, and away. */
  train: [-31, 2.1, (b) => { for (const t of [0, 0.13, 0.62, 0.75, 1.24, 1.37]) { b.hit(t, 380, TIN, 0.4); b.tone(t, 0.08, 95, fade(4), 1); b.tap(t, 1500, 0.6, 0.01); } b.air(0, 2, 300, 0.5, swell(0.6), 0.5, 40); for (const f of [466, 587, 698]) b.tone(0.7, 1.1, (u) => f * (1 - 0.03 * u), hold(0.12, 0.3), 0.14, 0.3); }],

  // ---- music ----
  /** One clear note, when something's right. n is which. */
  ding: [-30, 1.2, (b, n) => { b.hit(0, step(n + 7), GLASS, 0.6); b.hit(0, step(n + 7) / 2, MUSICBOX, 0.35); b.tap(0, 5200, 0.2, 0.002); }],
  /** Good news. */
  bells: [-28, 1.8, (b) => { [5, 7, 9, 12].forEach((k, i) => { b.hit(i * 0.095, step(k), MUSICBOX, 0.55); b.hit(i * 0.095, step(k) * 2, GLASS, 0.1); }); for (let i = 0; i < 6; i += 1) b.hit(0.42 + rnd(0, 0.3), step(Math.floor(rnd(10, 17))), MUSICBOX, 0.1); }],
  /** One big one, out over the water. */
  buoy: [-31, 2.4, (b) => { for (const [t, v] of [[0, 1], [0.95, 0.6]]) { b.hit(t, 392, [[0.5, 2, 0.5], [1, 1.8, 1], [1.19, 1.4, 0.5], [2, 1, 0.5], [2.74, 0.6, 0.3], [4.1, 0.3, 0.2]], v * 0.6, 0.004); b.tap(t, 1800, v * 0.5); } b.air(0, 2.3, 520, 0.5, swell(1), 0.12); }],
  chimes: [-31, 3.2, (b) => { let t = 0; for (let i = 0; i < 11; i += 1) { b.hit(t, step(any([3, 5, 6, 8, 9, 10])), TUBE, rnd(0.25, 0.8) * (1 - i * 0.06), 0.004); b.tap(t, 4200, 0.12, 0.003); t += rnd(0.05, 0.4); if (t > 2.2) break; } }],
  /** A guitar. 0 is one chord and 1 is the one it goes to. */
  twang: [-28, 2.3, (b, n) => { (n ? [43, 50, 55, 59, 62, 67] : [50, 57, 62, 66, 69]).forEach((m, i) => b.pluck(i * 0.028 + rnd(0, 0.005), note(m), 2.1, 0.75, 0.42)); }],
  /** 0 is a tune while he bobs along, 1 is how it ends. */
  piano: [-28, (n) => (n ? 2 : 4.6), (b, n) => { if (n) { [50, 57, 62, 66, 69].forEach((m, i) => piano(b, i * 0.05, note(m), 0.5, 1.8)); return; } [74, 78, 81, 78, 79, 76, 73, 76, 74, 78, 81, 86, 85, 81, 83, 85].forEach((m, i) => piano(b, i * 0.26, note(m), 0.5, 0.9)); [50, 55, 57, 50, 54, 57, 55, 57].forEach((m, i) => { piano(b, i * 0.52, note(m), 0.42, 0.9); piano(b, i * 0.52 + 0.26, note(m + 12), 0.2, 0.6); }); }],
  /** An old record, scratches and all. */
  gramophone: [-29, 4.4, (b) => { for (let t = 0; t < 4.3; t += rnd(0.03, 0.2)) b.tap(t, rnd(2500, 5500), rnd(0.03, 0.14), 0.003); b.air(0, 4.3, 3000, 0.5, hold(0.05, 0.1), 0.02); [74, 78, 81, 79, 78, 76, 74, 73, 74, 69, 71, 74].forEach((m, i) => { const t = 0.2 + i * 0.33; b.tone(t, 0.34, (u) => note(m) * (1 + 0.006 * Math.sin(u * 24)), hold(0.12, 0.35), 0.5, 0.9); if (i % 3 === 0) b.tone(t, 0.26, note([50, 57, 55, 50][i / 3]), fade(2.5), 0.6, 0.5); else b.pluck(t, note(m - 12), 0.3, 0.25, 0.3); }); }],
  /** Finding a station. */
  radio: [-30, 3, (b) => { b.air(0, 0.55, (u) => 900 + 2600 * Math.abs(Math.sin(u * 7)), 2, fade(1.6), 0.8, 300); b.tone(0.08, 0.4, (u) => 700 + 900 * Math.sin(u * 8), fade(2), 0.12); [62, 66, 69, 71, 69, 66, 64, 62, 57, 62].forEach((m, i) => b.pluck(0.5 + i * 0.22, note(m), 0.5, 0.6, 0.75)); for (let i = 0; i < 10; i += 1) b.tap(0.5 + i * 0.22, i % 2 ? 2400 : 900, 0.4, 0.02); }],
  /** Four on the floor. */
  disco: [-33, 2.95, (b) => { for (let i = 0; i < 24; i += 1) { const t = i * 0.12; if (i % 4 === 0) b.tone(t, 0.16, (u) => 48 + 120 * Math.exp(-u * 9), fade(4), 1.7); if (i % 4 === 2) b.air(t, 0.06, 8000, 0.8, fade(3), 0.6); if (i % 8 === 4) b.air(t, 0.1, 1700, 0.8, fade(4), 1); const m = [38, 0, 50, 38, 0, 41, 43, 45][i % 8]; if (m) b.tone(t, 0.11, note(m), hold(0.05, 0.3), 0.6, 0.9); } }],
  /** Insert coin. */
  arcade: [-31, 1.1, (b) => { b.hit(0, 3900, TIN, 0.2); [74, 78, 81, 86, 81, 86, 90].forEach((m, i) => b.tone(0.16 + i * 0.085, i === 6 ? 0.28 : 0.075, note(m), hold(0.05, 0.3), 0.5, 1)); }],
  /** 0 is the cuck and 1 is the oo. */
  cuckoo: [-29, 0.45, (b, n) => { const f = n ? 587 : 740; b.tone(0, n ? 0.38 : 0.26, f, hold(0.1, 0.35), 0.9, 0.12); b.tone(0, n ? 0.38 : 0.26, f * 3, hold(0.1, 0.35), 0.07); b.air(0, 0.3, f * 2, 2, hold(0.05, 0.4), 0.16); b.hit(0, 900, WOOD, 0.35); }],
  /** Three, two, one. n is which. */
  count: [-29, 0.4, (b, n) => { b.hit(0, 740, [[1, 0.16, 1], [2.42, 0.08, 0.4], [4, 0.04, 0.2]], 1); b.hit(0, step(n), MUSICBOX, 0.4); b.tap(0, 2600, 0.5); }],
  /** Somebody won. */
  win: [-27, 1.8, (b) => { [[0, 5], [0.12, 7], [0.24, 8], [0.42, 10]].forEach(([t, k]) => { b.hit(t, step(k), MUSICBOX, 0.6); b.tone(t, t > 0.4 ? 0.7 : 0.11, step(k) / 2, hold(0.08, 0.5), 0.26, 0.7); }); }],

  // ---- draws ----
  /** Somebody's out: two notes going the wrong way, and the slice hitting the floor. */
  out: [-28, 0.75, (b) => { b.tone(0, 0.15, (u) => 392 - 20 * u, hold(0.06, 0.3), 0.8, 0.7); b.tone(0.15, 0.3, (u) => 277 - 60 * u, hold(0.04, 0.5), 0.8, 0.7); b.hit(0.5, 190, WOOD, 1.1); b.tap(0.5, 1300, 0.8, 0.008); b.hit(0.6, 240, WOOD, 0.35); }],
  /** A drum full of balls, going round. n is seconds. */
  clatter: [-33, (n) => n + 0.2, (b, n) => { for (let t = 0; t < n; t += -Math.log(1 - Math.random()) / 30) { const v = Math.min(1, t / 0.35, (n - t) / 0.5) * rnd(0.15, 1) ** 2, f = rnd(1500, 2300); b.ring(t, f, 0.022, v * 0.7); b.ring(t, f * 2.3, 0.012, v * 0.35); b.tap(t, 3600, v * 0.7, 0.003); } b.air(0, n, 620, 0.5, hold(0.15, 0.2), 0.1); }],
  /** Up the tube it goes. */
  suck: [-28, 0.6, (b) => { b.air(0, 0.42, (u) => 500 + 2600 * u * u, 1.6, (u) => u ** 1.4 * Math.min(1, (1 - u) * 9), 1.4); b.tone(0, 0.42, (u) => 210 + 620 * u * u, (u) => u * Math.min(1, (1 - u) * 9), 0.5, 0.3); b.tone(0.4, 0.09, (u) => 520 + 560 * u, fade(3), 1.1); b.tap(0.4, 2300, 0.8, 0.006); }],
  /** Round and down on two brass rails. n is seconds. */
  rolling: [-32, (n) => n + 0.15, (b, n) => { b.air(0, n, (u) => 900 + 900 * u, 1.3, hold(0.12, 0.08), 0.5, 130); b.tone(0, n, (u) => 180 + 170 * u, hold(0.12, 0.08), 0.16, 0.8); for (let t = 0.05; t < n; t += 0.17 - 0.09 * (t / n)) { b.ring(t, rnd(2500, 2800), 0.05, 0.12); b.tap(t, 3400, 0.22, 0.003); } }],
  /** Into its cup. n is which one along, so five of them go up like a tune. */
  cup: [-26, 1.4, (b, n) => { b.hit(0, 1250, WOOD, 0.7); b.tap(0, 3200, 0.8, 0.004); b.hit(0.07, 1300, WOOD, 0.25); b.hit(0.02, step([0, 2, 3, 5, 7, 8][Math.min(5, n)] + 3), MUSICBOX, 0.8); b.hit(0.02, step([0, 2, 3, 5, 7, 8][Math.min(5, n)] + 8), GLASS, 0.2); }],
  /** Nobody breathing. n is seconds, and it gets quicker. */
  heartbeat: [-27, (n) => n + 0.4, (b, n) => { let t = 0.05; while (t < n) { for (const [d, v] of [[0, 1], [0.16, 0.7]]) { b.tone(t + d, 0.16, (u) => 62 + 50 * Math.exp(-u * 8), fade(4), 1.8 * v, 0.5); b.air(t + d, 0.05, 300, 0.7, fade(4), 0.9 * v); } t += 0.78 - 0.3 * (t / n); } b.air(0, n, (u) => 1200 + 2400 * u, 3, (u) => u * u, 0.12); }],

  // ---- under his wheel ----
  /** A singing stone. n is which one, do to do: a wooden bar with a bell in it, so a tune's a tune even on a phone. */
  tune: [-25, 1.5, (b, n) => { const f = note(74 + [0, 2, 4, 5, 7, 9, 11, 12][Math.max(0, Math.min(7, Math.round(n)))]); b.hit(0, f, [[1, 0.95, 1], [3.93, 0.2, 0.3], [9.2, 0.07, 0.12]], 1, 0.001); b.hit(0.004, f * 2, GLASS, 0.16, 0.001); b.ring(0, f / 2, 0.5, 0.4); b.tap(0, 2100, 0.5, 0.005); }],
  /** One board of a boardwalk, giving a bit. */
  plank: [-36, 0.22, (b, n) => { const f = 190 + 90 * n; b.hit(0, f, WOOD, 1, 0.05); b.hit(0.028, f * 1.18, WOOD, 0.5, 0.05); b.tone(0, 0.08, (u) => 130 - 40 * u, fade(5), 0.7); b.tap(0, 1300, 0.3, 0.004); }],
  /** Over the edge of one stone and onto the next. */
  pebble: [-39, 0.14, (b, n) => { rock(b, 0, 0.45 + n * 0.35, 0.5); b.tone(0, 0.05, (u) => 150 - 40 * u, fade(5), 0.5); }],
  /** Rubber letting go. 0 long, 1 a squeak. */
  squeal: [-33, (n) => 0.55 - 0.28 * n, (b, n) => { const s = 0.5 - 0.28 * n; b.tone(0, s, (u) => 980 + 190 * Math.sin(u * 7) - 260 * u, (u) => Math.min(1, u * 9) * (1 - u) ** 0.8, 0.34, 0.5); b.air(0, s, (u) => 1700 - 500 * u, 2.2, swell(0.6), 0.9, 210); }],

  // ---- the ones under your thumb ----
  /** A button going down. 0 low, 1 high. */
  pop: [-34, 0.12, (b, n) => { b.tone(0, 0.055, (u) => (330 + 300 * n) * (1 + 1.1 * u), (u) => Math.min(1, u * 12) * (1 - u) ** 1.4, 1); b.tap(0, 2600, 0.3, 0.004); }],
  /** A critter turning up out of nowhere. */
  poof: [-30, 0.5, (b, n) => { b.air(0, 0.26, (u) => 1300 - 800 * u, 0.6, (u) => Math.min(1, u * 10) * (1 - u) ** 1.6, 1.2); b.tone(0, 0.09, (u) => 240 + 380 * u, fade(2), 0.7); b.hit(0.06, step(n + 5), MUSICBOX, 0.35); }],
  // ---- the moon egg ----
  /** Each of the five coming up out of the dark: a shell finding its feet, and the glass in it. n is which, going up. */
  eggup: [-33, 1.5, (b, n) => { b.hit(0, 520 + 40 * n, CARD, 0.4, 0.04); b.air(0, 0.3, (u) => 700 + 900 * u, 1.2, swell(1), 0.2); b.hit(0.03, step([0, 2, 3, 5, 7][Math.max(0, Math.min(4, Math.round(n)))]), GLASS, 0.5); b.hit(0.05, step([0, 2, 3, 5, 7][Math.max(0, Math.min(4, Math.round(n)))] + 5), MUSICBOX, 0.3); }],
  /** Five eggs into one, start to finish, in step with the picture: round they go, soft they get, in they run, and a moon comes up on it. */
  melting: [-27, 9.6, (b) => {
    // Turning, quicker and quicker.
    b.air(0.2, 4.3, (u) => 260 + 1500 * u * u, 1.5, (u) => u ** 1.5 * Math.min(1, (1 - u) * 14), 0.9, 34);
    for (let t = 1.1, i = 0; t < 4.3; t += Math.max(0.055, 0.34 - (t - 1.1) * 0.1), i += 1) b.hit(t, step(2 + (i % 5) + Math.floor(i / 7)), GLASS, 0.07 + 0.13 * (t / 4.3));
    for (const [f, a] of [[73.4, 0.5], [146.8, 0.5], [220, 0.28]]) b.tone(0.6, 4.1, (u) => f * (1 + 0.06 * u * u), (u) => u ** 1.3 * Math.min(1, (1 - u) * 12), a, 0.35);
    // Something thick, running together: big slow bubbles, then a lot of small ones.
    for (let t = 2.5; t < 5; t += -Math.log(1 - Math.random()) / (7 + 26 * ((t - 2.5) / 2.5))) { const k = (t - 2.5) / 2.5; b.bubble(t, rnd(110, 260) * (1 + 1.6 * k), rnd(0.25, 0.9) * Math.min(1, k * 4 + 0.2) * Math.min(1, (5.05 - t) * 3)); }
    b.air(2.7, 2.2, (u) => 320 - 120 * u, 0.9, swell(0.8), 0.7, 12);
    // And then it's one thing.
    b.tone(4.42, 0.5, (u) => 62 + 74 * Math.exp(-u * 7), fade(4), 1.5, 0.3); b.air(4.42, 0.5, (u) => 900 - 600 * u, 0.7, fade(4), 0.5);
    [0, 2, 5].forEach((k, i) => b.hit(4.5 + i * 0.03, step(k) / 2, TUBE, 0.28));
    // The light coming round the side of it.
    for (const [k, t] of [[0, 5], [2, 5.35], [3, 5.7], [5, 6.05], [7, 6.4]]) { b.tone(t, 9.2 - t, step(k) / 2, (u) => Math.min(1, u * 2.6) * (1 - u) ** 1.2, 0.17); b.tone(t, 9.2 - t, (step(k) / 2) * 1.004, (u) => Math.min(1, u * 2.6) * (1 - u) ** 1.2, 0.12); b.hit(t, step(k), GLASS, 0.18); }
    // Full.
    b.hit(7.24, step(0) / 2, TUBE, 0.6); b.hit(7.24, step(5), TUBE, 0.5); b.hit(7.26, step(7), TUBE, 0.3); for (let i = 0; i < 12; i += 1) b.hit(7.3 + rnd(0, 0.9), step(Math.floor(rnd(8, 17))), MUSICBOX, rnd(0.08, 0.22));
  }],
  /** Something in there, wanting out. How hard, 0 to 1. */
  peck: [-27, 0.5, (b, n) => { b.hit(0, 980 - 260 * n, CARD, 0.9, 0.04); b.hit(0.004, 2300, CARD, 0.35, 0.05); b.tap(0, 3400, 0.7, 0.005); b.tone(0, 0.2, (u) => 88 + 90 * Math.exp(-u * 9), fade(4), 0.7 + 1.1 * n); b.hit(0.01, step(0), GLASS, 0.07 * n); }],
  /** A shell going, a line at a time. n is seconds, and it gets worse. */
  crazing: [-29, (n) => n + 0.15, (b, n) => { for (let t = 0.02; t < n; t += -Math.log(1 - Math.random()) / (5 + 60 * (t / n) ** 2)) { const k = t / n, f = rnd(1500, 4800); b.ring(t, f, rnd(0.012, 0.05), rnd(0.2, 0.9) * (0.4 + 0.6 * k)); b.ring(t, f * 1.63, 0.014, 0.3); b.tap(t, f, rnd(0.3, 1.1), 0.003); if (Math.random() < 0.3) for (let i = 0; i < 4; i += 1) b.tap(t + i * rnd(0.006, 0.016), rnd(2400, 6000), 0.4, 0.002); } b.tone(0, n, (u) => 110 + 130 * u * u, (u) => u * u * Math.min(1, (1 - u) * 20), 0.5, 0.5); b.air(0, n, (u) => 900 + 3600 * u * u, 2.2, (u) => u ** 3, 0.5); }],
  /** The light in the cracks going gold. */
  gilded: [-28, 2.2, (b) => { b.tone(0, 0.5, (u) => step(0) * (0.5 + 0.5 * u), (u) => u * u * Math.min(1, (1 - u) * 20), 0.4, 0.2); [5, 7, 9, 10, 12].forEach((k, i) => { b.hit(0.44 + i * 0.045, step(k), TUBE, 0.3); b.hit(0.44 + i * 0.045, step(k + 5), MUSICBOX, 0.2); }); }],
  /** Out it comes. */
  hatched: [-25, 2.6, (b) => { b.air(0, 0.5, (u) => 2600 - 2000 * u, 0.6, fade(4), 1); b.tone(0, 0.36, (u) => 58 + 120 * Math.exp(-u * 8), fade(4), 1.3); for (let i = 0; i < 26; i += 1) { const t = Math.random() ** 1.7 * 0.5; b.hit(t, rnd(1300, 3600), CARD, rnd(0.15, 0.7) * (1 - t)); b.tap(t, rnd(2500, 6000), 0.5, 0.003); } [0, 2, 5, 7, 9, 12].forEach((k, i) => { b.hit(0.14 + i * 0.07, step(k + 2), MUSICBOX, 0.42); b.hit(0.14 + i * 0.07, step(k + 2), GLASS, 0.16); }); }],
  /** The same for a legendary: the ground goes, a moon comes up, and when you can see who it is every bell there is goes off. */
  legend: [-23, 9, (b) => {
    b.tone(0, 1.7, (u) => 36 + 92 * Math.exp(-u * 9), fade(3.4), 2.6, 0.4); b.tone(0, 0.5, (u) => 120 + 120 * Math.exp(-u * 9), fade(5), 0.9); b.air(0, 1.5, (u) => 2400 - 2100 * u, 0.5, fade(3.4), 1.5, 50); b.air(0.1, 2.2, (u) => 190 - 90 * u, 0.7, fade(2.6), 1.6, 18);
    for (let i = 0; i < 40; i += 1) { const t = Math.random() ** 1.6 * 0.9; b.hit(t, rnd(1000, 3300), CARD, rnd(0.15, 0.7) * (1 - t * 0.8)); b.tap(t, rnd(2400, 6000), 0.5, 0.003); }
    // It comes up slow.
    for (const [f, t] of [[73.4, 0.4], [110, 0.6], [146.8, 0.9], [220, 1.2], [293.7, 1.5], [370, 1.8]]) for (const d of [0.997, 1, 1.004]) b.tone(t, 2.75 - t, f * d, (u) => u ** 1.6 * Math.min(1, (1 - u) * 16), 0.17, 0.5);
    b.air(0.6, 2.1, (u) => 500 + 4200 * u * u, 1.4, (u) => u ** 2.4, 0.5); for (let t = 1.2; t < 2.6; t += 0.07) b.hit(t, step(3 + Math.round((t - 1.2) * 7)), MUSICBOX, 0.06 + 0.1 * (t - 1.2));
    // And there it is.
    for (const [t, l, a] of [[2.68, [0, 2, 5, 7], 1], [3.5, [-2, 2, 4], 0.55], [4.1, [0, 3, 5], 0.6], [4.75, [0, 2, 5, 7, 10], 0.85]] as [number, number[], number][]) { b.tone(t, 0.6, (u) => 73.4 * (1 + 0.7 * Math.exp(-u * 14)), fade(3.4), 1.1 * a, 0.3); l.forEach((k, i) => { const f = k < 0 ? 493.9 : step(k); b.hit(t + i * 0.012, f, TUBE, 0.5 * a, 0.002); b.hit(t + i * 0.012, f / 2, TUBE, 0.34 * a, 0.002); b.hit(t + 0.02 + i * 0.03, f * 2, GLASS, 0.16 * a, 0.002); }); }
    for (const f of [146.8, 220, 293.7, 370]) for (const d of [0.998, 1.003]) b.tone(2.66, 5.6, f * d, (u) => Math.min(1, u * 30) * (1 - u) ** 1.7, 0.16, 0.4);
    for (let i = 0; i < 34; i += 1) b.hit(2.8 + Math.random() ** 1.3 * 3.6, step(Math.floor(rnd(8, 19))), MUSICBOX, rnd(0.05, 0.2));
  }],
} as const satisfies Record<string, Made>;
export type Noise = keyof typeof KIT;

/** What each one is when nobody says. */
const USUAL: Partial<Record<Noise, number>> = { water: 1.7, bubbles: 1.6, blow: 0.4, wings: 0.8, crackle: 2.2, rocket: 5.6, claps: 2, grow: 1.6, clatter: 2.4, rolling: 2.1, heartbeat: 3, cup: 0, plink: 0, ufo: 4.4, twinkle: 2, ding: 0, count: 0, poof: 2, creak: 0, twang: 0, eggup: 0, crazing: 3.2, tune: 0, piano: 0, cuckoo: 0 };
/**
 * One of them, at the level it's meant to be. Ears judge a knock by its loudest instant and anything longer by how much of it there
 * is, and they hear treble better than rumble, so this goes by both: the loudest twentieth of a second, and the loudest half.
 */
export function foley(kind: Noise, rate: number, n = USUAL[kind] ?? 0.5): Float32Array {
  const [loud, secs, make] = KIT[kind] as Made;
  const b = new Bench(rate, typeof secs === "number" ? secs : secs(n));
  make(b, n);
  const { d } = b, w = Math.floor(rate / 20), low = Math.exp((-TAU * 350) / rate), mid = Math.exp((-TAU * 1700) / rate), bits: number[] = [];
  let under = 0, dull = 0, sum = 0;
  for (let i = 0; i < d.length; i += 1) {
    under = under * low + d[i] * (1 - low);
    const x = d[i] - under * 0.75;
    dull = dull * mid + x * (1 - mid);
    const y = x + (x - dull) * 0.6;
    sum += y * y;
    if (i % w === w - 1 || i === d.length - 1) { bits.push(sum / w); sum = 0; }
  }
  let short = 1e-12, long = 1e-12;
  for (let i = 0, run = 0; i < bits.length; i += 1) { run += bits[i] - (i >= 10 ? bits[i - 10] : 0); short = Math.max(short, bits[i]); long = Math.max(long, run / 10); }
  const g = 10 ** ((loud - 2) / 20) / Math.sqrt(short ** 0.35 * long ** 0.65), end = Math.min(d.length, Math.floor(rate * 0.012));
  // Anything sharp's rounded off rather than clipped.
  for (let i = 0; i < d.length; i += 1) { const x = d[i] * g * Math.min(1, (d.length - i) / end); d[i] = Math.abs(x) < 0.2 ? x : Math.sign(x) * (0.2 + 0.16 * Math.tanh((Math.abs(x) - 0.2) / 0.16)); }
  return d;
}
/** Joined end to end so it can go round and round and nobody hears where. */
export function seamless(d: Float32Array, rate: number): Float32Array<ArrayBuffer> {
  const x = Math.floor(rate * 0.3), out = new Float32Array(d.length - x);
  for (let i = 0; i < out.length; i += 1) { const k = i < x ? i / x : 1; out[i] = i < x ? d[i] * Math.sqrt(k) + d[out.length + i] * Math.sqrt(1 - k) : d[i]; }
  return out;
}
/** Ones that go round: water out of a can, and Moon Dust, which is mostly sand and a bit of glass. */
export function loop(kind: "stream" | "dust" | "wheel", rate: number): Float32Array<ArrayBuffer> {
  const b = new Bench(rate, 3);
  if (kind === "stream") { for (let t = 0; t < 2.95; t += -Math.log(1 - Math.random()) / 95) b.bubble(t, 480 * 5.6 ** Math.random(), 0.05 * (0.15 + 0.85 * Math.random() ** 2)); b.air(0, 3, 5200, 0.6, () => 1, 0.011); b.air(0, 3, 950, 0.5, () => 1, 0.014, 70); }
  // His wheel turning: a soft rubber hum, with the lump in the tyre coming round.
  else if (kind === "wheel") { b.air(0, 3, 210, 0.9, () => 1, 0.05, 40); b.air(0, 3, 760, 0.7, () => 1, 0.013, 130); for (let t = 0; t < 2.96; t += 0.115) { b.tone(t, 0.07, (u) => 118 - 30 * u, fade(3), 0.02); b.tap(t + 0.05, 900, 0.006, 0.006); } for (const f of [147, 220.5]) b.tone(0, 3, f, () => 1, 0.006, 0.2); }
  else { b.air(0, 3, 5600, 0.8, () => 1, 0.018, 900); b.air(0, 3, 2600, 0.8, () => 1, 0.006, 500); for (let t = 0; t < 2.95; t += -Math.log(1 - Math.random()) / 42) { const f = step(Math.floor(rnd(9, 20))); b.ring(t, f, rnd(0.08, 0.3), rnd(0.002, 0.011)); } }
  return seamless(b.d, rate);
}

/** The notes that have to stay in tune with each other. The rest are played a hair fast or slow, like anything real. */
const TUNED = new Set<Noise>(["ding", "twinkle", "bells", "twang", "piano", "cuckoo", "count", "win", "radio", "gramophone", "disco", "arcade", "comet", "shimmer", "grow", "bought", "train", "cup", "out", "tune", "plink", "eggup", "melting", "gilded", "hatched", "legend"]);
export type Play = { (kind: Noise, n?: number, loud?: number): void; /** Whatever's still going, gone. */ stop(): void; /** Made ahead of time, so a big one lands when it should. */ ready(kind: Noise, n?: number): void };
/** Plays them. Keeps three goes at each, so the second time costs nothing. */
export function player(audio: AudioContext, to: AudioNode): Play {
  const shelf = new Map<string, AudioBuffer[]>(), on = new Set<{ s: AudioBufferSourceNode; g: GainNode }>();
  const made = (kind: Noise, n: number) => { const d = foley(kind, audio.sampleRate, n), b = audio.createBuffer(1, d.length, audio.sampleRate); b.getChannelData(0).set(d); return b; };
  const play = (kind: Noise, n = USUAL[kind] ?? 0.5, loud = 1) => {
    const key = `${kind} ${Math.round(n * 8)}`, had = shelf.get(key) ?? [];
    let b = had[0]?.duration > 5 ? had[0] : had[Math.floor(Math.random() * 3)];
    if (!b) { b = made(kind, n); had.push(b); }
    shelf.delete(key); shelf.set(key, had);
    if (shelf.size > 40) shelf.delete(shelf.keys().next().value!);
    if (on.size > 16) { const old = on.values().next().value!; on.delete(old); old.g.gain.setTargetAtTime(0, audio.currentTime, 0.01); old.s.stop(audio.currentTime + 0.06); }
    const s = audio.createBufferSource(), g = audio.createGain(), it = { s, g };
    s.buffer = b; g.gain.value = loud; if (!TUNED.has(kind)) s.playbackRate.value = rnd(0.965, 1.035);
    s.connect(g).connect(to); on.add(it); s.onended = () => on.delete(it); s.start();
  };
  play.ready = (kind: Noise, n = USUAL[kind] ?? 0.5) => { const key = `${kind} ${Math.round(n * 8)}`; if (!shelf.has(key)) shelf.set(key, [made(kind, n)]); };
  play.stop = () => { for (const { s, g } of on) { g.gain.setTargetAtTime(0, audio.currentTime, 0.05); try { s.stop(audio.currentTime + 0.3); } catch { /* It'd finished. */ } } on.clear(); };
  return play;
}
