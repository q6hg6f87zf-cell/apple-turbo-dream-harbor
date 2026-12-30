import { inSlot } from "./goods";

/**
 * What somebody draws on their land with a finger. The browser and the server both read it, so what's saved is what's built.
 * A line is a kind and the points it goes through. `scene/lines.js` turns that into stones, boards, lights or running water.
 */
export type Line = { k: string; /** x, z, x, z, all the way along. */ p: number[]; /** Its colour, or nothing for how it comes. */ c?: string; /** Singing stones: which note each one plays, 0 to 7, one digit a stone. */ n?: string };
export const LINES = inSlot("line").map((g) => g.id.slice(5));
export const MAX_LINES = 12;
/** The most points kept for one, and the furthest all of them can go put together. A phone has to draw every board. */
export const MAX_POINTS = 48;
export const LONGEST = 90;
/** How far from the middle anything can be put. Past the edge of the ground on purpose: the scene knows where the edge really is. */
export const REACH = 7.5;
/** How far apart singing stones are, and how many a tune can have. */
export const STEP = 0.46;
export const MOST_NOTES = 64;
/** Do to do, and the colour each one is. */
export const NOTES = ["#ff4f5e", "#ff9340", "#ffd23f", "#5fd068", "#35c4c4", "#4a8cff", "#9a6bff", "#ff7ad0"];

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const paint = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "");
export const long = (p: number[]) => { let d = 0; for (let i = 2; i < p.length; i += 2) d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return d; };
/** Whether the two ends meet, so it goes round. */
export const loops = (p: number[]) => p.length >= 8 && Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 0.01;
/** How many singing stones fit along it. */
export const stonesOn = (p: number[]) => Math.min(MOST_NOTES, Math.max(2, Math.round(long(p) / STEP) + (loops(p) ? 0 : 1)));

/** Little tunes that sound right whichever way you go over them, for before anybody's written their own. */
const HUMS = ["02443120", "04276420", "42012442", "01243210", "47542012", "00224531"];
export const hum = (n: number, seed = 0) => { let out = ""; for (let i = 0; out.length < n; i += 1) out += HUMS[(seed + i * (1 + (seed % 3))) % HUMS.length]; return out.slice(0, n); };
/** A tune made to fit a line that's got longer or shorter. What was already written stays. */
export const fitTune = (tune: string, n: number) => (tune + hum(Math.max(0, n - tune.length), tune.length)).slice(0, n);

export function readLines(v: unknown): Line[] {
  const out: Line[] = [];
  let left = LONGEST;
  for (const raw of (Array.isArray(v) ? v : []).slice(0, MAX_LINES)) {
    const s = obj(raw);
    if (typeof s.k !== "string" || !LINES.includes(s.k) || !Array.isArray(s.p)) continue;
    const p: number[] = [];
    for (let i = 0; i + 1 < s.p.length && p.length < MAX_POINTS * 2; i += 2) {
      const [x, z] = [s.p[i], s.p[i + 1]];
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) continue;
      p.push(Math.round(Math.min(REACH, Math.max(-REACH, x)) * 100) / 100, Math.round(Math.min(REACH, Math.max(-12, z)) * 100) / 100);
    }
    const d = long(p);
    if (p.length < 4 || d < 0.3 || d > left) continue;
    left -= d;
    const c = paint(s.c);
    out.push({ k: s.k, p, ...(c && { c }), ...(s.k === "chime" && { n: fitTune(typeof s.n === "string" ? s.n.replace(/[^0-7]/g, "") : "", stonesOn(p)) }) });
  }
  return out;
}

/** What a finger drew, tidied up: the shakes taken out, as few points as it needs, and the ends joined if they nearly met. */
export function tidyLine(raw: number[]): number[] {
  let pts: [number, number][] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) { const l = pts.at(-1); if (!l || Math.hypot(raw[i] - l[0], raw[i + 1] - l[1]) > 0.09) pts.push([raw[i], raw[i + 1]]); }
  if (pts.length < 2) return [];
  for (let k = 0; k < 3; k += 1) pts = pts.map((q, i) => (i === 0 || i === pts.length - 1 ? q : [(pts[i - 1][0] + 2 * q[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * q[1] + pts[i + 1][1]) / 4]));
  const whole = long(pts.flat());
  const shut = whole > 3.2 && Math.hypot(pts[0][0] - pts.at(-1)![0], pts[0][1] - pts.at(-1)![1]) < Math.min(1.1, whole * 0.16);
  const cut = (a: number, b: number, off: number, keep: Set<number>) => {
    let far = 0, at = -1;
    const [x0, z0] = pts[a], [x1, z1] = pts[b], l = Math.hypot(x1 - x0, z1 - z0) || 1e-6;
    for (let i = a + 1; i < b; i += 1) { const d = Math.abs((pts[i][0] - x0) * (z1 - z0) - (pts[i][1] - z0) * (x1 - x0)) / l; if (d > far) { far = d; at = i; } }
    if (at < 0) return;
    // Long straights keep a few points as well, or the curve between them wanders.
    if (far > off || Math.hypot(x1 - x0, z1 - z0) > 1.4) { if (far <= off) at = (a + b) >> 1; if (at === a || at === b) return; keep.add(at); cut(a, at, off, keep); cut(at, b, off, keep); }
  };
  for (let off = 0.03; ; off *= 1.5) {
    const keep = new Set([0, pts.length - 1]);
    cut(0, pts.length - 1, off, keep);
    if (keep.size > MAX_POINTS - 1 && off < 3) continue;
    const out = [...keep].sort((a, b) => a - b).map((i) => pts[i]);
    if (shut) { if (Math.hypot(out[0][0] - out.at(-1)![0], out[0][1] - out.at(-1)![1]) < 0.45 && out.length > 3) out.pop(); out.push([...out[0]] as [number, number]); }
    return out.slice(0, MAX_POINTS).flat().map((n) => Math.round(n * 100) / 100);
  }
}
