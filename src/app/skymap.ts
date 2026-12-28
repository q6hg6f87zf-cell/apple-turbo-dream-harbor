import { moonAt, sunAt } from "../lib/home/stars";

/** The real sky over a real place: every star you can see from a town, where it is right now. */
export type Heaven = { /** Six numbers a star: right ascension, declination, brightness (small is bright), warmth. */ s: number[]; c: { id: string; /** English, Spanish, French. */ n: [string, string, string]; r: number; l: number[][] }[] };
export type Spot = { lat: number; lon: number };
const R = Math.PI / 180;
/** How far the sky has turned over this spot, in radians. */
export const turned = (ms: number, lon: number) => (((280.46061837 + 360.98564736629 * (ms / 864e5 - 10957.5) + lon) % 360) + 360) % 360 * R;
/** Where to look for it: height above the ground, and the way round from north through east. Radians. */
export function lookFor(ra: number, dec: number, lst: number, lat: number): [alt: number, az: number] {
  const h = lst - ra * R, d = dec * R, p = lat * R;
  const alt = Math.asin(Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(h));
  return [alt, Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(h))];
}
/** From the zodiac's circle to the star chart's. */
const chartSpot = (lon: number, lat = 0): [number, number] => { const e = 23.4393 * R, l = lon * R, b = lat * R; return [Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) / R, Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) / R]; };
export const sunHeight = (ms: number, at: Spot) => { const [ra, dec] = chartSpot(sunAt(ms)); return lookFor(ra, dec, turned(ms, at.lon), at.lat)[0] / R; };
/** The moon, with how far round it is: 0 is new, 180 is full. */
export function moonOver(ms: number, at: Spot) {
  const lon = moonAt(ms);
  // Close enough for a picture: how far it strays above and below the sun's path.
  const F = (93.272095 + 483202.0175233 * ((ms / 864e5 - 10957.5) / 36525)) * R;
  const [ra, dec] = chartSpot(lon, 5.128 * Math.sin(F));
  const [alt, az] = lookFor(ra, dec, turned(ms, at.lon), at.lat);
  return { alt, az, phase: (((lon - sunAt(ms)) % 360) + 360) % 360 };
}
/** Now, if it's dark there. If it isn't, the first time it will be: that's the sky they'll get tonight. */
export function nightAt(ms: number, at: Spot): number {
  let best = ms, low = 99;
  for (let i = 0; i <= 144; i += 1) { const t = ms + i * 6e5; const h = sunHeight(t, at); if (h < -14) return t; if (h < low) { low = h; best = t; } }
  return best; // Midsummer up north never gets properly dark. This is as dark as it gets.
}
let kept: Promise<Heaven> | null = null;
export const heaven = () => (kept ??= import("./starmap.json").then((m) => m.default as unknown as Heaven).catch((e: unknown) => { kept = null; throw e; }));
