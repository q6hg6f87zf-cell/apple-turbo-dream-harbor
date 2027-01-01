import { critter } from "../lib/home/goods";
import { TREES } from "../lib/home/garden";
import type { DiaryPage, Did, HereKind, Likeness } from "../lib/home/diary";
import { Hand, nearest, scrawl, wideOf, write, plain, type How, type Stroke, type Wax } from "./crayon";

/**
 * What Georgie draws, and how. He does everybody the way he sees them: himself a bit bigger than he is, his friends in the right
 * hat, and you as an enormous gold hand that comes down out of the sky, because that's what you are from where he's standing.
 * The gold crayon's the good one. He only uses it for you.
 */
type Pts = [number, number][];
type D = Record<string, unknown>;
export type Look = { paint: Wax; glow: Wax; trim: Wax; hat: string };
type Ctx = { me: Look; who(name: string): Look };
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const names = (d: D): string[] => [str(d.name), ...(Array.isArray(d.more) ? d.more.map(str) : [])].filter(Boolean);
export const lookOf = (l: Likeness | undefined, name = ""): Look => {
  if (l) return { paint: nearest(l[0]), glow: nearest(l[1], ["white", "black", "brown", "grey"]), trim: nearest(l[2]), hat: l[3] };
  let n = 5; for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return { paint: (["red", "blue", "green", "purple", "orange", "teal", "pink"] as const)[n % 7], glow: "sky", trim: "yellow", hat: "none" };
};
/** A line about as thick as something this size wants. */
const nib = (h: Hand, x: number) => ({ w: Math.min(1.5, Math.max(0.72, 0.5 + x * 0.36)) });

// ---- him ----
type Mood = "dots" | "happy" | "wide" | "sleep" | "dizzy" | "heart" | "wink";
type Him = { s: number; mood?: Mood; turn?: number; flip?: boolean; /** Where the end of his antenna's got to, from where he's stood. */ tip?: [number, number]; pack?: boolean; bare?: boolean; look?: "l" | "r" | "u" };
function him(h: Hand, x: number, y: number, l: Look, o: Him) {
  h.at(x, y, o.s, () => {
    const t = nib(h, o.s);
    const hat = o.bare ? "none" : l.hat;
    const root = hat === "none" || hat === "halo" || hat === "phones" ? 0.4 : -2.7;
    const [a, b] = o.tip ?? [root + h.r(-0.8, 0.8), hat === "none" ? -15.4 : -14.4];
    if (o.pack) { h.fill([[3, -9.4], [6.6, -9], [6.6, -4], [3, -4]], { c: "brown", w: 1.5 }); h.shape([[3, -9.4], [6.6, -9], [6.6, -4], [3, -4]], t); }
    // Wheel, then the rest of him.
    h.oval(0, -1.9, 1.9, 1.9, { ...t, p: 0.9 }); h.line([[-1.2, -1.9], [1.2, -1.9]], { w: t.w * 0.7 }); h.line([[0, -3], [0, -0.8]], { w: t.w * 0.7 });
    const body: Pts = [[-3.9, -9.6], [0, -10.1], [3.9, -9.6], [4.4, -6.8], [3.9, -4], [0, -3.7], [-3.9, -4], [-4.4, -6.8]];
    h.line([...body, body[0], [-2.8, -9.9]], t);
    const scr: Pts = [[-2.9, -8.8], [2.9, -8.9], [3, -5], [-2.9, -4.9]];
    // Round the screen, not over it.
    const dark = l.paint === "black";
    for (const q of [[[-4.2, -9.6], [4.1, -9.7], [4.1, -9], [-4.2, -8.9]], [[-4.3, -8.9], [-3, -8.9], [-3, -4.8], [-4.2, -4.8]], [[3, -9], [4.3, -9], [4.2, -4.8], [3, -4.9]], [[-3.9, -4.9], [3.9, -4.9], [3.6, -3.9], [-3.6, -3.9]]] as Pts[]) h.fill(q, { c: dark ? "brown" : l.paint, w: 1.35, p: dark ? 0.5 : 0.66, gap: 0.8, out: 0.1 });
    h.shape(scr, { ...t, w: t.w * 0.85 });
    h.fill(scr, { c: "black", w: 1.3, p: 0.9, gap: 0.66, out: 0 });
    const e: How = { c: l.glow, over: true, p: 1, w: Math.max(1.05, t.w * 1.3), wob: 0.25 };
    const dx = o.look === "l" ? -0.6 : o.look === "r" ? 0.6 : 0;
    const dy = o.look === "u" ? -0.6 : 0;
    const m = o.mood ?? "dots";
    for (const s of [-1, 1]) {
      const [p, q] = [s * 1.4 + dx, -7 + dy];
      if (m === "happy" || (m === "wink" && s > 0)) h.line([[p - 0.95, q + 0.6], [p, q - 0.75], [p + 0.95, q + 0.6]], e);
      else if (m === "sleep") h.line([[p - 0.7, q], [p, q + 0.35], [p + 0.7, q]], e);
      else if (m === "dizzy") { h.line([[p - 0.6, q - 0.6], [p + 0.6, q + 0.6]], e); h.line([[p + 0.6, q - 0.6], [p - 0.6, q + 0.6]], e); }
      else if (m === "heart") h.line([[p, q + 0.8], [p - 0.8, q - 0.2], [p - 0.4, q - 0.8], [p, q - 0.2], [p + 0.4, q - 0.8], [p + 0.8, q - 0.2], [p, q + 0.8]], { ...e, c: "pink" });
      else if (m === "wide") h.oval(p, q, 0.85, 1.05, e);
      else h.line([[p, q - 0.7], [p + 0.05, q + 0.7]], { ...e, w: e.w! * 1.4 });
    }
    if (m !== "sleep") for (const s of [-1, 1]) h.dot(s * 2.1 + dx * 0.6, -5.7, { c: "pink", over: true, p: 0.9, w: Math.max(0.9, t.w) });
    // His antenna, and whatever's going on up top.
    h.line([[root, -9.9], [root + (a - root) * 0.35 + (o.tip ? 0.7 : 0.4), -9.9 + (b + 9.9) * 0.55], [a, b]], { c: "grey", w: t.w * 0.95, p: 0.95 });
    h.line(h.ring(a, b, 0.72, 0.72, 7).concat([[a, b]]), { c: "yellow", w: t.w * 1.25, p: 0.95 }); h.oval(a, b, 0.95, 0.95, { w: t.w * 0.62 });
    lid(h, hat, t);
  }, o.turn ?? 0, o.flip);
}
function lid(h: Hand, hat: string, t: { w: number }) {
  const cone = (c: Wax, tall: number) => { const p: Pts = [[-2.6, -9.9], [0.4, -9.9 - tall], [3.1, -9.9]]; h.shape(p, t); h.fill(p, { c, w: 1.3, p: 0.6 }); };
  const dome = (c: Wax, tall = 3.4, wide = 3.7): Pts => { const p: Pts = [[-wide, -9.7], [-wide * 0.86, -9.7 - tall * 0.7], [0, -9.7 - tall], [wide * 0.86, -9.7 - tall * 0.7], [wide, -9.7]]; h.line([...p, p[0]], t); h.fill(p, { c, w: 1.4, p: 0.6 }); return p; };
  switch (hat) {
    case "cowboy": h.line([[-5.6, -10.8], [-3, -9.8], [0, -9.6], [3, -9.8], [5.6, -10.9]], { c: "brown", w: t.w * 1.4, p: 0.9 }); { const p: Pts = [[-2.7, -10], [-2.2, -13], [-0.8, -13.5], [0, -12.9], [0.9, -13.5], [2.3, -13], [2.8, -10]]; h.line([...p, p[0]], t); h.fill(p, { c: "brown", w: 1.4, p: 0.62 }); } break;
    case "party": cone("pink", 5); h.line([[-1.6, -11.5], [2, -12]], { c: "blue", ...t }); h.dot(0.4, -15.2, { c: "yellow", w: t.w * 2 }); break;
    case "wizard": cone("purple", 6.6); h.line([[-5, -9.6], [5, -9.7]], { c: "purple", w: t.w * 1.4 }); star(h, 0.4, -12, 0.9, { c: "yellow", over: true, w: t.w * 0.8 }); break;
    case "toque": case "beanie": case "ushanka": case "chef": case "miner": dome(hat === "chef" ? "grey" : hat === "miner" ? "yellow" : hat === "ushanka" ? "brown" : "red"); if (hat === "toque") h.dot(0, -13.6, { c: "red", w: t.w * 2.4, p: 1 }); if (hat === "toque" || hat === "ushanka") h.line([[-4, -9.8], [4, -9.9]], { c: hat === "toque" ? "sky" : "black", w: t.w * 1.8, p: 0.9 }); if (hat === "beanie") h.line([[2, -9.7], [6, -9.5]], { c: "red", w: t.w * 1.6, p: 0.95 }); if (hat === "ushanka") for (const s of [-1, 1]) h.line([[s * 4.1, -9.6], [s * 4.7, -6.6]], { c: "brown", w: t.w * 2.2, p: 0.9 }); if (hat === "miner") h.oval(0, -10.8, 1, 1, { c: "orange", ...t }); break;
    case "santa": { const p: Pts = [[-3.5, -9.8], [-1.6, -13.6], [2.6, -13.8], [5, -11], [3.4, -12], [3.5, -9.8]]; h.line([...p, p[0]], t); h.fill(p, { c: "red", w: 1.4, p: 0.66 }); h.dot(5.3, -10.6, { c: "grey", w: t.w * 2.2 }); } break;
    case "tophat": { const p: Pts = [[-2.7, -10], [-2.5, -14.4], [2.6, -14.4], [2.7, -10]]; h.shape(p, t); h.fill(p, { c: "black", w: 1.4, p: 0.7 }); h.line([[-4.6, -9.8], [4.7, -9.9]], { w: t.w * 1.6, p: 0.95 }); } break;
    case "crown": { const p: Pts = [[-3.2, -9.9], [-3.6, -13], [-1.7, -11.4], [0, -13.7], [1.8, -11.4], [3.7, -13], [3.2, -9.9]]; h.shape(p, { c: "orange", ...t }); h.fill(p, { c: "yellow", w: 1.3, p: 0.8 }); } break;
    case "halo": h.oval(0, -12, 3.3, 0.9, { c: "yellow", w: t.w * 1.4, p: 0.95 }); break;
    case "antlers": for (const s of [-1, 1]) { h.line([[s * 1.4, -9.9], [s * 3.4, -12], [s * 5.4, -12.4], [s * 6.2, -14.6]], { c: "brown", w: t.w * 1.5, p: 0.95 }); h.line([[s * 3.4, -12], [s * 3.8, -14.4]], { c: "brown", w: t.w * 1.3, p: 0.95 }); } break;
    case "propeller": dome("blue"); h.line([[0, -13], [0, -14.6]], t); h.line([[-3, -14.4], [0, -14.8], [3, -15.2]], { c: "red", w: t.w * 1.7, p: 0.95 }); break;
    case "flowers": [-3.2, -1.6, 0, 1.6, 3.2].forEach((q, i) => h.oval(q, -10.4 - (2 - Math.abs(i - 2)) * 0.2, 0.75, 0.75, { c: (["pink", "yellow", "purple", "yellow", "pink"] as const)[i], w: t.w * 1.2 })); break;
    case "pirate": { const p: Pts = [[-4.8, -9.8], [-2.6, -12.8], [0, -13.6], [2.6, -12.8], [4.8, -9.8], [0, -10.6]]; h.line([...p, p[0]], t); h.fill(p, { c: "black", w: 1.4, p: 0.7 }); } break;
    case "frog": dome("green", 3); for (const s of [-1, 1]) h.oval(s * 2.1, -12.8, 1, 1, { c: "green", w: t.w * 1.3 }); break;
    case "astro": h.oval(0, -7, 6, 5.6, { c: "sky", w: t.w * 1.2 }); break;
    case "fox": for (const s of [-1, 1]) { const p: Pts = [[s * 3.6, -9.6], [s * 3, -12.8], [s * 1, -10]]; h.shape(p, t); h.fill(p, { c: "orange", w: 1.1, p: 0.7 }); } break;
    case "phones": h.line([[-4.6, -7.4], [-4.4, -11], [0, -12.2], [4.4, -11], [4.6, -7.4]], { c: "black", w: t.w * 1.3 }); for (const s of [-1, 1]) h.oval(s * 4.6, -7, 0.9, 1.4, { c: "red", w: t.w * 1.4 }); break;
    default: break;
  }
}

// ---- you ----
const PALM: Pts = [[-2.6, 5.4], [-3, 1.6], [-5.5, -1.2], [-6.2, -2.6], [-5.1, -3.2], [-3.1, -0.9], [-2.9, -2.2], [-3.4, -6.5], [-2.5, -7.4], [-1.6, -6.6], [-1.2, -2.6], [-0.8, -2.7], [-0.7, -7.9], [0.2, -8.8], [1.1, -7.9], [1, -2.7], [1.4, -2.5], [2.1, -6.9], [3, -7.5], [3.6, -6.6], [2.8, -1.9], [3.2, -1.5], [4.6, -4.7], [5.5, -4.9], [5.8, -3.9], [4.2, 0.7], [3.4, 3.2], [2.9, 5.4]];
/** Upright by default, and he always gives you a face. `turn` it to have you reach down from the top. */
function you(h: Hand, x: number, y: number, s: number, turn = 0, flip = false, over = false) {
  h.at(x, y, s, () => {
    const t = nib(h, s * 0.9);
    if (over) h.fill(PALM, { c: "yellow", w: 2, p: 0.9, ang: 0.4, over, gap: 1.1 });
    h.line(PALM, { c: "gold", w: t.w * 1.25, p: 0.95, over });
    h.fill(PALM, { c: "gold", w: 1.9, p: 0.5, ang: 0.9 });
    h.fill([[-2.4, -0.8], [3, -0.8], [3.2, 4], [-2.4, 4.4]], { c: "yellow", w: 1.8, p: 0.3, ang: -0.6 });
    // The right way up, whichever way you've come in.
    h.at(0.3, 1.1, 1, () => { for (const q of [-1, 1]) h.line([[q * 1.15, -0.7], [q * 1.15 + 0.05, 0.1]], { w: t.w * 1.3, p: 0.95 }); h.line([[-1.5, 1], [-0.6, 1.9], [0.7, 1.9], [1.6, 0.9]], { w: t.w, p: 0.95 }); }, -turn);
  }, turn, flip);
}

