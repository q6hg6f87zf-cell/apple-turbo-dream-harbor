/**
 * The light in the playground, hour by hour. Every number the scene needs is in the two tables here, so a new time of day
 * is one more row in HOURS, a new kind of weather is one more line in WEATHER, and nothing else has to change.
 * Pure sums, no 3D: the scene asks `lightAt()` once a frame and is handed the same object back each time.
 */
export type Rgb = [number, number, number];
export type Clock = { /** Stay where they put it, go round by itself, or keep up with the real day. */ mode: "still" | "loop" | "real"; /** 0 to 24, for "still". */ hour: number; /** How fast "loop" goes. */ pace: "slow" | "quick" };
export const MODES = ["still", "loop", "real"] as const;
/** Hours that go by in a second. Slow takes six minutes for a day, quick takes one and a half. */
export const PACE: Record<Clock["pace"], number> = { slow: 24 / 360, quick: 24 / 90 };
/** What somebody has who's never touched it: the night it's always been. */
export const NIGHT: Clock = { mode: "still", hour: 22, pace: "slow" };
/** What a new playground starts with: morning when it's morning. */
export const REAL: Clock = { mode: "real", hour: 12, pace: "slow" };
export const PRESETS = [{ id: "dawn", name: "Dawn", hour: 6 }, { id: "day", name: "Day", hour: 12 }, { id: "sunset", name: "Sunset", hour: 18.5 }, { id: "night", name: "Night", hour: 22 }] as const;
const wrap = (h: number) => ((h % 24) + 24) % 24;
export function readClock(v: unknown): Clock {
  const c = (v && typeof v === "object" ? v : {}) as Partial<Clock>;
  return { mode: MODES.find((m) => m === c.mode) ?? NIGHT.mode, hour: typeof c.hour === "number" && Number.isFinite(c.hour) ? Math.round(wrap(c.hour) * 100) / 100 : NIGHT.hour, pace: c.pace === "quick" ? "quick" : "slow" };
}
/** What time it is for whoever's looking. */
export const hourNow = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
/** The shorter way round the clock from one hour to another. */
export const between = (a: number, b: number) => ((b - a + 36) % 24) - 12;

