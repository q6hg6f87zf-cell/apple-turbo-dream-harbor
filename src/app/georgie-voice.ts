/**
 * Georgie's real voice, the one from his videos. Same recipe as the episodes, sample for sample, and every phrase below is
 * something he says on screen. No files to download: a phrase is worked out the moment he needs it. No words, ever.
 */
export type Mood = "hello" | "yes" | "no" | "what" | "wow" | "happy" | "proud" | "shy" | "sad" | "sleepy" | "love" | "hum" | "try" | "giggle" | "oops" | "look";
/** Seconds, from this pitch, to that one, how it bends, trills a second, how deep they go, and the breath after it. */
export type Note = readonly [long: number, from: number, to: number, bend?: number, trill?: number, deep?: number, rest?: number];
/** One thing he says, and how loud he says it. */
export type Take = { v: number; n: readonly Note[] };
const t = (v: number, ...n: Note[]): Take => ({ v, n });

/** Where each one's from: 1 Meet Georgie, 2 Do Not Touch, 3 Out of Dust, 4 The Echo. */
export const TAKES: Record<Mood, readonly Take[]> = {
  hello: [
    t(1, [0.18, 1230, 1480, 1, 0, 0, 0.08], [0.3, 1900, 1290, 0.8]), // 4: hel-lo, over the canyon
    t(1, [0.08, 1600, 1600, 1, 0, 0, 0.03], [0.17, 2150, 2400]), // 1
    t(0.95, [0.1, 1600, 2000], [0.16, 2000, 2500]), // 2
  ],
  yes: [
    t(1, [0.09, 1500, 1500, 1, 0, 0, 0.05], [0.14, 2000, 2350]), // 1
    t(1, [0.08, 1800, 1800, 1, 0, 0, 0.03], [0.16, 2300, 2600]), // 1
    t(0.95, [0.09, 1500, 1500, 1, 0, 0, 0.05], [0.17, 2000, 2500]), // 2
  ],
  no: [
    t(0.95, [0.3, 760, 520, 0.7, 20, 0.04]), // 4: hmph
    t(0.9, [0.34, 900, 640, 0.8]), // 4: not impressed
    t(0.9, [0.14, 1100, 950], [0.1, 900, 860]), // 4
  ],
  what: [
    t(0.95, [0.24, 1250, 2250, 2, 8, 0.03]), // 1: hm?
    t(0.9, [0.12, 1300, 1500, 1, 0, 0, 0.06], [0.14, 1500, 1900, 1.5]), // 2: he's seen the button
    t(0.85, [0.08, 1500, 1350], [0.13, 1300, 2100, 1.6]), // 1
  ],
  wow: [
    t(1, [0.5, 700, 2700, 0.7, 22, 0.05]), // 1: out of the snow
    t(1, [0.85, 1100, 2900, 0.8, 14, 0.06]), // 1
    t(1, [0.3, 1200, 2600, 0.6]), // 1: fireworks
    t(1, [0.42, 1400, 3000, 0.55, 15, 0.05]), // 1
  ],
  happy: [
    t(1, [0.08, 1900, 2400], [0.08, 2100, 2700], [0.12, 2300, 3100]), // 1
    t(1, [0.1, 1700, 2600], [0.22, 1900, 3000, 0.7, 14, 0.06]), // 2
    t(1, [0.1, 1700, 2200], [0.18, 1900, 2900, 0.8]), // 1
    t(1, [0.07, 1700, 2600], [0.12, 2400, 3100]), // 3: back on his wheel
    t(1, [0.09, 1900, 2500], [0.1, 2100, 2800, 1, 0, 0, 0.1], [0.13, 2300, 3200]), // 1
  ],
  proud: [
    t(1, [0.1, 1450, 1450, 1, 0, 0, 0.045], [0.1, 1950, 1950, 1, 0, 0, 0.045], [0.2, 1700, 2600, 1.5]), // 1
    t(0.95, [0.35, 2350, 3520, 0.5, 15, 0.045]), // 4: the end of that ridiculous trill
    t(1, [0.2, 900, 1250, 1.5, 9, 0.04, 0.03], [0.42, 1100, 2200, 2.4, 11, 0.05]), // 2: slow and wicked
  ],
  shy: [
    t(0.6, [0.12, 1500, 1900], [0.24, 1900, 1700, 1, 10, 0.03]), // 3
    t(0.6, [0.1, 1350, 1500, 1, 0, 0, 0.05], [0.2, 1500, 1900, 1.6]), // 4: from behind the wheel
    t(0.6, [0.13, 1300, 1500, 1.3]), // 4
  ],
  sad: [
    t(0.9, [0.42, 1500, 1120, 1, 7, 0.045], [0.22, 1080, 1320, 1, 7, 0.03]), // 1
    t(0.8, [0.34, 1500, 1050, 1, 9, 0.05], [0.12, 1000, 1300]), // 1
    t(0.8, [0.34, 1500, 850, 0.8]), // 2: told no
  ],
  sleepy: [
    t(0.55, [0.34, 1050, 620, 0.8]), // 3: running low
    t(0.55, [0.26, 1350, 900, 0.8]), // 3
    t(0.5, [0.14, 900, 1050], [0.13, 1300, 1750, 1.4]), // 3: coming round
  ],
  love: [
    t(0.95, [0.3, 1200, 2100, 0.7, 7, 0.03], [0.34, 2100, 1550, 1.2, 7, 0.035]), // 1
    t(0.85, [0.34, 1750, 2150, 1, 13, 0.05, 0.03], [0.2, 2150, 2550, 1.3]), // 3: a gentle trill
    t(0.8, [0.2, 1500, 1900, 1.2, 9, 0.02, 0.04], [0.26, 1900, 1750]), // 3: one quiet chirp
    t(0.8, [0.26, 1500, 1900, 1, 8, 0.04], [0.2, 1900, 1500, 1, 8, 0.04]), // 1
  ],
  hum: [
    t(0.95, [0.26, 1157, 1174.7, 0.2, 0, 0, 0.09], [0.26, 1458, 1480, 0.2, 0, 0, 0.09], [0.26, 1734, 1760, 0.2, 0, 0, 0.09], [0.52, 2302, 2349.3, 0.15, 6.5, 0.014]), // 4: his tune
    t(0.8, [0.55, 1300, 2500, 0.7, 13, 0.06], [0.45, 2500, 1700, 1, 13, 0.07], [0.45, 1700, 2700, 1, 13, 0.07]), // 1: spinning round Tyrone
  ],
  try: [
    t(0.75, [0.1, 900, 1150], [0.1, 1150, 900], [0.12, 900, 1250]), // 2: pushing
    t(0.85, [0.42, 1500, 1750, 1, 27, 0.16]), // 1: shaking the snow off
  ],
  giggle: [
    t(1, [0.07, 2000, 2500], [0.07, 2100, 2700], [0.07, 2250, 2900], [0.07, 2400, 3100], [0.11, 2500, 3300]), // 1: the boop
    t(1, [0.07, 2000, 2500], [0.07, 2150, 2700], [0.07, 2300, 2950], [0.1, 2500, 3300]), // 2
    t(0.95, [0.11, 1900, 2600, 0.8, 0, 0, 0.03], [0.22, 2300, 3300, 0.8, 17, 0.05]), // 4: squeeee
  ],
  oops: [
    t(1, [0.16, 1500, 3100, 0.45], [0.1, 2300, 1100, 0.5], [0.06, 1300, 1700]), // 1
    t(0.95, [0.12, 2600, 1500, 0.6]), // 2
    t(1, [0.14, 1200, 2500, 0.6], [0.12, 900, 700]), // 4: the mountain threw it back
  ],
  look: [
    t(0.8, [0.1, 1250, 1400, 1, 0, 0, 0.05], [0.14, 1400, 1800]), // 1
    t(0.85, [0.06, 2000, 2500], [0.07, 2200, 2800]), // 2
    t(0.75, [0.1, 1500, 1900], [0.12, 1900, 2300]), // 3
  ],
};