// ---- bits and pieces ----
function star(h: Hand, x: number, y: number, r: number, o: How = {}) { const p: Pts = Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * ((4 * Math.PI) / 5); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }); h.line(p, { c: "yellow", p: 0.95, ...o }, true); }
function heart(h: Hand, x: number, y: number, r: number, o: How & { full?: boolean } = {}) { const p: Pts = [[x, y + r], [x - r * 0.95, y - r * 0.1], [x - r * 0.75, y - r * 0.85], [x - r * 0.2, y - r * 0.75], [x, y - r * 0.25], [x + r * 0.25, y - r * 0.8], [x + r * 0.8, y - r * 0.8], [x + r * 0.95, y - r * 0.05], [x + r * 0.1, y + r]]; h.line(p, { c: "red", p: 0.95, ...o }); if (o.full !== false && r > 1.6) h.fill(p, { c: o.c ?? "red", w: 1.4, p: 0.55 }); }
const note = (h: Hand, x: number, y: number, s: number, o: How = {}) => h.at(x, y, s, () => { h.oval(-0.7, 0, 0.8, 0.6, { w: 1.4, p: 0.95, ...o }); h.line([[0, 0], [0.1, -3.4], [1.6, -2.7]], { w: 1.1, p: 0.95, ...o }, true); });
const zed = (h: Hand, x: number, y: number, s: number) => write(h, "Z", x, y, s, { c: "blue" });
const zoom = (h: Hand, x: number, y: number, long: number, n = 3, turn = 0) => h.at(x, y, 1, () => { for (let i = 0; i < n; i += 1) h.line([[-long * h.r(0.7, 1), i * 2.6 - n * 1.3], [0, i * 2.6 - n * 1.3 + h.r(-0.3, 0.3)]], { c: "grey", w: 1, p: 0.75 }); }, turn);
function pops(h: Hand, x: number, y: number, r: number, n = 7, c: Wax = "yellow", o: How = {}) { for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2 + h.r(-0.1, 0.1); h.line([[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * r * h.r(1.35, 1.6), y + Math.sin(a) * r * h.r(1.35, 1.6)]], { c, w: 1.2, p: 0.9, ...o }); } }
const dust = (h: Hand, x: number, y: number, rx: number, ry: number, n: number) => { for (let i = 0; i < n; i += 1) h.dot(x + h.r(-rx, rx), y + h.r(-ry, ry), { c: i % 4 ? "yellow" : "gold", w: h.r(0.9, 1.8), p: 0.95 }); };
/** Every kid's sky: a strip along the top, and something in the corner. */
function sky(h: Hand, night: boolean, right = h.roll() < 0.5, moon = true) {
  const X = (x: number) => (right ? 100 - x : x);
  if (night) {
    h.fill([[4, 3], [96, 3], [96, 11], [70, 13], [40, 11], [4, 13]], { c: "blue", w: 2.6, p: 0.42, ang: 0.08, out: 1.4 });
    h.fill([[4, 3], [96, 3], [96, 7], [4, 7]], { c: "purple", w: 2.4, p: 0.3, ang: -0.06 });
    if (!moon) { for (let i = 0; i < 5; i += 1) star(h, X(48 + i * 11 + h.r(-3, 3)), 19 + h.r(-2, 16), h.r(1.5, 2.6), { w: 0.95 }); return; }
    const [x, y] = [X(17), 23];
    const m: Pts = [[x - 1, y - 9], [x - 7.5, y - 5], [x - 8.6, y + 2], [x - 4, y + 8], [x + 3.6, y + 8], [x - 1.6, y + 3.6], [x - 3, y - 2]];
    h.line([...m, m[0]], { c: "orange", w: 1.2 }); h.fill(m, { c: "yellow", w: 1.7, p: 0.66 });
    for (let i = 0; i < 5; i += 1) star(h, X(36 + i * 12.5 + h.r(-3, 3)), 18 + h.r(-3, 7), h.r(1.5, 2.5), { w: 0.95 });
  } else {
    h.fill([[X(25), 3], [X(96), 3], [X(96), 9], [X(66), 11], [X(27), 9]], { c: "sky", w: 2.6, p: 0.42, ang: 0.08, out: 1.4 });
    // Round the corner of the page, the way everybody does it once.
    const arc: Pts = Array.from({ length: 9 }, (_, i) => { const a = -0.02 + (i / 8) * 1.6; return [X(3 + Math.cos(a) * 16), 3 + Math.sin(a) * 16]; });
    h.line(arc, { c: "orange", w: 1.5, p: 0.9 }); h.fill([[X(3), 3], ...arc], { c: "yellow", w: 2.2, p: 0.72, ang: right ? -0.75 : 0.75 });
    for (let i = 0; i < 6; i += 1) { const a = 0.36 + i * 0.235; const [q, w] = i % 2 ? [20, 25] : [20, 28.5]; h.line([[X(3 + Math.cos(a) * q), 3 + Math.sin(a) * q], [X(3 + Math.cos(a) * w), 3 + Math.sin(a) * w]], { c: i % 2 ? "orange" : "yellow", w: 1.6, p: 0.95 }); }
    cloud(h, X(h.r(50, 58)), 19, 1); if (h.roll() < 0.6) cloud(h, X(h.r(80, 86)), 24, 0.75);
  }
}
const cloud = (h: Hand, x: number, y: number, s: number) => h.at(x, y, s, () => h.line([[-8, 2.6], [-9.6, 0], [-7, -2.6], [-4, -1.8], [-2.4, -4.4], [2, -4.6], [3.6, -2], [7, -2.8], [9.2, -0.2], [7.6, 2.6], [0, 2.9], [-8.4, 2.6]], { c: "sky", w: 1.3, p: 0.85 }));
function ground(h: Hand, y = 87, c: Wax = "green", tufts = 7) {
  h.line([[4, y + h.r(-1, 1)], [28, y + h.r(-1.4, 1)], [54, y + h.r(-1, 1.4)], [78, y + h.r(-1.4, 1)], [96, y]], { c, w: 1.6, p: 0.95 });
  h.fill([[4, y + 1], [96, y + 1], [96, y + 7.5], [4, y + 7.5]], { c, w: 2.4, p: 0.44, ang: h.r(-0.1, 0.1), out: 1 });
  for (let i = 0; i < tufts; i += 1) { const x = h.r(7, 93); h.line([[x - 1.4, y - 2.4], [x, y], [x + 0.5, y - 3.2], [x + 1, y], [x + 2.6, y - 2]], { c, w: 1, p: 0.9 }, true); }
}
function flower(h: Hand, x: number, y: number, s: number, c: Wax, how = "round", mid: Wax = "yellow") {
  h.at(x, y, s, () => {
    h.line([[0, 0], [0.5, -4], [0, -8]], { c: "green", w: 1.3, p: 0.95 });
    for (const q of [-1, 1]) h.line([[0.2, -2.6], [q * 2.4, -4.6], [q * 0.6, -3.6], [0.3, -2.9]], { c: "green", w: 1.1 });
    if (how === "tall") { for (let i = 0; i < 7; i += 1) h.oval((i % 2 ? 1 : -1) * (1.9 - i * 0.22), -5 - i * 1.35, 1.1 - i * 0.07, 1, { c, w: 1.2, p: 0.8 }); return; }
    if (how === "bell") { for (const [a, b] of [[-2.4, -7.4], [0, -9.2], [2.4, -7.4]]) { const p: Pts = [[a - 1.3, b + 1.6], [a - 0.9, b - 1], [a, b - 1.6], [a + 0.9, b - 1], [a + 1.3, b + 1.6]]; h.shape(p, { c, w: 1 }); h.fill(p, { c, w: 1.1, p: 0.6 }); } return; }
    const n = how === "many" ? 11 : 6;
    for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2 + 0.3; const [p, q] = [Math.cos(a), Math.sin(a)]; h.line([[p * 0.9, -9.4 + q * 0.9], [p * 3 - q * 1.05, -9.4 + q * 3 + p * 1.05], [p * 4.1, -9.4 + q * 4.1], [p * 3 + q * 1.05, -9.4 + q * 3 - p * 1.05], [p * 0.9, -9.4 + q * 0.9]], { c, w: how === "many" ? 1.1 : 1.5, p: 0.88 }); }
    h.fill(h.ring(0, -9.4, 1.6, 1.6, 9), { c: mid, w: 1.2, p: 0.85 }); h.oval(0, -9.4, 1.6, 1.6, { c: mid === "yellow" ? "orange" : "black", w: 0.95 });
  });
}
const BLOOM: Record<string, [Wax, string, Wax?]> = { fireweed: ["pink", "tall"], daisy: ["yellow", "many", "orange"], poppy: ["orange", "round"], rose: ["pink", "round"], bluebell: ["blue", "bell"], moonflower: ["sky", "round"], lavender: ["purple", "tall"], iris: ["purple", "round"], bramble: ["purple", "round"], peony: ["pink", "many"], lily: ["red", "round"], strawberry: ["red", "round"], sunflower: ["yellow", "many", "brown"], raspberry: ["red", "round"], blueberry: ["blue", "round"], foxglove: ["purple", "tall"], hydrangea: ["blue", "many"], blackdahlia: ["red", "many", "black"], tulip: ["green", "bell"], dahlia: ["orange", "many", "brown"], desert: ["peach", "many"], lantern: ["teal", "bell"], orchid: ["purple", "round"], comet: ["purple", "round", "orange"], cherry: ["pink", "round"], apple: ["red", "round"], lemon: ["yellow", "round"], orange: ["orange", "round"], maple: ["red", "round"], magnolia: ["pink", "round"], wisteria: ["purple", "round"], moon: ["sky", "round"] };
const FRUIT: Record<string, Wax> = { bramble: "purple", strawberry: "red", raspberry: "pink", blueberry: "blue", apple: "red", lemon: "yellow", orange: "orange" };
function tree(h: Hand, x: number, y: number, s: number, c: Wax = "green", dots?: Wax) {
  h.at(x, y, s, () => {
    const t: Pts = [[-1.8, 0], [-1.2, -9], [1.3, -9], [2, 0]];
    h.shape(t, { w: 1.2 }); h.fill(t, { c: "brown", w: 1.5, p: 0.62 });
    const p: Pts = [[-3, -8.4], [-8, -9.6], [-9.6, -14], [-6.6, -18.4], [-1.6, -21], [4.4, -19.8], [8.6, -16], [8.8, -11.4], [4.6, -8.6]];
    h.line([...p, p[0]], { c, w: 1.5, p: 0.9 }); h.fill(p, { c, w: 2.2, p: 0.5 });
    if (dots) for (const [a, b] of [[-5, -12], [-1.4, -16.4], [3.6, -13], [5.6, -17], [-0.4, -11]]) h.line(h.ring(a, b, 0.7, 0.7, 7), { c: dots, w: 1.7, p: 1 });
  });
}
const pine = (h: Hand, x: number, y: number, s: number) => h.at(x, y, s, () => { h.line([[0, 0], [0, -4]], { c: "brown", w: 2.2, p: 0.95 }); const p: Pts = [[-5, -3.6], [-1.8, -8], [-3.8, -8.2], [-1.2, -12.4], [-2.6, -12.6], [0.2, -18], [2.8, -12.4], [1.4, -12.4], [4, -8], [2, -8], [5.2, -3.6]]; h.shape(p, { c: "green", w: 1.2 }); h.fill(p, { c: "green", w: 1.7, p: 0.58 }); });
function house(h: Hand, x: number, y: number, s: number, c: Wax, roof: Wax) {
  h.at(x, y, s, () => {
    const w: Pts = [[-8, 0], [-8, -10], [8, -10], [8, 0]];
    h.shape(w, { w: 1.3 }); h.fill(w, { c, w: 1.9, p: 0.46 });
    const r: Pts = [[-10, -9.8], [0, -18], [10, -9.8]];
    h.shape(r, { w: 1.3 }); h.fill(r, { c: roof, w: 1.9, p: 0.6 });
    const d: Pts = [[-1.8, 0], [-1.8, -6], [2, -6], [2, 0]];
    h.shape(d, { w: 1.1 }); h.fill(d, { c: "brown", w: 1.5, p: 0.7 }); h.dot(1.2, -2.8, { c: "yellow", over: true, w: 1.3, p: 1 });
    for (const q of [-5, 5]) { const n: Pts = [[q - 1.7, -7.8], [q + 1.7, -7.8], [q + 1.7, -4.4], [q - 1.7, -4.4]]; h.shape(n, { w: 1 }); h.fill(n, { c: "yellow", w: 1.4, p: 0.7 }); h.line([[q, -7.8], [q, -4.4]], { w: 0.8 }); h.line([[q - 1.7, -6.1], [q + 1.7, -6.1]], { w: 0.8 }); }
  });
}
function phone(h: Hand, x: number, y: number, s: number, o: { turn?: number; c?: Wax; apps?: boolean; live?: boolean } = {}) {
  h.at(x, y, s, () => {
    const p: Pts = [[-4.4, -8.6], [-3.6, -9.6], [3.6, -9.6], [4.5, -8.6], [4.5, 8.6], [3.6, 9.6], [-3.6, 9.6], [-4.5, 8.6]];
    h.shape(p, { w: 1.35, p: 0.9 }); h.shape([[-3.4, -7.6], [3.5, -7.6], [3.5, 7.4], [-3.4, 7.4]], { w: 0.85 });
    h.fill([[-3.4, -7.6], [3.5, -7.6], [3.5, 7.4], [-3.4, 7.4]], { c: o.c ?? "sky", w: 1.7, p: 0.32, out: 0 });
    if (o.apps) (["red", "yellow", "green", "blue", "orange", "purple"] as const).forEach((c, i) => { const [a, b] = [-2 + (i % 2) * 4, -5 + Math.floor(i / 2) * 3.6]; h.fill([[a - 1, b - 1], [a + 1, b - 1], [a + 1, b + 1], [a - 1, b + 1]], { c, w: 1.2, p: 0.85, out: 0 }); });
    if (o.live) { h.line(h.ring(0, -3.4, 1.4, 1.4, 9).concat([[0, -3.4]]), { c: "red", w: 1.8, p: 1 }); heart(h, -1.4, 2.4, 1.1, { w: 0.9, full: false }); heart(h, 1.4, 0.8, 0.9, { w: 0.9, full: false }); }
  }, o.turn ?? 0);
}