type Row = {
  at: number;
  /** The sun or the moon, whichever's up: its colour, how strong, and how hard its shadows are. */
  key: string; power: number; shade: number; soft: number;
  /** Light from the sky and light off the ground, which is what keeps shadows from going black. */
  sky: string; earth: string; fill: number;
  /** A cool or warm edge from behind. */
  rim: string; edge: number;
  /** The sky from the top down, and what sits along the horizon. */
  top: string; mid: string; low: string; glow: string;
  /** How much of the sky is the day's own colours, and not the night sky they picked. */
  day: number;
  /** The painted country in the distance: brighter or darker, tinted, and how far it's lost in the haze. */
  far: string; gain: number; haze: number;
  stars: number;
  /** How far the lamps are turned up. */
  lamps: number;
  fog: number;
  expose: number;
};
export const HOURS: Row[] = [
  { at: 0, key: "#b4c6ff", power: 1.6, shade: .8, soft: 3, sky: "#8a9cff", earth: "#2c2458", fill: .32, rim: "#9ab8ff", edge: 1.5, top: "#02040e", mid: "#070e2a", low: "#14264c", glow: "#4a6ac8", day: 0, far: "#8a90b4", gain: 1, haze: 0, stars: 1, lamps: 1, fog: 0, expose: 1.14 },
  { at: 4.6, key: "#a8b8f0", power: 1.35, shade: .72, soft: 4, sky: "#7f8ce8", earth: "#33285c", fill: .36, rim: "#9ab0ff", edge: 1.3, top: "#050a20", mid: "#141a44", low: "#3a3262", glow: "#8a6ac0", day: .3, far: "#8c8cb8", gain: 1.02, haze: .06, stars: .8, lamps: 1, fog: .004, expose: 1.14 },
  { at: 6, key: "#ffb896", power: 3.3, shade: .62, soft: 5.5, sky: "#c0a8e8", earth: "#5a4058", fill: 0.9, rim: "#a8b8ff", edge: 1.1, top: "#2c3a78", mid: "#8a6aa8", low: "#ffb08c", glow: "#ffd2a0", day: .92, far: "#e0b4c0", gain: 1.3, haze: 0.16, stars: .16, lamps: .62, fog: 0.008, expose: 1.1 },
  { at: 8, key: "#ffe2be", power: 3.9, shade: .74, soft: 3.4, sky: "#b8d2ff", earth: "#7a6a58", fill: 1.15, rim: "#c8dcff", edge: .8, top: "#1a58b8", mid: "#5c9ee2", low: "#ffd8ae", glow: "#fff0d0", day: 1, far: "#f0e2dc", gain: 1.6, haze: 0.12, stars: 0, lamps: .16, fog: .006, expose: 1.04 },
  { at: 12, key: "#fff6e6", power: 4.3, shade: .82, soft: 2.2, sky: "#c2dcff", earth: "#8a7c62", fill: 1.25, rim: "#dcebff", edge: .7, top: "#0c4ec0", mid: "#3a8ee8", low: "#a4d6f8", glow: "#dcf0ff", day: 1, far: "#f4f4f6", gain: 1.78, haze: 0.09, stars: 0, lamps: .08, fog: .002, expose: 1 },
  { at: 16, key: "#ffe6b8", power: 4.1, shade: .8, soft: 2.8, sky: "#c0d4fa", earth: "#8e7452", fill: 1.2, rim: "#e0e4ff", edge: .75, top: "#1850b0", mid: "#5a98da", low: "#ffd49a", glow: "#ffeac0", day: 1, far: "#f6e6d0", gain: 1.66, haze: 0.1, stars: 0, lamps: .14, fog: .003, expose: 1.02 },
  { at: 18.5, key: "#ff9a56", power: 4.2, shade: .68, soft: 5, sky: "#d8a0c8", earth: "#6e4048", fill: 0.95, rim: "#ff9ac0", edge: 1.2, top: "#2a2c6c", mid: "#a8508c", low: "#ff8a4c", glow: "#ffc266", day: .96, far: "#f4b4a0", gain: 1.28, haze: 0.13, stars: .06, lamps: .6, fog: 0.006, expose: 1.08 },
  { at: 20, key: "#9aa4ee", power: 1.35, shade: .6, soft: 5, sky: "#8c86e0", earth: "#3e2a58", fill: .42, rim: "#d08ad0", edge: 1.3, top: "#0c1238", mid: "#30285e", low: "#7a4474", glow: "#e07a80", day: .6, far: "#9a86b4", gain: 1.04, haze: 0.07, stars: .55, lamps: .95, fog: .006, expose: 1.12 },
  { at: 21.6, key: "#b4c6ff", power: 1.6, shade: .78, soft: 3.2, sky: "#8a9cff", earth: "#2c2458", fill: .33, rim: "#9ab8ff", edge: 1.5, top: "#030612", mid: "#0a1230", low: "#1a2a52", glow: "#5a6ac8", day: .08, far: "#8a90b4", gain: 1, haze: .02, stars: 1, lamps: 1, fog: .001, expose: 1.14 },
];
/** What the weather does to all of that. `sun` is how much gets through, `grey` how far colours go flat and cool. */
export const WEATHER: Record<string, { sun: number; soft: number; grey: number; fog: number; haze: number; cloud: number }> = {
  clear: { sun: 1, soft: 0, grey: 0, fog: 0, haze: 0, cloud: .16 },
  overcast: { sun: .46, soft: 5, grey: .5, fog: .006, haze: .22, cloud: 1 },
  snow: { sun: .62, soft: 4, grey: .36, fog: .012, haze: .26, cloud: .72 },
  rain: { sun: .48, soft: 5, grey: .5, fog: .012, haze: .3, cloud: .92 },
  mist: { sun: .66, soft: 4.5, grey: .26, fog: .05, haze: .72, cloud: .5 },
  leaves: { sun: .94, soft: .6, grey: .05, fog: 0, haze: .03, cloud: .34 },
  petals: { sun: 1, soft: 0, grey: 0, fog: 0, haze: .03, cloud: .26 },
};
const line = (hex: string): Rgb => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as Rgb;
const COLOURS = ["key", "sky", "earth", "rim", "top", "mid", "low", "glow", "far"] as const;
const NUMBERS = ["power", "shade", "soft", "fill", "edge", "day", "gain", "haze", "stars", "lamps", "fog", "expose"] as const;
type Hue = (typeof COLOURS)[number];
type Num = (typeof NUMBERS)[number];
const TABLE = HOURS.map((r) => ({ at: r.at, c: Object.fromEntries(COLOURS.map((k) => [k, line(r[k])])) as Record<Hue, Rgb>, n: r }));
export type Light = Record<Hue, Rgb> & Record<Num, number> & {
  /** Which way the light comes from, and whether it's the sun. */
  from: Rgb; sun: boolean;
  /** Where the sun and the moon stand in the sky behind the island, and how much of each shows. */
  sunAt: Rgb; moonAt: Rgb; sunUp: number; moonUp: number;
  cloud: number;
};
export const newLight = (): Light => ({ ...(Object.fromEntries(COLOURS.map((k) => [k, [0, 0, 0]])) as unknown as Record<Hue, Rgb>), ...(Object.fromEntries(NUMBERS.map((k) => [k, 0])) as Record<Num, number>), from: [0, 1, 0], sun: true, sunAt: [0, 1, 0], moonAt: [0, 1, 0], sunUp: 0, moonUp: 0, cloud: 0 });
const ease = (k: number) => k * k * (3 - 2 * k);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const unit = (v: Rgb, x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); v[0] = x / l; v[1] = y / l; v[2] = z / l; };
/** Everything about the light at this hour, in this weather. Fills in `out` and hands it back, so nothing's made while it runs. */
export function lightAt(hour: number, weather: string, out: Light): Light {
  const h = wrap(hour);
  let i = TABLE.length - 1;
  while (i > 0 && TABLE[i].at > h) i -= 1;
  const [a, b] = [TABLE[i], TABLE[(i + 1) % TABLE.length]];
  const k = ease(clamp((h - a.at) / ((b.at || 24) - a.at)));
  for (const c of COLOURS) for (let j = 0; j < 3; j += 1) out[c][j] = a.c[c][j] + (b.c[c][j] - a.c[c][j]) * k;
  for (const n of NUMBERS) out[n] = a.n[n] + (b.n[n] - a.n[n]) * k;
  // The sun crosses from right to left between about six and seven, and the moon follows it round.
  const s = (h - 5.6) / 13.4;
  const m = (wrap(h - 18.6)) / 11.8;
  const up = Math.sin(clamp(s) * Math.PI);
  const night = Math.sin(clamp(m) * Math.PI);
  out.sun = h > 5.3 && h < 19.3;
  // Always a little in front, so faces are never in the dark.
  if (out.sun) unit(out.from, 6.4 - 12.8 * clamp(s), 1.9 + up * 9.4, 5.2); else unit(out.from, 5 - 10 * clamp(m), 6 + night * 4.6, 5.4);
  unit(out.sunAt, .74 - 1.48 * s, -.05 + up * .95, -.8);
  unit(out.moonAt, .8 - 1.5 * m, .08 + night * .44, -.78);
  out.sunUp = clamp((up + .02) * 12) * (s > -.02 && s < 1.02 ? 1 : 0);
  out.moonUp = clamp(night * 5) * clamp(1.15 - out.day * 1.1);
  const w = WEATHER[weather] ?? WEATHER.clear;
  // Between one light going and the other coming up there's a moment with neither, so nothing jumps.
  const gap = Math.min(1, Math.abs(h - 5.3) / 1.1, Math.abs(h - 19.3) / 1.1);
  out.power *= w.sun * (.25 + .75 * ease(clamp(gap)));
  out.shade *= 1 - (1 - w.sun) * .55;
  out.soft += w.soft;
  out.fog += w.fog;
  out.haze = clamp(out.haze + w.haze * (1 - out.haze));
  out.cloud = w.cloud;
  out.stars *= 1 - w.cloud * .85;
  out.sunUp *= 1 - w.cloud * .75;
  out.moonUp *= 1 - w.cloud * .6;
  out.lamps = clamp(out.lamps + (1 - w.sun) * .5 * out.day);
  if (w.grey) for (const c of ["key", "sky", "top", "mid", "low", "glow", "far"] as const) { const v = out[c]; const g = v[0] * .2126 + v[1] * .7152 + v[2] * .0722; v[0] += (g * .9 - v[0]) * w.grey; v[1] += (g * .98 - v[1]) * w.grey; v[2] += (g * 1.12 - v[2]) * w.grey; }
  return out;
}
/** "6:30 am", the way this person writes the time. */
export const clockFace = (hour: number, lang?: string) => new Date(2000, 0, 1, Math.floor(wrap(hour)), Math.floor((wrap(hour) % 1) * 60)).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