const TAU = Math.PI * 2;
/** One phrase as sound. `k` is this Georgie's own pitch: 1 is the one in the videos. */
export function sing(take: Take, rate: number, k = 1): Float32Array {
  const whole = take.n.reduce((s, n) => s + n[0] + (n[6] ?? 0.02), 0);
  const out = new Float32Array(Math.ceil(whole * rate) + 1);
  let at = 0;
  for (const [long, from, to, bend = 1, trill = 0, deep = 0, rest = 0.02] of take.n) {
    const start = Math.floor(at * rate);
    const count = Math.floor(long * rate);
    const off = Math.min(0.035, long * 0.4);
    let p = 0;
    for (let i = 0; i < count; i += 1) {
      const s = i / rate;
      const u = s / long;
      p += (TAU * k * from * (to / from) ** (u ** bend) * (1 + deep * Math.sin(TAU * trill * s)) * (1 + 0.012 * Math.sin(TAU * 31 * s))) / rate;
      // The first part folds back on itself, which is the squeak. The rest are the small metal body around it.
      const x = Math.sin(p + 0.55 * Math.sin(2 * p) * Math.exp(-u * 2.5)) + 0.26 * Math.sin(2 * p + 0.5) + 0.1 * Math.sin(3 * p) + 0.05 * Math.sin(5 * p) * Math.exp(-u * 5);
      out[start + i] += x * Math.min(s / 0.007, 1) * Math.min((long - s) / off, 1) * (1 - 0.35 * u) * take.v;
    }
    at += long + rest;
  }
  return out;
}
/** The one he does at the mountain in The Echo. It's a raspberry. */
export function raspberry(rate: number, k = 1): Float32Array {
  const long = 0.85;
  const n = Math.floor(long * rate);
  const out = new Float32Array(n);
  const lo = Math.exp((-TAU * 320) / rate);
  const hi = Math.exp((-TAU * 3600) / rate);
  let lips = 0, note = 0, a = 0, b = 0;
  for (let i = 0; i < n; i += 1) {
    const s = i / rate;
    lips += (TAU * (24 + 10 * Math.exp(-s * 3) + 3 * Math.sin(TAU * 3 * s))) / rate;
    note += (TAU * k * (118 - (34 * s) / long + 6 * Math.sin(lips))) / rate;
    const flap = Math.min(1.35, Math.max(0, Math.sin(lips) + 0.35)) ** 0.7;
    const air = (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73;
    a = a * hi + air * (1 - hi);
    b = b * lo + a * (1 - lo);
    out[i] = ((a - b) * flap * 0.55 + Math.tanh(2.6 * Math.sin(note) + 1.2 * Math.sin(2 * note)) * flap * 0.15) * Math.min(s / 0.02, 1) * Math.min((long - s) / 0.1, 1) * 3.76;
  }
  return out;
}
/** The bit of room around him in the videos: a short, soft tail, left and right a little different. */
export function room(rate: number): [Float32Array, Float32Array] {
  const n = Math.floor(rate * 1.1);
  const lead = Math.floor(rate * 0.02);
  const make = () => {
    const d = new Float32Array(n + lead);
    const hi = Math.exp((-TAU * 4200) / rate);
    const lo = Math.exp((-TAU * 220) / rate);
    let a = 0, b = 0, sum = 0;
    for (let i = 0; i < n; i += 1) {
      const s = i / rate;
      a = a * hi + (Math.random() * 2 - 1) * Math.exp((-s * 6.9) / 1.7) * Math.min(s / 0.012, 1) * (1 - hi);
      b = b * lo + a * (1 - lo);
      const v = (a - b) * Math.min(1, (n - i) / (rate * 0.2));
      d[lead + i] = v;
      sum += v * v;
    }
    const g = 0.225 / Math.sqrt(sum);
    for (let i = 0; i < d.length; i += 1) d[i] *= g;
    return d;
  };
  return [make(), make()];
}