// ---- the critters ----
/** Ears, tail, colours and what sort of a thing it is. */
const KIN: Record<string, [ears: string, tail: string, a: Wax, b: Wax, body: string]> = {
  "alley-fox": ["point", "brush", "orange", "peach", "beast"], "northern-lights-fox": ["point", "brush", "teal", "purple", "beast"], "black-wolf": ["point", "brush", "black", "grey", "beast"], "lynx-kit": ["tuft", "stub", "peach", "brown", "beast"], "porch-cat": ["point", "thin", "grey", "peach", "beast"],
  "snowshoe-hare": ["long", "puff", "grey", "pink", "sit"], "bone-hare": ["long", "puff", "sky", "blue", "sit"], "field-mouse": ["round", "thin", "brown", "pink", "sit"], "creek-otter": ["nub", "paddle", "brown", "peach", "beast"], "river-otter": ["nub", "paddle", "brown", "peach", "sit"], "pine-marten": ["round", "brush", "brown", "yellow", "beast"], wolverine: ["nub", "brush", "brown", "peach", "beast"], porcupine: ["nub", "quills", "brown", "grey", "beast"],
  beaver: ["nub", "paddle", "brown", "peach", "beast"], platypus: ["", "paddle", "brown", "black", "beast"], reindeer: ["antler", "puff", "brown", "grey", "beast"], "mountain-lion": ["round", "thin", "orange", "peach", "beast"],
  "bull-moose": ["antler", "stub", "brown", "peach", "beast"], "ridge-goat": ["horn", "stub", "grey", "black", "beast"],
  "static-raven": ["crest", "", "black", "purple", "bird"], "whiskey-jack": ["crest", "", "grey", "sky", "bird"], "great-horned-owl": ["tuft", "", "brown", "peach", "owl"], "snowy-owl": ["", "", "sky", "grey", "owl"],
  ladybug: ["feeler", "", "red", "black", "shell"], "stag-beetle": ["pincer", "", "brown", "orange", "shell"], "tiger-beetle": ["pincer", "", "green", "yellow", "shell"], "porch-spider": ["", "", "purple", "black", "spider"], bumblebee: ["feeler", "", "yellow", "black", "bee"], "lantern-bug": ["feeler", "", "brown", "yellow", "lamp"], "creek-dragonfly": ["", "", "teal", "sky", "dragon"], "aurora-moth": ["feeler", "", "teal", "purple", "moth"],
  "creek-minnow": ["", "", "sky", "blue", "fish"], "moon-jelly": ["", "", "purple", "pink", "jelly"], "little-moon": ["", "", "yellow", "orange", "moon"], "antenna-wisp": ["", "", "teal", "sky", "wisp"],
};
function face(h: Hand, x: number, y: number, k: number, w: number, o: { c?: Wax; over?: boolean } = {}) { for (const s of [-1, 1]) h.dot(x + s * k, y, { w: w * 1.5, p: 1, ...o }); h.line([[x - k * 0.7, y + k * 0.9], [x, y + k * 1.35], [x + k * 0.7, y + k * 0.9]], { w: w * 0.9, p: 0.95, ...o }); }
/** Any of them, stood there looking at you. About 9 high when `s` is 1. */
function beastie(h: Hand, id: string, x: number, y: number, s: number, flip = false) {
  const [e, tl, a, b, body] = KIN[id] ?? KIN["alley-fox"];
  h.at(x, y, s, () => {
    const t = nib(h, s);
    const F = (p: Pts, c: Wax, q = 0.62) => { h.line([...p, p[0]], t); h.fill(p, { c, w: 1.4, p: q }); };
    const ears = (cx: number, cy: number, k: number) => {
      for (const q of [-1, 1]) {
        const X = (v: number) => cx + q * v * k; const Y = (v: number) => cy - v * k;
        if (e === "point" || e === "tuft") { const p: Pts = [[X(2.2), Y(1)], [X(2.1), Y(3.8)], [X(0.5), Y(2.1)]]; h.shape(p, t); h.fill(p, { c: a, w: 1.1, p: 0.7 }); if (e === "tuft") h.line([[X(2.1), Y(3.8)], [X(2.5), Y(4.9)]], { w: t.w }); }
        else if (e === "long") { h.oval(X(0.95), Y(4.6), 0.75 * k, 2.6 * k, t); h.line([[X(0.95), Y(3)], [X(1), Y(6)]], { c: b, w: 1.3, p: 0.8 }); }
        else if (e === "round" || e === "nub") h.oval(X(1.9), Y(2.1), (e === "round" ? 1.2 : 0.75) * k, (e === "round" ? 1.2 : 0.75) * k, { ...t, c: e === "round" ? "black" : "black" });
        else if (e === "antler") { h.line([[X(0.9), Y(2)], [X(2.6), Y(3.9)], [X(4.6), Y(4.2)], [X(5.4), Y(6)]], { c: "brown", w: t.w * 1.6, p: 0.95 }); h.line([[X(2.6), Y(3.9)], [X(3), Y(6)]], { c: "brown", w: t.w * 1.4, p: 0.95 }); }
        else if (e === "horn") h.line([[X(0.7), Y(2.1)], [X(1.2), Y(4.6)], [X(2.6), Y(5.4)]], { c: "black", w: t.w * 1.6, p: 0.9 });
        else if (e === "feeler") { h.line([[X(0.5), Y(1.9)], [X(1.2), Y(3.6)], [X(2), Y(4)]], { w: t.w * 0.8 }); h.dot(X(2), Y(4), { w: t.w * 1.6 }); }
        else if (e === "pincer") h.line([[X(0.9), Y(1.6)], [X(2.2), Y(3)], [X(1.6), Y(4.6)], [X(0.3), Y(4.5)]], { c: a, w: t.w * 1.4, p: 0.95 });
        else if (e === "crest" && q > 0) for (const v of [-0.6, 0.2, 1]) h.line([[cx + v * k * 0.5, Y(2.1)], [cx + v * k * 1.5 + 0.5, Y(3.9)]], { w: t.w });
      }
    };
    const tail = (tx: number, ty: number) => {
      if (tl === "brush") { const p: Pts = [[tx, ty], [tx + 2.4, ty - 1], [tx + 4, ty - 4], [tx + 3.4, ty - 6], [tx + 1.6, ty - 4.2], [tx - 0.2, ty - 1.6]]; F(p, a); h.fill([[tx + 2.8, ty - 3.8], [tx + 4, ty - 4], [tx + 3.4, ty - 6], [tx + 2.2, ty - 5]], { c: b, w: 1.2, p: 0.8 }); }
      else if (tl === "thin") h.line([[tx, ty], [tx + 2.6, ty - 0.4], [tx + 3.4, ty - 3], [tx + 5, ty - 4]], { c: a, w: t.w * 1.3, p: 0.95 });
      else if (tl === "puff") { h.oval(tx + 0.8, ty + 0.4, 1.2, 1.2, t); }
      else if (tl === "stub") h.line([[tx, ty], [tx + 1.6, ty - 1.2]], { c: a, w: t.w * 2, p: 0.95 });
      else if (tl === "paddle") h.line([[tx, ty], [tx + 2.6, ty + 1], [tx + 5, ty + 0.6]], { c: a, w: t.w * 2.2, p: 0.95 });
      else if (tl === "quills") for (let i = 0; i < 13; i += 1) { const u = i / 12; const [p, q] = [-2.6 + u * 7, -5.6 - Math.sin(u * 2.7) * 1.2]; h.line([[p, q + 0.8], [p + 1 + u * 1.6, q - 2.6 + u * 1.6]], { c: i % 2 ? "black" : a, w: t.w, p: 0.9 }); }
    };
    if (body === "beast") {
      for (const q of [-2.7, -1.2, 1.8, 3.2]) h.line([[q, -2.4], [q + 0.1, 0]], { c: a, w: t.w * 1.9, p: 0.95 });
      const p: Pts = [[-3.4, -5.6], [0, -6.4], [3.6, -5.6], [4.4, -3.6], [2.6, -2], [-2.4, -2], [-3.6, -3.4]];
      tail(3.9, -4.4); F(p, a);
      const f = h.ring(-3.7, -7.2, 2.5, 2.2, 12); h.oval(-3.7, -7.2, 2.6, 2.3, t); h.fill(f, { c: a, w: 1.3, p: 0.6 }); ears(-3.7, -7.2, 1); face(h, -3.8, -7.4, 0.95, t.w);
      if (id === "bull-moose") h.oval(-3.8, -5.9, 1.9, 1.2, { c: "brown", w: t.w * 1.2 }); if (id === "ridge-goat") h.line([[-4.2, -5.1], [-3.8, -3.4], [-3.3, -5]], { w: t.w });
      if (id === "platypus") { const p2: Pts = [[-5.2, -6.6], [-7.6, -6.3], [-7.7, -5.4], [-5, -5.3]]; h.shape(p2, t); h.fill(p2, { c: "black", w: 1.1, p: 0.6 }); } if (id === "beaver") for (const q of [-4.05, -3.45]) h.shape([[q - 0.28, -5.9], [q + 0.28, -5.9], [q + 0.26, -4.9], [q - 0.26, -4.9]], { c: "orange", w: t.w * 0.8 }); if (id === "reindeer") h.line([[-5.3, -5.3], [-4.6, -3.4], [-3.7, -4.6], [-3.1, -3.2], [-2.4, -5]], { c: "grey", w: t.w * 1.3 }); if (id === "mountain-lion") h.line([[7.9, -7.9], [8.7, -8.5]], { c: "black", w: t.w * 1.9, p: 1 });
    } else if (body === "sit") {
      tail(2.4, -1.4); const p: Pts = [[-1.6, -6], [1.6, -6], [3, -2.6], [2.2, 0], [-2.2, 0], [-3, -2.6]]; h.line([...p, p[0]], t); h.fill(p, { c: a, w: 1.4, p: 0.58 }); h.fill(h.ring(0, -2.4, 1.3, 1.8, 9), { c: b, w: 1.2, p: 0.6 });
      h.oval(0, -7.4, 2.5, 2.2, t); h.fill(h.ring(0, -7.4, 2.4, 2.1, 12), { c: a, w: 1.3, p: 0.54 }); ears(0, -7.4, 1); face(h, 0, -7.6, 0.95, t.w);
      if (id !== "river-otter") for (const q of [-1, 1]) h.line([[q * 1.4, -6.8], [q * 3.6, -7.2]], { w: 0.7 });
    } else if (body === "bird" || body === "owl") {
      for (const q of [-0.9, 0.9]) h.line([[q, -1.2], [q, 0], [q - 0.7, 0.1]], { c: "orange", w: t.w * 1.1 }, true);
      const p: Pts = [[-2.4, -6.6], [0, -8.6], [2.4, -6.6], [2.9, -3.6], [1.6, -1.1], [-1.6, -1.1], [-2.9, -3.6]]; F(p, a);
      for (const q of [-1, 1]) h.line([[q * 2.7, -5.4], [q * (body === "owl" ? 3.7 : 4.8), -3.4], [q * 2.6, -2.2]], { c: a, w: t.w * 1.4, p: 0.95 });
      if (body === "owl") { for (const q of [-1, 1]) { h.fill(h.ring(q * 1.15, -6.4, 0.9, 0.9, 9), { c: "yellow", w: 1.1, p: 0.95, over: true }); h.oval(q * 1.15, -6.4, 1.15, 1.15, t); h.dot(q * 1.1, -6.4, { w: t.w * 1.6, over: true }); } ears(0, -6.6, 0.85); h.line([[-0.4, -5.5], [0, -4.6], [0.4, -5.5]], { c: "orange", w: t.w * 1.2 }); for (const [q, w] of [[-0.8, -3.4], [0.8, -3.2], [0, -2.4]]) h.line([[q - 0.4, w], [q, w + 0.5], [q + 0.4, w]], { c: b, w: t.w }); }
      else { ears(0, -6.4, 0.9); for (const q of [-1, 1]) h.dot(q * 0.95, -6.8, { c: a === "black" ? "yellow" : "black", over: true, w: t.w * 1.6, p: 1 }); h.shape([[-0.6, -6], [0.6, -6], [0, -4.8]], { c: "orange", w: t.w * 1.1 }); }
    } else if (body === "shell") {
      for (const q of [-1, 1]) for (const v of [-1.6, 0, 1.6]) h.line([[q * 2.8, -3 + v * 0.8], [q * 4.4, -2.6 + v], [q * 4.8, -1.4 + v]], { w: t.w });
      h.oval(0, -6.9, 1.8, 1.4, t); h.fill(h.ring(0, -6.9, 1.6, 1.3, 9), { c: id === "ladybug" ? "black" : a, w: 1.2, p: 0.75 }); ears(0, -7, 0.8);
      const p = h.ring(0, -3.2, 3.4, 3.2, 14); h.oval(0, -3.2, 3.5, 3.3, t); h.fill(p, { c: a, w: 1.5, p: 0.72 }); h.line([[0, -6.2], [0.1, 0]], { w: t.w });
      for (const [q, w] of [[-1.7, -4.4], [1.7, -4.4], [-1.5, -2], [1.6, -2]]) h.line(h.ring(q, w, 0.4, 0.4, 6), { c: b, w: t.w * 1.4, p: 1, over: true }); face(h, 0, -7.1, 0.7, t.w * 0.8, { c: "white", over: true });
    } else if (body === "spider") {
      h.line([[0, -12], [0, -6.6]], { c: "grey", w: 0.8 }); for (const q of [-1, 1]) for (let i = 0; i < 4; i += 1) h.line([[q * 2.4, -4.6 + i * 0.7], [q * (5 - i * 0.2), -6.6 + i * 1.6], [q * (5.8 - i * 0.4), -3 + i * 1.1]], { w: t.w });
      h.oval(0, -4.2, 2.8, 2.6, t); h.fill(h.ring(0, -4.2, 2.6, 2.4, 12), { c: a, w: 1.4, p: 0.65 }); face(h, 0, -4.8, 0.9, t.w); for (const q of [-0.5, 0.5]) h.dot(q, -5.9, { w: t.w * 1.1 });
    } else if (body === "bee") {
      for (const q of [-1, 1]) h.oval(q * 1.6 + 0.6, -8.2, 1.4, 2.1, { c: "sky", w: t.w * 1.1 });
      const p = h.ring(0, -4.4, 3.9, 2.7, 14); h.oval(0, -4.4, 4, 2.8, t); h.fill(p, { c: a, w: 1.5, p: 0.8 }); for (const q of [0.2, 1.9]) h.line([[q, -6.9 + q * 0.2], [q + 0.4, -4.4], [q, -1.9 - q * 0.2]], { w: t.w * 1.9, p: 0.95 }); h.line([[3.9, -4.4], [5, -4.3]], { w: t.w }); face(h, -2.1, -4.9, 0.7, t.w); h.line([[-3, -6.6], [-3.6, -8.4]], { w: t.w * 0.8 }); h.line([[-1.9, -7], [-1.7, -8.8]], { w: t.w * 0.8 });
      h.line([[5.4, -3.6], [7.4, -2.2], [6.6, -0.8], [8.6, 0]], { c: "grey", w: 0.7, p: 0.5 });
    } else if (body === "lamp") {
      const p: Pts = [[-1.6, -7], [1.6, -7], [2.4, -4.4], [-2.4, -4.4]]; F(p, a); const g: Pts = [[-2.4, -4.4], [2.4, -4.4], [1.8, -1], [-1.8, -1]]; h.line([...g, g[0]], t); h.fill(g, { c: "yellow", w: 1.4, p: 0.95 }); pops(h, 0, -2.6, 3.2, 8, "yellow"); h.oval(0, -8.2, 1.7, 1.4, t); ears(0, -8.2, 0.8); face(h, 0, -8.4, 0.6, t.w * 0.9);
    } else if (body === "dragon") {
      for (const q of [-1, 1]) { h.oval(q * 3.6, -6.4, 3, 0.95, { c: b, w: t.w * 1.2 }); h.oval(q * 3.2, -4.5, 2.6, 0.85, { c: b, w: t.w * 1.2 }); } h.line([[0, -6.8], [0.2, -3], [0, 0]], { c: a, w: t.w * 2.4, p: 1 }); h.oval(0, -8, 1.6, 1.4, { c: a, w: t.w * 1.4 }); face(h, 0, -8.2, 0.6, t.w);
    } else if (body === "moth") {
      for (const q of [-1, 1]) { const p: Pts = [[q * 0.6, -5.6], [q * 3, -9.6], [q * 6.4, -9.4], [q * 5.8, -5.6], [q * 3.6, -4.4], [q * 4.6, -1.8], [q * 2.6, -1], [q * 0.6, -3.6]]; F(p, a, 0.55); h.line(h.ring(q * 4.2, -7.4, 0.9, 0.9, 8), { c: b, w: t.w * 1.4, p: 0.95 }); } h.line([[0, -7.6], [0, -1.6]], { c: "brown", w: t.w * 2.4, p: 0.95 }); ears(0, -7, 0.7); face(h, 0, -7, 0.55, t.w * 0.8, { c: "yellow", over: true });
    } else if (body === "fish") {
      const p: Pts = [[-4.6, -4], [-1.6, -6.4], [2, -5.6], [4, -4.2], [6.4, -6.4], [6, -1.8], [4, -3.6], [1.8, -2.2], [-1.8, -1.6]]; F(p, a, 0.5); h.dot(-2.9, -4.4, { w: t.w * 1.7 }); h.line([[-4.2, -3.6], [-3.2, -3.1]], { w: t.w }); for (const q of [-0.8, 0.8]) h.line([[q, -5], [q - 0.6, -4], [q, -3]], { c: b, w: t.w }); for (const [q, w] of [[-6, -6.4], [-6.8, -8.2]]) h.oval(q, w, 0.5, 0.5, { c: "sky", w: 0.8 });
    } else if (body === "jelly") {
      const p: Pts = [[-4, -5], [-3.4, -8], [0, -9.8], [3.4, -8], [4, -5]]; F(p, a, 0.5); for (const q of [-3, -1.5, 0, 1.5, 3]) h.line([[q, -4.8], [q + 0.8, -3.2], [q - 0.5, -1.6], [q + 0.6, 0]], { c: b, w: t.w * 1.1, p: 0.85 }); face(h, 0, -7, 0.95, t.w);
    } else if (body === "moon") {
      const p: Pts = [[1, -10], [-2.6, -8.6], [-4, -5], [-2.6, -1.4], [1.6, 0], [4, -1.2], [1, -3], [0.2, -5.2], [1.4, -7.8], [3.6, -9]]; h.line([...p, p[0]], { c: "orange", w: t.w * 1.1 }); h.fill(p, { c: "yellow", w: 1.4, p: 0.8 }); face(h, -1.8, -5.6, 0.7, t.w); pops(h, 0, -5, 6, 8, "yellow", { w: 0.9 });
    } else {
      const p: Pts = Array.from({ length: 16 }, (_, i) => { const q = i * 0.72; const r = 0.4 + i * 0.22; return [Math.cos(q) * r, -5 + Math.sin(q) * r]; }); h.line(p, { c: a, w: t.w * 1.4, p: 0.95 }); h.line([[3.4, -5], [2.4, -9], [4, -12]], { c: b, w: t.w }); h.line([[-2.6, -7.6], [-3, -10.6], [-1.6, -12.4]], { c: b, w: t.w }); face(h, 0, -5.4, 0.8, t.w); pops(h, 0, -5, 5.6, 7, "sky", { w: 0.8 });
    }
  }, 0, flip);
}

