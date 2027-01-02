import { moonAt, sunAt } from "../lib/home/stars";

/** The sky over a plan, at the hour it starts, wherever whoever's looking is. Colours from the top of it down to the ground. */
type Rgb = [number, number, number];
const hex = (h: string): Rgb => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
/** Hour, the top, the middle, low down, the hill at the back, the hill in front, and how many stars are out. */
type Key = [hour: number, top: Rgb, mid: Rgb, low: Rgb, far: Rgb, near: Rgb, stars: number];
const KEYS = ([
  [0, "060827", "141a52", "2c2f7a", "1a2058", "0c1236", 1], [4.5, "0a0c34", "2a2468", "5a3f86", "241f58", "100f35", 0.9], [6, "28307e", "a8607e", "f2a56e", "5c3a5e", "2b1d3c", 0.25],
  [7.5, "3d7fc8", "9cc4e6", "ffdca4", "5f8a72", "2b5147", 0], [12, "1e6fce", "4fa2ea", "a9dbff", "4f9a6a", "24603f", 0], [16.5, "2b78c8", "79b6e2", "ffe0a4", "5a8f5e", "2c583c", 0],
  [18.5, "33348a", "c45a80", "ffb060", "6a3c5c", "321c3c", 0.1], [20, "171a5a", "573486", "c65a80", "35285f", "171338", 0.6], [21.5, "0a0d3a", "241f68", "4d3b8e", "20235c", "0d1138", 1], [24, "060827", "141a52", "2c2f7a", "1a2058", "0c1236", 1],
] as [number, string, string, string, string, string, number][]).map(([h, a, b, c, d, e, s]): Key => [h, hex(a), hex(b), hex(c), hex(d), hex(e), s]);
export type Sky = { top: string; mid: string; low: string; far: string; near: string; stars: number; /** The sun's up, and not the moon. */ sun: boolean; /** Where it's got to, across and up, each from 0 to 1. */ x: number; y: number };
export function skyAt(hour: number): Sky {
  const i = Math.max(0, KEYS.findIndex((k, n) => n < KEYS.length - 1 && hour < KEYS[n + 1][0]));
  const [a, b] = [KEYS[i], KEYS[i + 1]];
  const t = Math.min(1, Math.max(0, (hour - a[0]) / (b[0] - a[0])));
  const mix = (n: 1 | 2 | 3 | 4 | 5) => `rgb(${a[n].map((v, k) => Math.round(v + (b[n][k] - v) * t)).join(" ")})`;
  const sun = hour >= 6 && hour < 19;
  const way = sun ? (hour - 6) / 13 : ((hour + 24 - 19) % 24) / 11;
  return { top: mix(1), mid: mix(2), low: mix(3), far: mix(4), near: mix(5), stars: a[6] + (b[6] - a[6]) * t, sun, x: way, y: Math.sin(Math.PI * way) };
}
/** How the moon'll look that night: 0 and 1 are new, and a half is full. */
export const phaseOn = (ms: number) => ((((moonAt(ms) - sunAt(ms)) % 360) + 360) % 360) / 360;
/** The dark part of it, as a shape in a circle 100 across. Before it's full the left's in the dark, and after that it's the right. */
export function shadowOf(phase: number): string {
  const k = Math.cos(2 * Math.PI * phase), dark = phase < 0.5 ? 0 : 1;
  // Down the edge that's dark, and back up the line between the two.
  return `M50 0A50 50 0 0 ${dark} 50 100A${Math.abs(50 * k).toFixed(2)} 50 0 0 ${(k > 0) === (dark === 1) ? 0 : 1} 50 0Z`;
}