// ---- places ----
/** A corner of everywhere he's been. Drawn from the ground up, about 40 across and 30 high. */
const PLACE: Record<string, (h: Hand) => void> = {
  pines: (h) => { pine(h, -14, 0, 1.3); pine(h, 13, 1, 1.5); pine(h, -2, -2, 1.05); },
  lake: (h) => { h.oval(0, -3, 21, 5.4, { c: "blue", w: 1.4 }); h.fill(h.ring(0, -3, 20, 5, 16), { c: "sky", w: 2, p: 0.5, ang: 0.05 }); for (const [x, y] of [[-8, -4], [6, -2], [0, -5]]) h.line([[x - 3, y], [x - 1, y - 0.8], [x + 1, y], [x + 3, y - 0.7]], { c: "blue", w: 1 }); pine(h, -19, -6, 0.9); pine(h, 19, -7, 0.8); },
  village: (h) => { house(h, -12, 0, 0.95, "peach", "red"); house(h, 11, 0, 1.05, "yellow", "blue"); },
  peaks: (h) => { for (const [x, w, t] of [[-10, 13, 26], [9, 14, 32]]) { const p: Pts = [[x - w, 0], [x, -t], [x + w, 0]]; h.shape(p, { w: 1.4 }); h.fill(p, { c: "grey", w: 2.1, p: 0.44 }); h.line([[x - w * 0.34, -t * 0.66], [x - w * 0.14, -t * 0.56], [x, -t * 0.68], [x + w * 0.16, -t * 0.54], [x + w * 0.34, -t * 0.66]], { c: "blue", w: 1.4 }, true); } },
  farm: (h) => { const p: Pts = [[-14, 0], [-14, -12], [-8, -19], [2, -19], [8, -12], [8, 0]]; h.shape(p, { w: 1.4 }); h.fill(p, { c: "red", w: 2.1, p: 0.6 }); const d: Pts = [[-7, 0], [-7, -9], [1, -9], [1, 0]]; h.shape(d, { w: 1.2 }); h.line([[-7, 0], [1, -9]], { w: 1.1 }); h.line([[1, 0], [-7, -9]], { w: 1.1 }); for (const x of [12, 16, 20]) h.line([[x, 0], [x, -6]], { c: "brown", w: 1.7 }); h.line([[10, -4], [22, -4.4]], { c: "brown", w: 1.5 }); },
  rail: (h) => { const p: Pts = [[-16, -3], [-16, -11], [-3, -11], [-3, -17], [6, -17], [6, -3]]; h.shape(p, { w: 1.4 }); h.fill(p, { c: "green", w: 2, p: 0.6 }); h.shape([[-13, -11], [-13, -16], [-10, -16], [-10, -11]], { w: 1.2 }); for (const x of [-12, -5, 2]) h.oval(x, -2, 2.3, 2.3, { w: 1.4 }); h.line([[-22, 0.4], [22, 0.6]], { c: "brown", w: 1.6 }); for (const [x, y, r] of [[-11, -19, 2], [-7, -22.5, 2.8], [-1, -25, 3.4]]) h.oval(x, y, r, r * 0.8, { c: "grey", w: 1.2 }); },
  fair: (h) => { h.line([[-9, 0], [0, -15], [9, 0]], { c: "brown", w: 1.8 }, true); h.oval(0, -16, 13, 13, { c: "purple", w: 1.6 }); for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; const [x, y] = [Math.cos(a) * 13, -16 + Math.sin(a) * 13]; h.line([[0, -16], [x, y]], { c: "purple", w: 0.9 }); h.line(h.ring(x, y + 1, 1.2, 1.2, 7), { c: (["red", "yellow", "blue", "green"] as const)[i % 4], w: 2, p: 1 }); } },
  falls: (h) => { const p: Pts = [[-6, 0], [-5, -26], [6, -26], [7, 0]]; h.fill(p, { c: "sky", w: 2, p: 0.55, ang: 1.5 }); for (const x of [-3, 0, 4]) h.line([[x, -26], [x + 0.6, -13], [x, -1]], { c: "blue", w: 1.1 }); for (const s of [-1, 1]) { const q: Pts = [[s * 6, 0], [s * 7, -28], [s * 15, -27], [s * 20, 0]]; h.shape(q, { w: 1.4 }); h.fill(q, { c: "grey", w: 2.1, p: 0.45 }); } for (let i = 0; i < 6; i += 1) h.oval(h.r(-10, 10), h.r(-3, 0), 1.4, 1, { c: "sky", w: 1 }); },
  desert: (h) => { h.at(-11, 0, 1, () => cactus(h)); h.at(13, 1, 0.7, () => cactus(h)); h.line([[-22, 1], [-4, -3], [10, 0], [22, -2]], { c: "orange", w: 1.6 }); },
  ghost: (h) => { house(h, -9, 0, 1, "grey", "brown"); h.at(12, 0, 1, () => { const p: Pts = [[-4, 0], [-4.4, -8], [0, -12], [4.4, -8], [4, 0], [2.4, -1.8], [0.8, 0], [-0.8, -1.8], [-2.4, 0]]; h.line([...p, p[0]], { c: "blue", w: 1.4 }); for (const s of [-1, 1]) h.oval(s * 1.4, -7.4, 0.6, 0.9, { w: 1.2 }); h.oval(0, -4.6, 0.8, 1, { w: 1.1 }); }); },
  drivein: (h) => { const p: Pts = [[-15, -8], [-15, -24], [13, -24], [13, -8]]; h.shape(p, { w: 1.5 }); h.fill(p, { c: "sky", w: 2.2, p: 0.3 }); h.line([[-10, -8], [-10, 0]], { w: 1.5 }); h.line([[8, -8], [8, 0]], { w: 1.5 }); heart(h, -1, -16, 4.4); for (const x of [-6, 5]) { h.line([[x - 4, -1], [x - 3.4, -3], [x - 1.6, -3.2], [x - 0.8, -5], [x + 2, -5], [x + 3, -3], [x + 4.6, -2.8], [x + 4.6, -1], [x - 4, -1]], { c: x < 0 ? "red" : "blue", w: 1.4 }, true); } },
  salt: (h) => { h.line([[-22, 0], [22, 0]], { c: "sky", w: 1.6 }); for (const x of [-14, -5, 5, 14]) h.line([[x, 0], [x * 1.5, 5]], { c: "sky", w: 1.1 }); h.oval(0, -10, 7, 7, { c: "orange", w: 1.5 }); h.fill(h.ring(0, -10, 6.6, 6.6, 14), { c: "pink", w: 2, p: 0.55 }); h.fill(h.ring(0, 5, 6, 3, 12), { c: "pink", w: 2, p: 0.24 }); },
  bayou: (h) => { for (const [x, c] of [[-14, "orange"], [-2, "yellow"], [11, "red"]] as const) { h.line([[x, -26], [x, -18]], { w: 0.9 }); const p: Pts = [[x - 2.4, -18], [x + 2.4, -18], [x + 3, -12], [x - 3, -12]]; h.shape(p, { w: 1.2 }); h.fill(p, { c, w: 1.6, p: 0.85 }); } h.line([[-22, 0], [-12, -1.4], [0, 0], [12, -1.4], [22, 0]], { c: "teal", w: 1.6 }); for (const x of [-17, 17]) h.line([[x, 0], [x - 0.6, -7], [x + 1, -12]], { c: "green", w: 1.4 }); },
  beach: (h) => { h.line([[8, 0], [9, -9], [12, -18]], { c: "brown", w: 2.4, p: 0.95 }); for (const a of [-2.7, -2.1, -1.2, -0.5, 0.1]) h.line([[12, -18], [12 + Math.cos(a) * 5, -20 + Math.sin(a) * 3], [12 + Math.cos(a) * 10, -16 + Math.sin(a) * 3]], { c: "green", w: 1.7, p: 0.95 }); for (const y of [-1, 2]) h.line([[-22, y], [-17, y - 2], [-12, y], [-7, y - 2], [-2, y]], { c: "blue", w: 1.5 }); h.line([[-12, -5], [-6, -5], [-7.4, -2.6], [-10.6, -2.6], [-12, -5]], { c: "red", w: 1.4 }, true); h.line([[-9, -5], [-9, -13], [-4.4, -7], [-9, -6.4]], { w: 1.2 }, true); },
  harbour: (h) => { const p: Pts = [[8, 0], [9.4, -20], [14.6, -20], [16, 0]]; h.shape(p, { w: 1.4 }); for (const y of [-4, -11, -18]) h.fill([[8.4, y], [15.6, y], [15.2, y - 3.4], [8.8, y - 3.4]], { c: "red", w: 1.7, p: 0.7 }); h.oval(12, -22.4, 2.4, 2.4, { c: "orange", w: 1.3 }); h.line([[9, -23], [-8, -28]], { c: "yellow", w: 1.8 }); h.line([[9, -21.6], [-8, -19]], { c: "yellow", w: 1.8 }); const b: Pts = [[-17, -3], [-3, -3], [-5.4, 1], [-14.6, 1]]; h.shape(b, { w: 1.3 }); h.fill(b, { c: "blue", w: 1.7, p: 0.6 }); h.line([[-10, -3], [-10, -15], [-3.6, -5], [-10, -5]], { w: 1.2 }, true); },
  reef: (h) => { for (const [x, y, c] of [[-12, -16, "orange"], [9, -20, "yellow"], [2, -9, "pink"]] as const) { const p: Pts = [[x - 4, y], [x, y - 2.6], [x + 3, y], [x + 5.6, y - 2.2], [x + 5.6, y + 2.2], [x + 3, y], [x, y + 2.4]]; h.shape(p, { w: 1.2 }); h.fill(p, { c, w: 1.5, p: 0.7 }); h.dot(x - 2, y - 0.4, { w: 1.4 }); } for (const x of [-18, -8, 14, 18]) h.line([[x, 0], [x - 1.4, -4], [x + 1.2, -8], [x - 0.6, -12]], { c: x < 0 ? "green" : "red", w: 1.7, p: 0.95 }); for (let i = 0; i < 6; i += 1) h.oval(h.r(-20, 20), h.r(-28, -14), 0.9, 0.9, { c: "sky", w: 0.9 }); },
  city: (h) => { for (const [x, w, t, c] of [[-14, 5, 20, "blue"], [-2, 6, 28, "purple"], [11, 5.4, 17, "teal"]] as const) { const p: Pts = [[x - w, 0], [x - w, -t], [x + w, -t], [x + w, 0]]; h.shape(p, { w: 1.3 }); h.fill(p, { c, w: 2, p: 0.42 }); for (let y = -t + 4; y < -3; y += 5) for (const q of [-0.4, 0.4]) h.dot(x + q * w, y, { c: "yellow", over: true, w: 2, p: 1 }); } },
  volcano: (h) => { const p: Pts = [[-18, 0], [-5, -22], [5, -22], [18, 0]]; h.shape(p, { w: 1.4 }); h.fill(p, { c: "brown", w: 2.1, p: 0.55 }); for (const [x, y] of [[-4, 0], [0, -8], [4, -2]]) h.line([[x * 0.6, -22], [x, -14 + y * 0.4], [x * 1.8, -8 + y]], { c: "red", w: 1.9, p: 0.95 }); for (const a of [-2.3, -1.8, -1.3, -0.8]) h.line([[Math.cos(a) * 3, -23 + Math.sin(a) * 2], [Math.cos(a) * 8, -23 + Math.sin(a) * 9]], { c: "orange", w: 1.6, p: 0.95 }); },
  clouds: (h) => { for (const [x, y, s, c] of [[-11, -10, 1, "red"], [10, -15, 1.2, "yellow"]] as const) h.at(x, y, s, () => { h.oval(0, -6, 6, 6.6, { w: 1.3 }); h.fill(h.ring(0, -6, 5.6, 6.2, 14), { c, w: 1.9, p: 0.62 }); h.line([[-4, -1.2], [-1.6, 4]], { w: 0.9 }); h.line([[4, -1.2], [1.6, 4]], { w: 0.9 }); h.shape([[-2, 4], [2, 4], [1.6, 7], [-1.6, 7]], { c: "brown", w: 1.4 }); }); cloud(h, -2, -2, 1); },
  dish: (h) => { h.line([[-6, 0], [0, -9], [6, 0]], { c: "grey", w: 1.8 }, true); const p: Pts = [[-14, -18], [-9, -9], [2, -7], [9, -12]]; h.line(p, { w: 1.6 }); h.line([p[0], p[3]], { w: 1.3 }); h.fill(p, { c: "grey", w: 2, p: 0.4 }); h.line([[-3, -14.6], [-6, -23]], { w: 1.2 }); for (const r of [3, 5.4, 7.8]) h.line([[-6 - r, -23 - r * 0.4], [-6 - r * 0.5, -23 - r], [-6 + r * 0.6, -23 - r * 0.9]], { c: "red", w: 1.2 }); },
  station: (h) => { h.oval(0, -14, 12, 4.4, { w: 1.4 }); h.fill(h.ring(0, -14, 11.6, 4, 14), { c: "grey", w: 1.9, p: 0.42 }); const p: Pts = [[-3, -20], [3, -20], [4, -8], [-4, -8]]; h.shape(p, { w: 1.3 }); h.fill(p, { c: "blue", w: 1.8, p: 0.5 }); for (const s of [-1, 1]) { const q: Pts = [[s * 13, -18], [s * 21, -19], [s * 21, -10], [s * 13, -10.4]]; h.shape(q, { w: 1.2 }); h.fill(q, { c: "sky", w: 1.7, p: 0.55 }); } },
  comet: (h) => { h.line(h.ring(10, -20, 3.6, 3.6, 12), { c: "yellow", w: 2.6, p: 1 }); (["yellow", "orange", "pink", "purple"] as const).forEach((c, i) => h.line([[7, -18 + i * 1.6], [-6, -12 + i * 2.6], [-21, -9 + i * 3.6]], { c, w: 2, p: 0.8 })); },
  farside: (h) => { h.oval(0, 6, 24, 16, { c: "grey", w: 1.6 }); for (const [x, y, r] of [[-9, -3, 2.6], [4, -5, 1.8], [12, 0, 3]]) h.oval(x, y, r, r * 0.6, { c: "grey", w: 1.2 }); h.oval(-13, -21, 4.4, 4.4, { c: "blue", w: 1.4 }); h.fill(h.ring(-13, -21, 4, 4, 12), { c: "blue", w: 1.6, p: 0.6 }); h.fill([[-15, -23], [-12, -23.6], [-12.6, -20], [-15.4, -20.6]], { c: "green", w: 1.2, p: 0.9 }); },
  moon: (h) => { h.oval(0, 8, 27, 18, { c: "orange", w: 1.7 }); h.fill(h.ring(0, 8, 26, 17, 18).filter(([, y]) => y < 6), { c: "yellow", w: 2.2, p: 0.5 }); for (const [x, y, r] of [[-11, -2, 2.4], [8, -4, 2]]) h.oval(x, y, r, r * 0.6, { c: "orange", w: 1.2 }); },
};
function cactus(h: Hand) { const p: Pts = [[-2, 0], [-2, -8], [-5.6, -8.4], [-6, -13], [-4, -13.2], [-3.8, -10.4], [-2, -10.2], [-1.8, -17], [0, -18.4], [2, -17], [2, -7.6], [4, -7.6], [4, -11], [6, -11], [6, -5.4], [2, -5.2], [2, 0]]; h.line([...p, p[0]], { c: "green", w: 1.4, p: 0.9 }); h.fill(p, { c: "green", w: 1.6, p: 0.6 }); for (const [x, y] of [[0, -4], [-0.6, -9], [0.8, -13]]) h.line([[x - 0.7, y], [x + 0.7, y - 0.5]], { w: 0.8 }); }
const place = (h: Hand, id: string, x: number, y: number, s: number) => h.at(x, y, s, () => (PLACE[id] ?? PLACE.pines)(h));
function envelope(h: Hand, x: number, y: number, s: number, turn = 0) { h.at(x, y, s, () => { const p: Pts = [[-7, -4.6], [7, -4.6], [7, 4.6], [-7, 4.6]]; h.fill(p, { c: "peach", w: 1.8, p: 0.32 }); h.shape(p, { w: 1.4 }); h.line([[-7, -4.6], [0, 1], [7, -4.6]], { w: 1.3 }, true); heart(h, 0, 0.6, 1.8, { w: 1.2 }); }, turn); }
function egg(h: Hand, x: number, y: number, s: number, broke = false) {
  h.at(x, y, s, () => {
    if (!broke) { const p: Pts = [[0, -11], [-3.4, -7.6], [-4.6, -3.6], [-3, -0.6], [0, 0], [3, -0.6], [4.6, -3.6], [3.4, -7.6]]; h.line([...p, p[0]], { w: 1.3 }); h.fill(p, { c: "purple", w: 1.7, p: 0.5 }); for (const [a, b] of [[-1.4, -7], [1.8, -5], [-1.6, -3]]) star(h, a, b, 0.9, { over: true, w: 0.9 }); return; }
    const p: Pts = [[-5, -4.6], [-3.4, -6.4], [-2, -4.4], [-0.4, -6.4], [1.2, -4.4], [3, -6.4], [5, -4.4], [3.8, -1], [0, 0], [-3.8, -1]]; h.shape(p, { w: 1.4 }); h.fill(p, { c: "purple", w: 1.8, p: 0.54 });
  });
}
function present(h: Hand, x: number, y: number, s: number, c: Wax = "red") { h.at(x, y, s, () => { const p: Pts = [[-7, 0], [-7, -10], [7, -10], [7, 0]]; h.shape(p, { w: 1.4 }); h.fill(p, { c, w: 2, p: 0.6 }); h.shape([[-8, -10], [-8, -13], [8, -13], [8, -10]], { w: 1.4 }); h.line([[0, 0], [0, -13]], { c: "yellow", w: 2.2, p: 1, over: true }); for (const q of [-1, 1]) h.line([[0, -13], [q * 4, -17.6], [q * 6, -15], [0, -13]], { c: "yellow", w: 2, p: 1 }); }); }
function jar(h: Hand, x: number, y: number, s: number, turn = 0) { h.at(x, y, s, () => { const p: Pts = [[-3.4, 0], [-4, -8], [-2.6, -10], [2.6, -10], [4, -8], [3.4, 0]]; h.line([...p, p[0]], { c: "sky", w: 1.6 }); h.fill([[-3.6, 0], [-3.9, -6], [3.9, -6], [3.4, 0]], { c: "yellow", w: 1.8, p: 0.85 }); h.shape([[-2.8, -10], [-2.8, -12], [2.8, -12], [2.8, -10]], { c: "brown", w: 1.6 }); }, turn); }
const flag = (h: Hand, x: number, y: number, s: number, c: Wax) => h.at(x, y, s, () => { h.line([[0, 0], [0, -14]], { c: "brown", w: 1.6 }); const p: Pts = [[0, -14], [8, -11.6], [0, -8.6]]; h.shape(p, { c, w: 1.3 }); h.fill(p, { c, w: 1.6, p: 0.7 }); });
function can(h: Hand, x: number, y: number, s: number, turn = 0) { h.at(x, y, s, () => { const p: Pts = [[-4, 0], [-4, -7], [4, -7], [4, 0]]; h.shape(p, { w: 1.3 }); h.fill(p, { c: "blue", w: 1.8, p: 0.55 }); h.line([[-4, -2.6], [-8.6, -7.6]], { w: 1.8 }); h.line([[-10, -6.6], [-7.6, -9]], { w: 1.8 }); h.line([[3.6, -6], [7.6, -5], [7, -1.4], [4, -1.4]], { w: 1.4 }); }, turn); }
function cake(h: Hand, x: number, y: number, s: number) { h.at(x, y, s, () => { for (const [w, a, b, c] of [[11, 0, -8, "pink"], [7.6, -8, -15, "peach"]] as const) { const p: Pts = [[-w, a], [-w, b], [w, b], [w, a]]; h.shape(p, { w: 1.4 }); h.fill(p, { c, w: 2, p: 0.55 }); h.line(Array.from({ length: 9 }, (_, i): [number, number] => [-w + (i / 8) * w * 2, b + (i % 2 ? 2.4 : 0.6)]), { c: c === "pink" ? "purple" : "red", w: 1.5, p: 0.9 }); } for (const q of [-5, -1.7, 1.7, 5]) { h.line([[q, -15], [q, -19.6]], { c: q < 0 ? "blue" : "green", w: 1.6, p: 0.95 }); h.line([[q, -20.4], [q - 0.9, -22], [q, -24], [q + 0.9, -22], [q, -20.4]], { c: "orange", w: 1.5, p: 1 }); } }); }

// ---- what each sort of day looks like ----
const DAY = 87;
type Scene = (h: Hand, d: D, c: Ctx) => void;
const SCENES: Record<Did["k"], Scene> = {
  new(h, _d, c) {
    sky(h, true, true, false);
    h.oval(74, 27, 17, 17, { c: "orange", w: 1.8 }); h.fill(h.ring(74, 27, 16.4, 16.4, 20), { c: "yellow", w: 2.4, p: 0.66 }); for (const [x, y, r] of [[68, 22, 2.8], [80, 31, 3.6], [71, 35, 2]]) h.oval(x, y, r, r * 0.8, { c: "orange", w: 1.3 });
    h.line([[62, 40], [50, 44], [45, 52], [40, 58]], { c: "grey", w: 1.3, p: 0.7 }); h.line([[66, 43], [56, 49], [50, 57]], { c: "grey", w: 1.3, p: 0.7 });
    him(h, 36, 76, c.me, { s: 1.75, mood: "wide", turn: 0.45, tip: [3, -15], bare: true });
    house(h, 78, DAY, 0.95, "peach", "red"); ground(h);
    write(h, "!!!", 13, 48, 9, { c: "red" });
  },
  birthday(h, d, c) {
    sky(h, false); ground(h, DAY, "green", 4);
    cake(h, 50, DAY - 1, 1.55); you(h, 82, 66, 1.75, 0.12); him(h, 17, DAY, c.me, { s: 1.7, mood: "happy", look: "r" });
    for (const [x, y, q] of [[12, 30, "red"], [24, 25, "blue"], [89, 33, "purple"]] as const) { h.oval(x, y, 4.4, 5.2, { w: 1.2 }); h.fill(h.ring(x, y, 4, 4.8, 12), { c: q, w: 1.7, p: 0.68 }); h.line([[x, y + 5], [x + 1.6, y + 11], [x - 0.6, y + 17]], { c: "grey", w: 0.9 }); }
    write(h, str(d.name), 50, 34, 9, { c: "purple", mid: true, most: 44 });
  },
  chapter(h, d, c) {
    sky(h, false);
    const p: Pts = [[8, 88], [30, 78], [62, 80], [80, 68], [58, 58], [28, 56], [18, 44], [44, 36], [74, 36], [86, 24]];
    h.line(p, { c: "brown", w: 4.4, p: 0.5 }); h.line(p, { c: "brown", w: 1.2, p: 0.8, wob: 2 });
    for (const [x, y, q] of [[68, 74, "red"], [36, 51, "blue"], [24, 39, "green"], [72, 31, "purple"]] as const) { const r: Pts = [[x - 3.4, y], [x - 3.4, y - 8], [x, y - 10], [x + 3.4, y - 8], [x + 3.4, y]]; h.shape(r, { w: 1.2 }); h.fill(r, { c: q, w: 1.7, p: 0.7 }); h.dot(x + 1.8, y - 4, { c: "yellow", over: true, w: 1.4, p: 1 }); envelope(h, x + 7, y - 7, 0.42, 0.1); }
    him(h, 17, DAY, c.me, { s: 1.6, mood: "happy", pack: true, look: "r" }); star(h, 88, 17, 5, { w: 1.6 }); if (num(d.n)) write(h, String(num(d.n)), 82, 78, 13, { c: "red" });
  },
  letter(h, d, c) {
    sky(h, h.roll() < 0.4); place(h, str(d.to), 73, DAY - 1, 0.95); ground(h);
    him(h, 27, DAY, c.me, { s: 2.1, mood: "happy", look: "r", tip: [6.5, -17.6] }); envelope(h, 46, 45, 1.7, -0.16); pops(h, 46, 45, 15.5, 10, "yellow");
    if (d.pal) beastie(h, str(d.pal), 52, DAY, 1.15);
  },
  trip(h, d, c) {
    sky(h, h.roll() < 0.35); const l = h.roll() < 0.5; place(h, str(d.to), l ? 71 : 29, DAY - 1, 1.12); ground(h);
    him(h, l ? 19 : 81, DAY, c.me, { s: 1.8, mood: h.pick(["happy", "wide", "dots"]), pack: true, look: l ? "r" : "l", flip: !l });
    if (d.pal) beastie(h, str(d.pal), l ? 42 : 58, DAY + 1, 1.35, !l);
  },
  hatch(h, d, c) {
    const id = str(d.c); const rare = str(d.rare); sky(h, rare === "legendary" || h.roll() < 0.4); ground(h);
    if (rare === "rare" || rare === "legendary") for (let i = 0; i < 13; i += 1) { const a = (i / 13) * Math.PI * 2; h.line([[62 + Math.cos(a) * 25, 56 + Math.sin(a) * 23], [62 + Math.cos(a) * 32, 56 + Math.sin(a) * 30]], { c: i % 2 ? "yellow" : rare === "legendary" ? "gold" : "orange", w: 1.9, p: 0.95 }); }
    beastie(h, id, 62, 79, 3.3); egg(h, 62, DAY + 1, 2.5, true); for (const [x, y, t] of [[44, 84, 0.5], [82, 85, -0.4], [86, 77, 0.9]]) h.at(x, y, 1, () => h.shape([[-1.8, 1], [0, -2], [2, 0.8]], { c: "purple", w: 1.2 }), t);
    him(h, 20, DAY, c.me, { s: 1.75, mood: "wide", look: "r" }); write(h, "!", 27, 44, 11, { c: "red" });
  },
  bff(h, d, c) {
    sky(h, false); ground(h); him(h, 28, DAY, c.me, { s: 2.3, mood: "heart" }); beastie(h, str(d.c), 70, DAY, 2.7); heart(h, 50, 45, 8.6, { w: 1.6 }); h.oval(50, 45.6, 14, 13, { c: "gold", w: 2.2, p: 0.95 });
    for (const [x, y] of [[12, 40], [88, 38], [34, 30], [66, 29]]) star(h, x, y, 2.8, { c: "gold", w: 1.3 });
  },
  friend(h, d, c) { sky(h, h.roll() < 0.3); ground(h); him(h, 30, DAY, c.me, { s: 2.1, mood: "happy", look: "r" }); beastie(h, str(d.c), 69, DAY, 2.8); heart(h, 50, 47, 4.6); flower(h, 90, DAY, 1.1, "pink"); flower(h, 9, DAY, 0.9, "yellow", "many", "orange"); },
  ran(h, d, c) {
    const to = (Array.isArray(d.to) ? d.to : []).map((x) => str((x as { name?: unknown })?.name)).filter(Boolean).slice(0, 5); const n = Math.max(1, to.length);
    sky(h, true); ground(h, DAY, "blue", 0);
    const X = (i: number) => (n === 1 ? 66 : 27 + (i / (n - 1)) * 60); const s = n > 4 ? 0.95 : n > 3 ? 1.15 : n > 2 ? 1.5 : 1.7; const low = DAY - 7.5;
    to.forEach((w, i) => { phone(h, X(i), low - 9.6 * s, s, { c: (["sky", "pink", "green", "yellow", "purple"] as const)[i % 5], turn: h.r(-0.05, 0.05) }); him(h, X(i), low - 2.6 * s, c.who(w), { s: s * 0.66, mood: "happy" }); write(h, w, X(i), low + 1.4, 4.8, { c: (["blue", "red", "green", "purple", "brown"] as const)[i % 5], mid: true, most: n > 2 ? 56 / (n - 1) : 28 }); });
    // Over the top of all of them.
    const p: Pts = [[8, DAY - 4]]; to.forEach((_, i) => { const a = i ? X(i - 1) : 8; p.push([(a + X(i)) / 2, low - 24.5 * s + h.r(-4, 2)], [X(i), low - 20.6 * s]); }); for (let i = 0; i < p.length - 1; i += 1) { const [a, b] = [p[i], p[i + 1]]; for (let t = 0; t < 1; t += 0.24) h.line([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * (t + 0.12), a[1] + (b[1] - a[1]) * (t + 0.12)]], { c: "orange", w: 1.4, p: 0.95 }); }
    him(h, 17, low - 25 * s + 12, c.me, { s: 1.55, mood: "wide", turn: 0.35 }); zoom(h, 9, low - 25 * s + 4, 6, 3, 0.35); dust(h, 11, low - 25 * s + 22, 6, 8, 12);
  },
  drop(h, d, c) {
    const [a] = names(d); phone(h, 56, 53, 3.7, { c: "sky" }); him(h, 60, 80, c.me, { s: 1.35, mood: "wide", look: "l" }); h.line([[43, 80.6], [70, 80.4]], { c: "grey", w: 2 });
    him(h, 27, 68, c.who(a ?? ""), { s: 2.1, mood: "happy", turn: 0.4 }); zoom(h, 11, 52, 8, 4, 0.3); dust(h, 14, 66, 8, 12, 16); pops(h, 40, 50, 8, 7, "orange"); write(h, "!", 62, 42, 13, { c: "red" }); you(h, 88, 30, 1.2, 0.2);
  },
  race(h, d, c) {
    sky(h, true, false); const n = Math.min(10, Math.max(3, num(d.n))); const Y = (u: number) => 60 + Math.sin(u * 7.4 + 0.6) * 11;
    const p: Pts = Array.from({ length: 14 }, (_, i) => { const u = i / 13; return [6 + u * 88, Y(u)]; }); h.line(p, { c: "yellow", w: 5.4, p: 0.42 }); h.line(p, { c: "gold", w: 1.4, p: 0.9, wob: 3 }); dust(h, 40, 60, 34, 11, 26);
    // Everybody's phone, up both sides of the road.
    for (let i = 0; i < n; i += 1) { const u = (Math.floor(i / 2) + 0.5) / Math.ceil(n / 2); const x = 10 + u * 82; const up = i % 2 === 0; if (up && x > 44) { if (d.caught && x > 66) continue; if (Math.abs(x - 60) < 17) continue; } const y = Y(u) + (up ? -17 : 19); phone(h, x, Math.min(80, y), 0.92, { c: (["pink", "sky", "green", "orange", "purple"] as const)[i % 5], turn: h.r(-0.16, 0.16) }); h.at(x, Math.min(80, y) + 5.4, 1, () => him(h, 0, 0, { paint: (["red", "blue", "purple", "teal", "brown"] as const)[(i + 2) % 5], glow: "yellow", trim: "grey", hat: "none" }, { s: 0.48, mood: "happy", tip: [0, -13] })); }
    him(h, 58, Y(0.6) + 3, d.mine ? c.me : c.who("Brent"), { s: 2, mood: "happy", turn: 0.24 }); zoom(h, 45, Y(0.6) - 11, 9, 4, 0.1); if (d.caught) you(h, 85, 31, 1.6, Math.PI + 0.75); if (d.all) { star(h, 40, 25, 5, { c: "gold", w: 2 }); pops(h, 40, 25, 7.4, 9, "gold"); }
  },
  came(h, d, c) {
    const all = names(d); sky(h, false); ground(h);
    // The slide.
    h.line([[80, DAY], [80, DAY - 26], [86, DAY - 26], [86, DAY]], { c: "blue", w: 1.7 }, true); for (const y of [6, 12, 18]) h.line([[80, DAY - y], [86, DAY - y]], { c: "blue", w: 1.3 }); h.line([[80, DAY - 26], [72, DAY - 18], [62, DAY - 6], [55, DAY - 3]], { c: "red", w: 3.4, p: 0.9 });
    him(h, 21, DAY, c.me, { s: 1.95, mood: "happy", look: "r" }); him(h, 45, DAY, c.who(all[0] ?? ""), { s: 1.95, mood: "happy", look: "l" }); if (all[1]) him(h, 72, DAY - 19, c.who(all[1]), { s: 1.15, mood: "wide", turn: 0.7 }); heart(h, 33, 46, 3.4); h.oval(58, 40, 3.4, 3.4, { c: "red", w: 1.4 }); h.line([[56, 43], [51, 52]], { c: "grey", w: 0.9 });
  },
  went(h, d, c) { const [a = ""] = names(d); sky(h, false); ground(h); house(h, 72, DAY, 1.65, "sky", "purple"); write(h, a, 72, DAY - 17, 4.6, { c: "red", mid: true, most: 25 }); him(h, 18, DAY, c.me, { s: 1.75, mood: "happy" }); him(h, 41, DAY, c.who(a), { s: 1.75, mood: "happy" }); h.oval(30, 58, 3.6, 3.6, { c: "red", w: 1.5 }); h.line([[26.6, 57], [33.4, 59]], { c: "red", w: 1.2 }); for (const y of [92, 90]) h.line([[52, y], [70, y - 3]], { c: "brown", w: 1.3 }); },
  romp(h, d, c) {
    const [a = ""] = names(d); const k = str(d.kind); const f = c.who(a); sky(h, k === "fire" || h.roll() < 0.3);
    if (k !== "race") ground(h);
    if (k === "five") { him(h, 34, 74, c.me, { s: 2.1, mood: "happy", tip: [6.6, -17] }); him(h, 67, 74, f, { s: 2.1, mood: "happy", tip: [-7, -17] }); pops(h, 50, 38, 5, 11, "yellow"); star(h, 50, 38, 4, { w: 1.6 }); for (const x of [34, 67]) for (const q of [-4, 0, 4]) h.line([[x + q, 78], [x + q, 83]], { c: "grey", w: 1 }); }
    else if (k === "catch") { him(h, 22, DAY, c.me, { s: 2, mood: "wide", look: "r" }); him(h, 79, DAY, f, { s: 2, mood: "happy", look: "l" }); for (let i = 0; i < 9; i += 1) { const u = i / 9; const x = 28 + u * 44; h.dot(x, 50 - Math.sin(u * Math.PI) * 18, { c: "grey", w: 1.5 }); } h.oval(56, 32, 5, 5, { w: 1.4 }); h.fill(h.ring(56, 32, 4.6, 4.6, 12), { c: "red", w: 1.8, p: 0.7 }); h.line([[51.6, 31], [60.4, 33]], { c: "yellow", over: true, w: 1.6, p: 1 }); }
    else if (k === "dance") { him(h, 33, DAY, c.me, { s: 2.1, mood: "happy", turn: -0.22 }); him(h, 67, DAY, f, { s: 2.1, mood: "happy", turn: 0.22 }); ([[14, 44, "red"], [50, 40, "blue"], [84, 42, "purple"], [32, 34, "green"], [70, 32, "orange"]] as const).forEach(([x, y, q]) => note(h, x, y, 2.2, { c: q })); }
    else if (k === "race") { h.oval(50, 74, 41, 14, { c: "green", w: 1.8 }); h.fill(h.ring(50, 74, 40, 13, 20), { c: "green", w: 2.4, p: 0.4 }); h.oval(50, 73, 30, 8, { c: "brown", w: 2.6, p: 0.6 }); him(h, 30, 72, c.me, { s: 1.75, mood: "wide", turn: 0.2 }); him(h, 62, 82, f, { s: 1.75, mood: "wide", turn: 0.2 }); zoom(h, 19, 63, 8); zoom(h, 51, 74, 8); flag(h, 86, 72, 1.5, "red"); }
    else { him(h, 22, DAY, c.me, { s: 1.95, mood: "happy", look: "r" }); him(h, 78, DAY, f, { s: 1.95, mood: "sleep" }); h.line([[41, DAY], [59, DAY - 4]], { c: "brown", w: 3, p: 0.95 }); h.line([[42, DAY - 4], [59, DAY]], { c: "brown", w: 3, p: 0.95 }); for (const [w, t, q] of [[9, 27, "red"], [6, 19, "orange"], [3.2, 11, "yellow"]] as const) { const p: Pts = [[50, DAY - 3], [50 - w, DAY - 7], [50 - w * 0.7, DAY - t * 0.6], [50 - w * 0.2, DAY - t * 0.7], [50, DAY - t - 3], [50 + w * 0.45, DAY - t * 0.62], [50 + w * 0.8, DAY - t * 0.75], [50 + w, DAY - 7]]; h.line([...p, p[0]], { c: q, w: 1.5, p: 0.95, over: q !== "red" }); h.fill(p, { c: q, w: 1.9, p: 0.6, ang: 1.4, over: q !== "red" }); } for (const [x, y] of [[44, 48], [56, 44], [49, 38]]) h.dot(x, y, { c: "orange", w: 1.6 }); }
  },
  note(h, d, c) {
    sky(h, h.roll() < 0.4); ground(h);
    h.at(62, 52, 1, () => { const p: Pts = [[-17, -19], [17, -19], [17, 12], [10, 19], [-17, 19]]; h.fill(p, { c: "yellow", w: 2.2, p: 0.34 }); h.shape(p, { w: 1.6 }); h.line([[17, 12], [10, 12], [10, 19]], { w: 1.2 }, true); for (const y of [-12, -7, -2]) scrawl(h, -13, 13, y, 4.6, { w: 0.9 }); face(h, 0, 6, 3.2, 1.6); }, 0.07);
    him(h, 22, DAY, c.me, { s: 2, mood: "happy", look: "r" }); heart(h, 89, 30, 3.4);
  },
  five(h, _d, c) { sky(h, false); ground(h); you(h, 66, 52, 3.1, -0.16); him(h, 25, DAY, c.me, { s: 2, mood: "happy", tip: [9.4, -18] }); star(h, 43, 47, 4.4, { c: "yellow", w: 1.8 }); pops(h, 43, 47, 6.4, 9, "orange"); },
  gift(h, d, c) { sky(h, h.roll() < 0.4); ground(h); present(h, 62, DAY, 2.5, h.pick(["red", "blue", "purple"])); him(h, 20, DAY, c.me, { s: 1.9, mood: "wide", look: "r" }); if (num(d.eggs)) egg(h, 88, DAY, 1.5); for (const [x, y] of [[40, 32], [84, 30], [62, 27]]) star(h, x, y, 3, { w: 1.3 }); write(h, "?", 24, 43, 9, { c: "red" }); },
  live(h, _d, c) {
    // From behind: the two of you, watching.
    h.at(50, 40, 1, () => { const p: Pts = [[-30, -24], [30, -24], [30, 14], [-30, 14]]; h.shape(p, { w: 2 }); h.fill(p, { c: "sky", w: 2.5, p: 0.24 }); him(h, 0, 12, c.who("Brent"), { s: 1.6, mood: "happy" }); }); h.fill([[24, 20], [40, 20], [40, 27], [24, 27]], { c: "red", w: 1.9, p: 0.85 }); write(h, "LIVE", 25.4, 20.9, 5, { c: "white", over: true, w: 1.2 }); for (const [x, y] of [[70, 28], [75, 38], [67, 42]]) heart(h, x, y, 2.4);
    h.line([[8, 82], [92, 82]], { c: "brown", w: 2.4 }); h.fill([[8, 82], [92, 82], [92, 93], [8, 93]], { c: "brown", w: 2.4, p: 0.5 });
    // The back of him, which he's had to guess at.
    h.at(33, 91, 1.9, () => { const p: Pts = [[-3.9, -9.6], [0, -10.1], [3.9, -9.6], [4.4, -6.8], [3.9, -4], [0, -3.7], [-3.9, -4], [-4.4, -6.8]]; h.line([...p, p[0]], { w: 1.3 }); h.fill(p, { c: c.me.paint, w: 1.7, p: 0.66 }); h.oval(0, -6.8, 1.6, 1.3, { w: 1.1 }); h.line([[0.4, -9.9], [0.9, -13], [0.2, -15.6]], { c: "grey", w: 1.4 }); h.line(h.ring(0.2, -15.8, 0.8, 0.8, 7), { c: "yellow", w: 1.6, p: 1 }); });
    you(h, 66, 73, 1.75, 0.08);
  },
  habit(h, d, c) {
    sky(h, h.roll() < 0.4); ground(h); you(h, 80, 38, 2, Math.PI + 0.25, true); h.line([[70, 52], [58, 54], [46, 60]], { c: "red", w: 1.9, p: 0.95 }); h.line([[52, 54], [45.6, 60.4], [54, 62]], { c: "red", w: 1.9, p: 0.95 }, true);
    him(h, 32, DAY, c.me, { s: 2.35, mood: str(d.id) === "nightcap" ? "sleep" : "happy", bare: str(d.id) === "nightcap" || str(d.id) === "copycat" }); prop(h, str(d.id), 60, DAY);
  },
  bloom(h, d, c) {
    const k = str(d.k); const [q, how, mid] = BLOOM[k] ?? BLOOM.daisy; const night = k === "moonflower" || k === "desert" || k === "moon"; sky(h, night); ground(h);
    if (d.tree || TREES.some((t) => t.id === k)) { tree(h, 64, DAY, 2.5, q, q === "pink" ? "red" : "yellow"); for (let i = 0; i < 9; i += 1) h.dot(h.r(38, 92), h.r(66, 84), { c: q, w: 1.9, p: 0.95 }); } else { flower(h, 64, DAY, 3.5, q, how, mid); flower(h, 87, DAY, 1.2, q, how, mid); }
    him(h, 24, DAY, c.me, { s: 2, mood: h.pick(["happy", "wide", "heart"]), look: "r" }); if (h.roll() < 0.6) beastie(h, "bumblebee", 40, 40, 0.9);
  },
  fruit(h, d, c) {
    const k = str(d.k); const q = FRUIT[k] ?? "red"; sky(h, false); ground(h); if (TREES.some((t) => t.id === k)) tree(h, 78, DAY, 2, "green", q); else { h.at(80, DAY, 1.6, () => { const p: Pts = [[-9, 0], [-9.6, -6], [-5, -10], [1, -10.6], [7, -8.6], [9, -4], [8, 0]]; h.line([...p, p[0]], { c: "green", w: 1.5 }); h.fill(p, { c: "green", w: 2.1, p: 0.5 }); for (const [x, y] of [[-6, -4], [-1, -7], [4, -4], [0, -2]]) h.line(h.ring(x, y, 0.8, 0.8, 7), { c: q, w: 1.9, p: 1 }); }); }
    const b: Pts = [[34, DAY - 12], [62, DAY - 12], [58, DAY], [38, DAY]]; for (const [x, y] of [[40, 73], [46, 70.6], [52, 71], [57, 73.6], [49, 66.6], [43, 68]]) { h.fill(h.ring(x, y, 2.6, 2.6, 10), { c: q, w: 1.6, p: 0.78 }); h.oval(x, y, 2.9, 2.9, { w: 1.1 }); } h.fill(b, { c: "brown", w: 2, p: 0.6 }); h.shape(b, { w: 1.5 }); h.line([[35, DAY - 8], [61, DAY - 8]], { w: 1.1 }); h.line([[36, DAY - 4], [60, DAY - 4]], { w: 1.1 }); him(h, 18, DAY, c.me, { s: 1.8, mood: "happy", look: "r" }); h.line(h.ring(24, 78, 1.4, 1.4, 8), { c: q, w: 2, p: 1 });
  },
  splash(h, _d, c) { sky(h, false); ground(h); (["pink", "yellow", "purple", "red"] as const).forEach((q, i) => flower(h, 14 + i * 13, DAY, h.r(1.1, 1.5), q, i % 2 ? "many" : "round", i === 1 ? "orange" : "yellow")); can(h, 52, 48, 1.9, -0.5); for (let i = 0; i < 15; i += 1) { const x = h.r(16, 36); const y = h.r(50, 70); h.line([[x, y], [x - 0.7, y + 2.6]], { c: "blue", w: 1.3, p: 0.95 }); } you(h, 73, 33, 1.6, Math.PI + 0.7, true); him(h, 78, DAY, c.me, { s: 1.95, mood: "happy", look: "l" }); },
  moontree(h, _d, c) { sky(h, true); ground(h, DAY, "teal"); tree(h, 62, DAY, 2.5, "sky", "yellow"); for (const [x, y] of [[48, 47], [62, 41], [75, 52], [67, 58]]) { h.line([[x + 1.4, y - 2.4], [x - 1.4, y - 1], [x - 1.2, y + 1.6], [x + 1.6, y + 2.2]], { c: "yellow", w: 1.9, p: 1 }); } pops(h, 62, 48, 27, 14, "yellow", { w: 1.4 }); him(h, 22, DAY, c.me, { s: 2, mood: "wide", look: "r" }); write(h, "!", 28, 40, 11, { c: "red" }); },
  best(h, d, c) {
    const t = num(d.n).toLocaleString("en"); sky(h, true); const w = 74; write(h, t, 50, 21, 17, { c: "red", mid: true, most: w }); write(h, t, 50, 42, 11, { c: "blue", mid: true, most: w * 0.7 }); write(h, t, 17, 45, 6, { c: "green", mid: true, most: 22 });
    // A cup, with his name on it by rights.
    h.at(72, DAY, 1, () => { const p: Pts = [[-9, -28], [9, -28], [7, -15], [2, -10], [-2, -10], [-7, -15]]; h.shape(p, { c: "orange", w: 1.5 }); h.fill(p, { c: "yellow", w: 2, p: 0.8 }); for (const q of [-1, 1]) h.line([[q * 9, -26], [q * 14, -24], [q * 12.4, -17], [q * 7.4, -16]], { c: "orange", w: 1.7 }); h.line([[0, -10], [0, -4]], { c: "orange", w: 2.4 }); h.shape([[-6, -4], [6, -4], [7, 0], [-7, 0]], { c: "brown", w: 1.7 }); star(h, 0, -21, 3.4, { c: "red", w: 1.4, over: true }); }); him(h, 32, DAY, c.me, { s: 1.85, mood: "happy", look: "r" }); ground(h, DAY, "green", 3);
  },
  map(h, d, c) { h.fill([[5, 5], [95, 5], [95, 62], [5, 62]], { c: "blue", w: 3, p: 0.4, out: 1.6 }); h.fill([[5, 5], [95, 5], [95, 30], [5, 30]], { c: "purple", w: 3, p: 0.28, ang: 0.5 }); const p: Pts = [[16, 46], [28, 24], [42, 36], [55, 16], [68, 34], [84, 22], [78, 50]]; h.line(p, { c: "yellow", over: true, w: 1.3, p: 0.8 }, true); for (const [x, y] of p) star(h, x, y, 3.4, { over: true, w: 1.6, p: 1 }); for (let i = 0; i < 9; i += 1) h.dot(h.r(8, 92), h.r(8, 58), { c: "white", over: true, w: 1.3, p: 1 }); ground(h); him(h, 38, DAY, c.me, { s: 1.75, mood: "happy", look: "u" }); you(h, 66, 74, 1.4, 0.2); if (num(d.n) > 1) write(h, String(num(d.n)), 86, 71, 10, { c: "red", mid: true, most: 16 }); },
  made(h, _d, c) { h.line([[8, 72], [92, 72]], { c: "brown", w: 2.6, p: 0.95 }); h.line([[16, 72], [16, 92]], { c: "brown", w: 2.6, p: 0.95 }); h.line([[84, 72], [84, 92]], { c: "brown", w: 2.6, p: 0.95 }); him(h, 50, 72, c.me, { s: 1.9, mood: "happy" }); h.at(24, 71, 1, () => { h.shape([[-4, 0], [-4, -11], [4, -11], [4, 0]], { w: 1.4 }); h.fill([[-4, 0], [-4, -7], [4, -7], [4, 0]], { c: "sky", w: 1.7, p: 0.6 }); h.shape([[-2, -11], [0, -16], [2, -11]], { c: "orange", w: 1.6 }); h.line([[4, -10], [7, -5], [6, 1], [8, 7]], { c: "sky", w: 1.8 }); }); h.at(76, 71, 1, () => { (["red", "yellow", "green", "blue"] as const).forEach((q, i) => h.line([[-7 + i * 4, 0], [-8 + i * 5, -13]], { c: q, w: 2.4, p: 1 })); h.shape([[-8, 0], [-9, -7], [9, -7], [8, 0]], { w: 1.5 }); }); star(h, 50, 24, 9, { c: "yellow", w: 2.2 }); pops(h, 50, 24, 12, 10, "orange"); for (let i = 0; i < 14; i += 1) h.at(h.r(10, 90), h.r(76, 92), 1, () => h.line([[0, 0], [1.8, 0.4]], { c: h.pick(["red", "blue", "yellow", "green", "purple"]), w: 1.6, p: 0.95 }), h.r(0, 3)); },
  play(h, d, c) { sky(h, h.roll() < 0.25); h.line([[4, 84], [26, 72], [54, 67], [80, 74], [96, 84]], { c: "green", w: 1.8, p: 0.95 }); h.fill([[4, 85], [26, 73], [54, 68], [80, 75], [96, 85], [96, 94], [4, 94]], { c: "green", w: 2.6, p: 0.46 }); him(h, 38, 70, c.me, { s: 1.9, mood: h.pick(["happy", "sleep", "dots"]), look: "r" }); beastie(h, str(d.c), 65, 71, 2.3); const m = Array.isArray(d.more) ? d.more.map(str) : []; if (m[0]) beastie(h, m[0], 86, 82, 1.4); if (m[1]) beastie(h, m[1], 14, 83, 1.4, true); flower(h, 20, 78, 0.9, "yellow", "many", "orange"); flower(h, 90, 84, 0.8, "pink"); },
  pour(h, _d, c) { sky(h, true); ground(h, DAY, "blue", 0); jar(h, 62, 38, 1.75, -1.85); you(h, 77, 25, 1.7, Math.PI + 0.62, true, true); for (let i = 0; i < 6; i += 1) h.line([[48 - i * 0.6, 36 + i], [44 + i * 1.2, 46], [38 + i * 2.2, 58 + h.r(-3, 3)]], { c: i % 2 ? "yellow" : "gold", w: 2, p: 0.95 }); him(h, 42, DAY, c.me, { s: 2, mood: "happy", look: "u" }); dust(h, 42, 72, 23, 17, 40); h.fill([[18, DAY], [30, DAY - 4], [54, DAY - 4], [66, DAY]], { c: "yellow", w: 2, p: 0.8 }); },
  woke(h, _d, c) { h.fill([[4, 4], [96, 4], [96, 40], [4, 40]], { c: "purple", w: 3, p: 0.28, ang: 0.4 }); you(h, 62, 36, 2.7, Math.PI + 0.15, true, true); for (let i = 0; i < 11; i += 1) { const a = 0.35 + (i / 10) * 2.4; h.line([[62 + Math.cos(a) * 29, 32 + Math.sin(a) * 27], [62 + Math.cos(a) * 36, 32 + Math.sin(a) * 34]], { c: "yellow", w: 1.9, p: 0.95 }); } ground(h, DAY, "blue", 0); him(h, 30, DAY, c.me, { s: 2, mood: "wide", look: "r" }); h.line([[20, 48], [15, 44], [19, 42], [13, 38]], { c: "blue", w: 1.4 }, true); h.line([[11, 49], [20, 38]], { c: "red", w: 1.9, p: 0.95 }); },
  streak(h, d, c) { const n = Math.min(60, Math.max(7, num(d.n))); let i = 0; const spots: [number, number][] = []; for (const y of [8, 21, 74, 86]) for (let x = 8; x < 88; x += 14) spots.push([x, y]); for (const y of [34, 48, 61]) for (const x of [8, 78]) spots.push([x, y]); spots.sort(() => h.roll() - 0.5); for (const [x, y] of spots) { if (i >= n) break; const g = Math.min(5, n - i); for (let j = 0; j < Math.min(4, g); j += 1) h.line([[x + j * 2.4, y], [x + j * 2.4 + h.r(-0.4, 0.4), y + 8]], { c: h.pick(["blue", "red", "green", "purple"]), w: 1.4, p: 0.95 }); if (g === 5) h.line([[x - 1.4, y + 7], [x + 8.6, y + 1.4]], { w: 1.4, p: 0.95 }); i += g; } him(h, 38, 71, c.me, { s: 1.95, mood: "happy" }); you(h, 63, 58, 1.7, 0.15); },
  goal(h, d, c) { sky(h, false); place(h, "peaks", 56, DAY, 1.5); flag(h, 69, DAY - 47, 1, "red"); ground(h); write(h, num(d.n).toLocaleString("en"), 50, 24, 10, { c: "purple", mid: true, most: 60 }); him(h, 21, DAY, c.me, { s: 1.75, mood: "happy", look: "u" }); you(h, 86, 70, 1.45, 0.15, false, true); },
  grew(h, d, c) { sky(h, false); ground(h); beastie(h, str(d.c), 40, DAY, 3); h.at(70, DAY, 1, () => { h.shape([[-3, 0], [-3, -46], [3, -46], [3, 0]], { c: "brown", w: 1.6 }); h.fill([[-3, 0], [-3, -46], [3, -46], [3, 0]], { c: "yellow", w: 2, p: 0.42 }); for (let y = 5; y < 46; y += 5) h.line([[-3, -y], [y % 10 ? -1 : 1, -y]], { w: 1.1 }); }); h.line([[48, DAY - 32], [66, DAY - 32]], { c: "red", w: 1.7, p: 0.95 }); h.line([[61, DAY - 35], [66, DAY - 32], [61, DAY - 29]], { c: "red", w: 1.7, p: 0.95 }, true); him(h, 86, DAY, c.me, { s: 1.55, mood: "wide", look: "l" }); write(h, String(num(d.n)), 80, 38, 10, { c: "red" }); },
  quiet(h, d, c) {
    const w = num(d.way) % 5;
    if (w === 0 || w === 2) { sky(h, true); h.line([[8, 74], [92, 74]], { c: "grey", w: 1.6 }); const p: Pts = [[8, 74], [92, 74], [92, 90], [8, 90]]; h.shape(p, { c: "grey", w: 1.6 }); h.fill(p, { c: "sky", w: 2.4, p: 0.3 }); (["red", "yellow", "green", "purple"] as const).forEach((q, i) => h.fill([[16 + i * 20, 77], [26 + i * 20, 77], [26 + i * 20, 87], [16 + i * 20, 87]], { c: q, w: 1.9, p: 0.68 })); him(h, 58, 74, c.me, { s: 2.1, mood: "dots", look: "u" }); }
    else if (w === 3) { phone(h, 40, 50, 3.9, { apps: true }); him(h, 78, DAY, c.me, { s: 1.95, mood: "dots", look: "l" }); (["1", "2", "3", "4", "5", "6"] as const).forEach((q, i) => write(h, q, 30.6 + (i % 2) * 15.6, 27.5 + Math.floor(i / 2) * 14, 5.4, { c: "white", over: true, w: 1.3 })); }
    else if (w === 4) { sky(h, false); ground(h); you(h, 58, 56, 2.9, 0.1); him(h, 21, DAY, c.me, { s: 1.7, mood: "happy", look: "r" }); heart(h, 32, 47, 3.4); }
    else { sky(h, true); ground(h, DAY, "blue", 3); him(h, 46, DAY, c.me, { s: 2.3, mood: "sleep" }); zed(h, 62, 48, 6); zed(h, 70, 38, 8); zed(h, 80, 26, 11); }
  },
};
/** What each of his habits comes with. */
function prop(h: Hand, id: string, x: number, y: number) {
  h.at(x, y, 1, () => {
    switch (id) {
      case "nightcap": zed(h, -46, -42, 6); zed(h, -51, -53, 8); h.at(-28, -23.6, 2.3, () => { const p: Pts = [[-3.6, 0], [-1, -4.6], [4.4, -4.4], [6.6, -0.6], [3.4, -2], [3.6, 0]]; h.line([...p, p[0]], { c: "blue", w: 1.4 }); h.fill(p, { c: "blue", w: 1.6, p: 0.7 }); h.dot(6.8, -0.2, { c: "yellow", w: 2.6, p: 1 }); }); break;
      case "mug": { const p: Pts = [[-5, 0], [-5.4, -11], [5.4, -11], [5, 0]]; h.shape(p, { w: 1.4 }); h.fill(p, { c: "red", w: 1.9, p: 0.6 }); h.line([[5.2, -9], [9.4, -8], [8.6, -3], [5, -2.6]], { w: 1.5 }); for (const q of [-2.6, 0.4, 3.2]) h.line([[q, -13], [q + 1.4, -16], [q - 0.8, -19], [q + 0.8, -22]], { c: "grey", w: 1.2 }); } break;
      case "copycat": beastie(h, "alley-fox", 4, 0, 1.7); h.at(-28, -23.4, 2.3, () => { for (const s of [-1, 1]) { const p: Pts = [[s * 3.4, 0.4], [s * 3, -3.4], [s * 0.8, 0]]; h.shape(p, { w: 1.3 }); h.fill(p, { c: "orange", w: 1.4, p: 0.8 }); } }); break;
      case "hat": h.at(0, 0, 2, () => { h.line([[-5.6, -1.2], [-3, 0], [3, 0], [5.6, -1.2]], { c: "brown", w: 1.7, p: 0.95 }); const p: Pts = [[-2.7, -0.4], [-2.2, -4], [0, -3.6], [2.2, -4], [2.8, -0.4]]; h.line([...p, p[0]], { w: 1.3 }); h.fill(p, { c: "brown", w: 1.5, p: 0.7 }); }); break;
      case "can": can(h, 2, 0, 1.6); flower(h, -12, 0, 1.1, "pink"); break;
      case "cards": for (const [i, a] of [[-1, -0.35], [0, 0], [1, 0.35]] as const) h.at(i * 5, -4, 1, () => { h.shape([[-4, 0], [-4, -11], [4, -11], [4, 0]], { w: 1.3 }); heart(h, 0, -5.6, 1.9, { c: i ? "red" : "black", w: 1.1 }); }, a); break;
      case "map": case "stars": h.line([[-10, -24], [-3, -34], [5, -27], [12, -36]], { c: "yellow", w: 1.2 }, true); for (const [p, q] of [[-10, -24], [-3, -34], [5, -27], [12, -36]]) star(h, p, q, 2.6, { w: 1.4 }); h.line([[-6, 0], [0, -9], [6, 0]], { c: "brown", w: 1.7 }, true); h.line([[-5, -7], [6, -13]], { w: 3.4, p: 0.9 }); break;
      case "stones": for (const [q, w, t] of [[0, 7, 0], [-0.6, 5.4, -5], [0.4, 4, -9.6], [0, 2.6, -13.4]]) { h.oval(q, t - 2.4, w, 2.5, { w: 1.3 }); h.fill(h.ring(q, t - 2.4, w * 0.94, 2.3, 12), { c: "grey", w: 1.6, p: 0.5 }); } break;
      case "mallow": h.line([[-10, -4], [6, -14]], { c: "brown", w: 1.6 }); h.at(8, -15.4, 1, () => { h.shape([[-3, -2.6], [3, -2.6], [3, 2.6], [-3, 2.6]], { c: "peach", w: 1.8 }); h.fill([[-3, -2.6], [3, -2.6], [3, 2.6], [-3, 2.6]], { c: "peach", w: 1.6, p: 0.5 }); }, -0.5); for (const [w, t, c] of [[6, 15, "red"], [3.4, 10, "yellow"]] as const) { const p: Pts = [[10, 0], [10 - w, -3], [10 - w * 0.5, -t * 0.6], [10, -t], [10 + w * 0.7, -t * 0.55], [10 + w, -3]]; h.line([...p, p[0]], { c, w: 1.4 }); h.fill(p, { c, w: 1.7, p: 0.6 }); } break;
      case "seat": { h.line([[-6, 0], [-5, -16], [-5, -8], [6, -8], [6, 0]], { c: "brown", w: 2.4, p: 0.95 }, true); h.fill([[-5, -8], [6, -8], [6, -10.6], [-5, -10.6]], { c: "red", w: 1.8, p: 0.8 }); } break;
      case "present": present(h, 2, 0, 1); break;
      default: note(h, 0, -20, 3, { c: "blue" }); note(h, 10, -28, 2.4, { c: "red" });
    }
  });
}

// ---- the smaller things, squeezed in ----
/** One mark for each sort, about 12 across. */
function mark(h: Hand, { k, d }: Did, c: Ctx) {
  const w = { w: 1.05 };
  switch (k) {
    case "hatch": egg(h, 0, 5, 0.9, true); beastie(h, str(d.c), 0, 2, 0.95); break;
    case "bff": case "friend": case "play": case "grew": beastie(h, str(d.c), 0, 5, 1.15); break;
    case "came": case "went": case "romp": case "drop": case "ran": { const a = names(d)[0] ?? str(((Array.isArray(d.to) ? d.to[0] : null) as { name?: unknown } | null)?.name); him(h, 0, 5, c.who(a), { s: 0.82, mood: "happy" }); } break;
    case "letter": case "note": envelope(h, 0, 0, 0.85, h.r(-0.2, 0.2)); break;
    case "trip": case "chapter": place(h, str(d.to), 0, 5, 0.34); break;
    case "gift": case "habit": present(h, 0, 5, 0.6); break;
    case "bloom": { const [q, how, mid] = BLOOM[str(d.k)] ?? BLOOM.daisy; if (d.tree) tree(h, 0, 6, 0.6, q); else flower(h, 0, 6, 0.95, q, how, mid); } break;
    case "fruit": { const q = FRUIT[str(d.k)] ?? "red"; for (const [x, y] of [[-2.4, 1], [2.4, 1.6], [0, -2]]) { h.fill(h.ring(x, y, 1.8, 1.8, 9), { c: q, w: 1.3, p: 0.8 }); h.oval(x, y, 2, 2, w); } h.line([[0, -4], [1.4, -6.4]], { c: "green", w: 1.2 }); } break;
    case "splash": can(h, 0, 4, 0.7); break;
    case "best": case "goal": case "streak": write(h, String(num(d.n)), 0, -3, 6, { c: "red", mid: true, most: 15 }); break;
    case "map": h.line([[-5, 3], [-1, -3], [3, 1], [6, -4]], { c: "yellow", w: 0.9 }, true); for (const [x, y] of [[-5, 3], [-1, -3], [3, 1], [6, -4]]) star(h, x, y, 1.5, { w: 1 }); break;
    case "live": phone(h, 0, 0, 0.62, { live: true }); break;
    case "five": you(h, 0, 0, 0.72); break;
    case "pour": case "woke": jar(h, 0, 5, 0.8); break;
    case "race": him(h, 0, 5, c.who("Brent"), { s: 0.8, mood: "happy", turn: 0.3 }); zoom(h, -6, -1, 4); break;
    case "moontree": tree(h, 0, 6, 0.6, "sky", "yellow"); break;
    default: star(h, 0, 0, 4, { w: 1.3 });
  }
}
/** The things only this phone knows about: him, up the wrong way, wherever you'd put him. */
export function mischief(h: Hand, k: HereKind, me: Look) {
  if (k === "ceiling") { him(h, 50, 2.6, me, { s: 0.95, mood: "wide", turn: Math.PI }); write(h, "!", 58, 5, 6, { c: "red" }); }
  else if (k === "wall") him(h, 3, 46, me, { s: 0.9, mood: "wide", turn: Math.PI / 2 });
  else if (k === "hung") { h.line([[43, 3.5], [57, 3.5]], { c: "grey", w: 2, p: 0.95 }); him(h, 50, 19, me, { s: 0.9, mood: "wide", tip: [0, -17] }); }
  else if (k === "shook") { him(h, 50, 17, me, { s: 0.9, mood: "dizzy", turn: 0.3 }); for (const s of [-1, 1]) h.line([[50 + s * 8, 6], [50 + s * 10, 9], [50 + s * 8, 12], [50 + s * 10, 15]], { c: "orange", w: 1.2 }); }
  else if (k === "knocked") { h.at(50, 11, 1, () => { you(h, 0, 0, 0.75, 0.3); for (const r of [6.4, 8.6]) h.line([[-r, -4], [-r - 1, 0], [-r, 4]], { c: "orange", w: 1.2 }); }); }
  else { note(h, 44, 14, 1.7, { c: "red" }); note(h, 51, 11, 1.7, { c: "blue" }); note(h, 58, 14, 1.7, { c: "purple" }); }
}

// ---- the corner ----
/** The bottom corner of every page is one frame of him going over the moon. Flick through and he goes. */
export const REEL = 24;
export function corner(h: Hand, n: number) {
  const t = ((n - 1) % REEL) / REEL;
  h.at(90.4, 119.6, 1, () => {
    const o: How = { c: "blue", w: 0.62, p: 0.85, wob: 0.5 };
    h.line([[-7, 5], [7, 5.1]], o);
    const up = t < 0.25 || t > 0.8 ? 0 : Math.sin(((t - 0.25) / 0.55) * Math.PI);
    const x = -6 + t * 12;
    h.line([[1.4, -0.4], [-0.9, 0.7], [-0.8, 3], [1.4, 4.4], [0.5, 2.2], [1.4, -0.4]], { ...o, c: "orange" });
    h.at(x, 5 - up * 8.6, 1, () => { h.shape([[-1.3, -3.4], [1.3, -3.4], [1.3, -1.2], [-1.3, -1.2]], o); h.oval(0, -0.6, 0.6, 0.6, { ...o, c: "black" }); h.line([[0, -3.4], [-0.5 + Math.sin(t * 25) * 0.6, -5]], o); for (const s of [-1, 1]) h.dot(s * 0.5, -2.4, { ...o, w: 0.7 }); }, up ? ((t - 0.25) / 0.55) * Math.PI * 2 : 0);
    if (t > 0.42 && t < 0.72) for (const [a, b] of [[-5, -5.4], [5.4, -4.6], [0.6, -6.6]]) h.line([[a - 0.7, b], [a + 0.7, b]], { ...o, c: "yellow", w: 0.9 });
  });
}

// ---- a whole page ----
/** What he's got a word for: names and numbers. The rest's just what writing looks like. */
function word({ k, d }: Did, me: string): string {
  if (k === "birthday") return me;
  if (k === "ran") return (Array.isArray(d.to) ? d.to : []).map((x) => str((x as { name?: unknown })?.name))[0] ?? "";
  if (k === "race" || k === "gift" || k === "live") return "BRENT";
  if (k === "best" || k === "goal" || k === "streak") return String(num(d.n));
  return str(d.name);
}
/** Everything on it, in the order he put it down. The same page always comes out the same. */
export function draw(p: DiaryPage, o: { me: Look; name: string; here?: HereKind | null }): Stroke[] {
  const h = new Hand(p.seed);
  const c: Ctx = { me: p.him ? lookOf(p.him) : o.me, who: (n) => lookOf(p.who?.[n], n) };
  const S = SCENES[p.main.k] ?? SCENES.quiet;
  S(h, p.main.d, c);
  // Smaller ones go wherever there's room, and if there isn't any they don't go on.
  const busy = (x: number, y: number, r: number) => { let n = 0; for (const q of h.strokes) { for (let i = 0; i < q.xy.length; i += 6) if (Math.hypot(q.xy[i] - x, q.xy[i + 1] - y) < r) n += q.w > 1.7 ? 0.6 : 1; } return n; };
  if (o.here) { const k = o.here; if (k === "wall") mischief(h, k, c.me); else { let best = [0, Infinity]; for (const x of [-22, -12, 0, 12, 22]) { const n = busy(50 + x, 14, 10); if (n < best[1]) best = [x, n]; } h.at(best[0], 0, 1, () => mischief(h, k, c.me)); } }
  for (const b of p.bits) {
    let best: [number, number, number] | null = null;
    for (let y = 26; y <= 84; y += 7) for (const x of [10, 17, 83, 90, 50, 34, 66]) { const n = busy(x, y - 1, 8.5) + (x > 20 && x < 80 ? 3 : 0) + h.r(0, 2); if (!best || n < best[2]) best = [x, y, n]; }
    if (best && best[2] < 9) h.at(best[0], best[1], 0.82, () => mark(h, b, c));
  }
  // And underneath, what he's got to say about it.
  const w = word(p.main, o.name);
  const ink = h.pick(["black", "blue", "purple", "brown"] as const);
  if (plain(w)) {
    const wide = Math.min(40, (wideOf(w) * 11.6) / 1.6);
    const x = 8 + h.r(4, 30);
    if (x > 16) scrawl(h, 7, x - 2, 114, 9.4, { c: ink });
    const end = write(h, w, x, 102, 11.6, { c: h.pick(["red", "purple", "blue", "green"]), most: wide });
    if (end < 84) scrawl(h, end + 2.6, 94, 114, 9.4, { c: ink });
  } else scrawl(h, 7, 94, 114, 9.4, { c: ink });
  scrawl(h, 7, h.r(36, 74), 122, 6.4, { c: ink });
  corner(h, p.n);
  return h.strokes;
}
/** The front of it. He made that as well. */
export function cover(me: Look, name: string, seed = 77): Stroke[] {
  const h = new Hand(seed);
  h.fill([[16, 20], [84, 18], [85, 92], [15, 94]], { c: "white", w: 3, p: 0.9, over: true, gap: 1.2 });
  h.fill([[16, 20], [84, 18], [85, 92], [15, 94]], { c: "sky", w: 3, p: 0.36, over: true });
  h.shape([[15, 19], [85, 17], [86, 93], [14, 95]], { c: "red", w: 2.2, p: 0.95, over: true });
  him(h, 50, 88, me, { s: 3.7, mood: "happy" });
  star(h, 26, 32, 5, { w: 2, over: true }); star(h, 76, 30, 4, { w: 1.8, over: true }); heart(h, 25, 54, 4, { over: true }); note(h, 77, 52, 2.8, { c: "blue", over: true });
  write(h, "GEORGIE", 50, 101, 14, { c: "white", mid: true, most: 78, over: true, w: 2.6 });
  void name; void critter;
  return h.strokes;
}
