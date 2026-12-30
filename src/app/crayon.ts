import { dice } from "../lib/home/diary";

/**
 * Real crayons, near enough. The paper has a tooth to it, and wax only sticks to the high bits unless you lean on it, so every
 * stroke is drawn in little tiles of wax with the paper showing through. The holes always line up with the paper, whatever the
 * colour, and one colour over another mixes the way crayons do. Everything's a list of strokes, so a page can be drawn all at
 * once or watched going down one line at a time.
 */
/** The box he's got. Fifteen, and the gold one's special. */
export const BOX = { black: "#2f2a33", brown: "#80502c", red: "#d93a2e", orange: "#f0782a", yellow: "#f9c81c", green: "#3f9c40", teal: "#1f9f96", blue: "#2c62c6", sky: "#63b2ea", purple: "#7a48b4", pink: "#ee76a4", peach: "#f0ae84", grey: "#878a96", gold: "#d79d1e", white: "#fffdf6" } as const;
export type Wax = keyof typeof BOX;
export type Stroke = { c: Wax; /** How wide, in hundredths of the page. */ w: number; /** How hard he's leaning, 0 to 1. */ p: number; xy: number[]; /** Straight over the top, instead of mixing in. */ over?: boolean };
/** A page is this many across and down. */
export const WIDE = 100, TALL = 128;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** The crayon that's the nearest thing he's got to a colour. */
export function nearest(hex: string | undefined, not: Wax[] = ["white"]): Wax {
  if (!hex || !/^#[0-9a-f]{6}/i.test(hex)) return "grey";
  const lab = (h: string) => { const [r, g, b] = rgb(h).map((v) => (v / 255) ** 2.2); const l = Math.cbrt(0.412 * r + 0.536 * g + 0.051 * b), m = Math.cbrt(0.212 * r + 0.681 * g + 0.107 * b), s = Math.cbrt(0.088 * r + 0.282 * g + 0.63 * b); return [0.21 * l + 0.794 * m - 0.004 * s, 1.978 * l - 2.429 * m + 0.451 * s, 0.026 * l + 0.783 * m - 0.809 * s]; };
  const [a, b, c] = lab(hex);
  let best: Wax = "grey";
  let far = Infinity;
  for (const k of Object.keys(BOX) as Wax[]) { if (not.includes(k) || k === "gold") continue; const [x, y, z] = lab(BOX[k]); const d = (a - x) ** 2 * 0.7 + (b - y) ** 2 * 2.2 + (c - z) ** 2 * 2.2; if (d < far) { far = d; best = k; } }
  return best;
}

// ---- paper ----
const SIDE = 384;
let tooth: Float32Array | null = null;
/** How high the paper is, everywhere, 0 to 1. It joins up with itself on every side. */
function paper(): Float32Array {
  if (tooth) return tooth;
  const roll = dice(90210);
  const out = new Float32Array(SIDE * SIDE);
  const layer = (cells: number, amp: number, stretch = 1) => {
    const [cx, cy] = [cells, Math.round(cells * stretch)];
    const g = Float32Array.from({ length: cx * cy }, () => roll());
    const ease = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < SIDE; y += 1) {
      const v = (y / SIDE) * cy; const j = Math.floor(v); const fy = ease(v - j);
      for (let x = 0; x < SIDE; x += 1) {
        const u = (x / SIDE) * cx; const i = Math.floor(u); const fx = ease(u - i);
        const q = (a: number, b: number) => g[((b + cy) % cy) * cx + ((a + cx) % cx)];
        out[y * SIDE + x] += amp * ((q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy);
      }
    }
  };
  layer(24, 0.16); layer(96, 0.3, 1.25); layer(150, 0.34, 0.8); layer(SIDE, 0.34);
  // Evened out, so "a third of the paper" really is a third of it.
  const order = Float32Array.from(out).sort();
  for (let i = 0; i < out.length; i += 1) { let lo = 0; let hi = order.length; const v = out[i]; while (lo < hi) { const m = (lo + hi) >> 1; if (order[m] < v) lo = m + 1; else hi = m; } out[i] = lo / order.length; }
  return (tooth = out);
}
const tiles = new Map<string, HTMLCanvasElement>();
/** A square of one crayon rubbed on the paper at one weight. */
function tile(c: Wax, weight: 0 | 1 | 2): HTMLCanvasElement {
  const key = `${c}${weight}`;
  const had = tiles.get(key);
  if (had) return had;
  const t = paper();
  const el = document.createElement("canvas");
  el.width = el.height = SIDE;
  const x = el.getContext("2d")!;
  const d = x.createImageData(SIDE, SIDE);
  const [r, g, b] = rgb(BOX[c]);
  // Holes at the bottom of the paper, and wax a bit thinner on the way down to them.
  const [low, high, most] = ([[0.56, 0.8, 0.8], [0.3, 0.58, 0.92], [0.07, 0.3, 0.98]] as const)[weight];
  const roll = dice(c.length * 97 + weight * 13 + c.charCodeAt(0));
  for (let i = 0; i < t.length; i += 1) {
    const k = Math.min(1, Math.max(0, (t[i] - low) / (high - low)));
    const speck = (roll() - 0.5) * 26 + (t[i] - 0.5) * -26;
    const shine = c === "gold" && roll() > 0.965 ? 90 : 0;
    d.data[i * 4] = Math.min(255, Math.max(0, r + speck + shine)); d.data[i * 4 + 1] = Math.min(255, Math.max(0, g + speck + shine)); d.data[i * 4 + 2] = Math.min(255, Math.max(0, b + speck * 0.9 + shine * 0.7));
    d.data[i * 4 + 3] = 255 * k * k * (3 - 2 * k) * most;
  }
  x.putImageData(d, 0, 0);
  tiles.set(key, el);
  return el;
}
/** The paper, before he's got to it. Lines at the bottom for the writing, the sort with a dotted one in the middle. */
export function sheet(x: CanvasRenderingContext2D, w: number, h: number, lines = true) {
  x.fillStyle = "#fbf4e3";
  x.fillRect(0, 0, w, h);
  const t = paper();
  const el = document.createElement("canvas");
  el.width = el.height = SIDE;
  const c = el.getContext("2d")!;
  const d = c.createImageData(SIDE, SIDE);
  const roll = dice(4);
  // Lit from the top left, so the bumps have a side to them, and there's a fibre here and there.
  for (let y = 0; y < SIDE; y += 1) for (let i = 0; i < SIDE; i += 1) { const a = t[y * SIDE + i] - t[((y + 1) % SIDE) * SIDE + ((i + 1) % SIDE)]; const q = (y * SIDE + i) * 4; d.data[q] = a > 0 ? 255 : 96; d.data[q + 1] = a > 0 ? 252 : 74; d.data[q + 2] = a > 0 ? 240 : 40; d.data[q + 3] = Math.min(26, Math.abs(a) * 42); if (roll() > 0.9994) { d.data[q] = 140; d.data[q + 1] = 110; d.data[q + 2] = 70; d.data[q + 3] = 70; } }
  c.putImageData(d, 0, 0);
  x.fillStyle = x.createPattern(el, "repeat")!;
  x.fillRect(0, 0, w, h);
  const u = w / WIDE;
  if (lines) {
    x.lineWidth = Math.max(1, u * 0.22);
    for (const [y, dash] of [[101, 0], [107.5, 1], [114, 0], [122, 0]] as const) { x.strokeStyle = dash ? "rgba(92,140,206,.42)" : "rgba(82,130,200,.55)"; x.setLineDash(dash ? [u * 1.7, u * 1.5] : []); x.beginPath(); x.moveTo(u * 5, y * u); x.lineTo(w - u * 5, y * u); x.stroke(); }
    x.setLineDash([]);
  }
  // A bit darker round the edges, the way paper goes.
  const g = x.createRadialGradient(w / 2, h * 0.45, w * 0.35, w / 2, h / 2, h * 0.78);
  g.addColorStop(0, "rgba(120,80,30,0)"); g.addColorStop(1, "rgba(120,80,30,.13)");
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
}

// ---- putting it down ----
const LAYER = [[1, 0, 0.9], [0.66, 1, 1], [0.4, 2, 1]] as const;
/** Bits of one stroke, from one point along it to another, onto a clear layer. */
export function wax(x: CanvasRenderingContext2D, s: Stroke, u: number, from = 0, to = s.xy.length / 2 - 1) {
  x.lineCap = "round"; x.lineJoin = "round";
  const P = (i: number, off: number): [number, number] => [s.xy[i * 2] * u + off, s.xy[i * 2 + 1] * u + off * 0.6];
  if (s.over) { x.globalAlpha = 0.86 * s.p; x.strokeStyle = BOX[s.c]; x.lineWidth = Math.max(0.6, s.w * u * 0.8); x.beginPath(); const a = Math.max(0, Math.floor(from)), b = Math.min(s.xy.length / 2 - 1, to); x.moveTo(...P(a, 0)); for (let i = a + 1; i <= b; i += 1) x.lineTo(...P(i, 0)); if (b === a) x.lineTo(P(a, 0)[0] + 0.01, P(a, 0)[1]); x.stroke(); }
  LAYER.forEach(([wide, weight, a], n) => {
    // Leaning on it fills the middle in. Going easy only catches the tops.
    if (n === 2 && s.p < 0.42) return;
    const w = Math.max(0.6, s.w * u * wide * (n === 2 ? 0.55 + s.p * 0.9 : 0.72 + s.p * 0.42));
    x.globalAlpha = a * (n === 0 ? 0.5 + s.p * 0.5 : n === 1 ? 0.62 + s.p * 0.38 : Math.min(1, s.p));
    x.strokeStyle = x.createPattern(tile(s.c, weight), "repeat")!;
    x.lineWidth = w;
    const off = n === 1 ? s.w * u * 0.05 : 0;
    x.beginPath();
    const first = Math.max(0, Math.floor(from));
    const last = Math.min(s.xy.length / 2 - 1, to);
    x.moveTo(...P(first, off));
    for (let i = first + 1; i <= last; i += 1) x.lineTo(...P(i, off));
    if (last === first) x.lineTo(P(first, off)[0] + 0.01, P(first, off)[1]);
    x.stroke();
  });
  x.globalAlpha = 1;
}
const spare: { el: HTMLCanvasElement | null } = { el: null };
/** Presses a layer into the page. */
export function press(x: CanvasRenderingContext2D, layer: HTMLCanvasElement, s: Stroke, u: number) {
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.xy.length; i += 2) { a = Math.min(a, s.xy[i]); c = Math.max(c, s.xy[i]); b = Math.min(b, s.xy[i + 1]); d = Math.max(d, s.xy[i + 1]); }
  const pad = s.w * 1.2 + 1;
  const l = Math.max(0, Math.floor((a - pad) * u)), t = Math.max(0, Math.floor((b - pad) * u)), w = Math.min(layer.width - l, Math.ceil((c - a + pad * 2) * u)), h = Math.min(layer.height - t, Math.ceil((d - b + pad * 2) * u));
  if (w <= 0 || h <= 0) return;
  x.globalCompositeOperation = s.over ? "source-over" : "multiply";
  x.drawImage(layer, l, t, w, h, l, t, w, h);
  x.globalCompositeOperation = "source-over";
  layer.getContext("2d")!.clearRect(l, t, w, h);
}
/** The whole lot, straight off. */
export function drawAll(x: CanvasRenderingContext2D, all: Stroke[], u: number) {
  const el = (spare.el ??= document.createElement("canvas"));
  el.width = x.canvas.width; el.height = x.canvas.height;
  const l = el.getContext("2d")!;
  for (const s of all) { wax(l, s, u); press(x, el, s, u); }
  el.width = el.height = 1;
}

// ---- the hand that's holding it ----
type Pts = [number, number][];
type M = [number, number, number, number, number, number];
export type How = { c?: Wax; w?: number; p?: number; /** How shaky. 1 is him on an ordinary day. */ wob?: number; over?: boolean };
/** Draws like he does: nothing's quite straight, circles go round a bit too far, and he colours outside the lines. */
export class Hand {
  strokes: Stroke[] = [];
  roll: () => number;
  private m: M = [1, 0, 0, 1, 0, 0];
  private k = 1;
  constructor(seed: number) { this.roll = dice(seed); }
  r(a: number, b: number) { return a + this.roll() * (b - a); }
  pick<T>(all: readonly T[]): T { return all[Math.floor(this.roll() * all.length)]; }
  /** Everything inside is drawn round there, that much bigger, turned that far. */
  at(x: number, y: number, s: number, f: () => void, turn = 0, flip = false) {
    const was = this.m; const k = this.k;
    const [c, n] = [Math.cos(turn) * s, Math.sin(turn) * s];
    const [a, b, cc, d, e, g] = was;
    const q: M = [flip ? -c : c, flip ? -n : n, -n, c, x, y];
    this.m = [a * q[0] + cc * q[1], b * q[0] + d * q[1], a * q[2] + cc * q[3], b * q[2] + d * q[3], a * x + cc * y + e, b * x + d * y + g];
    this.k = k * s;
    f();
    this.m = was; this.k = k;
  }
  /** Through these, smoothly. `raw` leaves the corners in. */
  line(pts: Pts, o: How = {}, raw = false) {
    if (pts.length < 2) return;
    const [a, b, c, d, e, f] = this.m;
    const P = pts.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f] as [number, number]);
    const out: number[] = [];
    const wob = (o.wob ?? 1) * Math.min(1, 0.35 + this.k * 0.05) * 0.42;
    const [q1, q2, h1, h2] = [this.r(0, 9), this.r(0, 9), this.r(0.16, 0.3), this.r(0.16, 0.3)];
    let run = 0;
    let last: [number, number] | null = null;
    const put = (x: number, y: number) => {
      if (last) { const l = Math.hypot(x - last[0], y - last[1]); if (l < 0.34) return; run += l; }
      last = [x, y];
      out.push(+(x + (Math.sin(run * h1 + q1) + Math.sin(run * h1 * 2.7 + q2) * 0.45) * wob).toFixed(2), +(y + (Math.cos(run * h2 + q2) + Math.sin(run * h2 * 3.1 + q1) * 0.45) * wob).toFixed(2));
    };
    for (let i = 0; i < P.length - 1; i += 1) {
      const [p0, p1, p2, p3] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
      const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.9));
      for (let j = i ? 1 : 0; j <= n; j += 1) { const t = j / n; if (raw) { put(p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t); continue; } const t2 = t * t, t3 = t2 * t; const g = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3); put(g(0), g(1)); }
    }
    if (out.length < 4) { const [x, y] = [out[0], out[1]]; out.push(x + 0.3, y + 0.1); }
    this.strokes.push({ c: o.c ?? "black", w: o.w ?? 1.15, p: o.p ?? this.r(0.62, 0.85), xy: out, ...(o.over && { over: true }) });
  }
  /** Corners and all, and he goes a bit past where he started. */
  shape(pts: Pts, o: How = {}, raw = true) { const past = pts[0].map((v, i) => v + (pts[1][i as 0 | 1] - v) * 0.12) as [number, number]; this.line([...pts, pts[0], past], o, raw); }
  /** Points round an oval. */
  ring(x: number, y: number, rx: number, ry = rx, n = 14, from = 0): Pts { return Array.from({ length: n }, (_, i) => { const a = from + (i / n) * Math.PI * 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; }); }
  oval(x: number, y: number, rx: number, ry = rx, o: How = {}) {
    const from = this.r(-2.4, -1);
    const n = 15;
    const e = this.r(-0.05, 0.07);
    this.line(Array.from({ length: n + 3 }, (_, i) => { const a = from + (i / n) * Math.PI * 2; const g = 1 + (i / n) * e; return [x + Math.cos(a) * rx * g, y + Math.sin(a) * ry * g]; }), o);
  }
  dot(x: number, y: number, o: How = {}) { this.line([[x, y], [x + 0.25 / this.k, y + 0.12 / this.k]], { wob: 0, ...o }); }
  /** Coloured in, back and forth, without stopping, and not all that carefully. */
  fill(poly: Pts, o: How & { gap?: number; ang?: number; out?: number } = {}) {
    const w = o.w ?? 1.9;
    const [a, b, c, d, e, f] = this.m;
    const P = poly.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f] as [number, number]);
    const ang = o.ang ?? this.r(-0.95, -0.5);
    const [C, S] = [Math.cos(-ang), Math.sin(-ang)];
    const R = P.map(([x, y]) => [x * C - y * S, x * S + y * C] as [number, number]);
    const ys = R.map((p) => p[1]);
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    const gap = o.gap ?? w * 0.62;
    const over = o.out ?? 0.35;
    const runs: Pts[] = [];
    let open: Pts[] = [];
    let left = true;
    for (let y = lo + gap * 0.5; y < hi; y += gap * this.r(0.82, 1.18)) {
      const xs: number[] = [];
      for (let i = 0; i < R.length; i += 1) { const [p, q] = [R[i], R[(i + 1) % R.length]]; if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }
      xs.sort((p, q) => p - q);
      const spans: [number, number][] = [];
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.25) spans.push([xs[i], xs[i + 1]]);
      if (spans.length !== open.length) { runs.push(...open); open = spans.map(() => []); left = true; }
      spans.forEach(([p, q], i) => { const o1 = this.r(-0.2, over) + (this.roll() < 0.07 ? 0.9 : 0); const o2 = this.r(-0.2, over) + (this.roll() < 0.07 ? 0.9 : 0); const [m, n]: Pts = [[p - o1 + w * 0.36, y + this.r(-0.12, 0.12)], [q + o2 - w * 0.36, y + this.r(-0.12, 0.12)]]; if (m[0] > n[0]) m[0] = n[0] = (p + q) / 2; open[i].push(...((left ? [m, n] : [n, m]) as Pts)); });
      left = !left;
    }
    runs.push(...open);
    const p = o.p ?? this.r(0.34, 0.5);
    for (const r of runs) {
      if (!r.length) continue;
      if (r.length === 1) r.push([r[0][0] + 0.2, r[0][1]]);
      const back = r.map(([x, y]) => [x * C + y * S, -x * S + y * C] as [number, number]);
      const was = this.m; this.m = [1, 0, 0, 1, 0, 0];
      this.line(back, { c: o.c, w, p, wob: 0.35, over: o.over }, true);
      this.m = was;
    }
  }
  /** Where something is on the page, from in here. */
  here(x: number, y: number): [number, number] { const [a, b, c, d, e, f] = this.m; return [a * x + c * y + e, b * x + d * y + f]; }
}

// ---- writing ----
/** Capitals, the way you do them when you've only just learned. Every one's in a box that's 1 across and 1.6 down. */
const ABC: Record<string, number[][]> = {
  A: [[0, 1.6, 0.5, 0, 1, 1.6], [0.2, 1, 0.8, 1]], B: [[0, 0, 0, 1.6], [0, 0, 0.7, 0.05, 0.75, 0.6, 0, 0.75], [0, 0.75, 0.9, 0.85, 0.9, 1.5, 0, 1.6]], C: [[0.95, 0.25, 0.5, 0, 0.05, 0.5, 0.05, 1.1, 0.5, 1.6, 0.95, 1.35]], D: [[0, 0, 0, 1.6], [0, 0, 0.8, 0.2, 0.95, 0.8, 0.8, 1.4, 0, 1.6]], E: [[0.9, 0, 0, 0, 0, 1.6, 0.95, 1.6], [0, 0.8, 0.7, 0.8]], F: [[0.95, 0, 0, 0, 0, 1.6], [0, 0.8, 0.7, 0.8]],
  G: [[0.95, 0.25, 0.5, 0, 0.05, 0.5, 0.05, 1.1, 0.5, 1.6, 0.95, 1.35, 0.95, 0.9, 0.55, 0.9]], H: [[0, 0, 0, 1.6], [0.95, 0, 0.95, 1.6], [0, 0.8, 0.95, 0.8]], I: [[0.5, 0, 0.5, 1.6]], J: [[0.8, 0, 0.8, 1.2, 0.45, 1.6, 0.05, 1.3]], K: [[0, 0, 0, 1.6], [0.9, 0, 0.05, 0.85, 0.95, 1.6]], L: [[0, 0, 0, 1.6, 0.9, 1.6]], M: [[0, 1.6, 0.1, 0, 0.5, 0.9, 0.95, 0, 1.05, 1.6]], N: [[0, 1.6, 0, 0, 0.95, 1.6, 0.95, 0]],
  O: [[0.5, 0, 0.05, 0.4, 0.05, 1.2, 0.5, 1.6, 0.95, 1.2, 0.95, 0.4, 0.5, 0, 0.35, 0.05]], P: [[0, 1.6, 0, 0], [0, 0, 0.9, 0.1, 0.9, 0.75, 0, 0.9]], Q: [[0.5, 0, 0.05, 0.4, 0.05, 1.2, 0.5, 1.6, 0.95, 1.2, 0.95, 0.4, 0.5, 0], [0.6, 1.1, 1.05, 1.7]], R: [[0, 1.6, 0, 0], [0, 0, 0.9, 0.1, 0.85, 0.75, 0.05, 0.85, 0.95, 1.6]], S: [[0.9, 0.2, 0.5, 0, 0.05, 0.35, 0.45, 0.8, 0.9, 1.2, 0.5, 1.6, 0, 1.4]], T: [[0, 0, 1, 0], [0.5, 0, 0.5, 1.6]], U: [[0, 0, 0.05, 1.2, 0.5, 1.6, 0.95, 1.2, 0.95, 0]],
  V: [[0, 0, 0.5, 1.6, 1, 0]], W: [[0, 0, 0.25, 1.6, 0.5, 0.7, 0.8, 1.6, 1.05, 0]], X: [[0, 0, 0.95, 1.6], [0.95, 0, 0, 1.6]], Y: [[0, 0, 0.5, 0.8], [1, 0, 0.4, 1.6]], Z: [[0, 0, 0.95, 0, 0, 1.6, 0.95, 1.6]],
  0: [[0.5, 0, 0.1, 0.5, 0.1, 1.1, 0.5, 1.6, 0.9, 1.1, 0.9, 0.5, 0.5, 0]], 1: [[0.2, 0.35, 0.55, 0, 0.55, 1.6]], 2: [[0.05, 0.4, 0.45, 0, 0.9, 0.4, 0.05, 1.6, 0.95, 1.6]], 3: [[0.05, 0.15, 0.8, 0.1, 0.4, 0.7, 0.9, 1.1, 0.5, 1.6, 0, 1.4]], 4: [[0.7, 1.6, 0.7, 0, 0, 1.05, 1, 1.05]], 5: [[0.9, 0, 0.1, 0, 0.05, 0.7, 0.7, 0.7, 0.85, 1.2, 0.45, 1.6, 0, 1.4]], 6: [[0.8, 0, 0.1, 0.8, 0.1, 1.3, 0.5, 1.6, 0.9, 1.25, 0.5, 0.85, 0.12, 1.1]], 7: [[0, 0, 0.95, 0, 0.35, 1.6]], 8: [[0.5, 0.75, 0.1, 0.4, 0.5, 0, 0.88, 0.4, 0.5, 0.75, 0.05, 1.2, 0.5, 1.6, 0.95, 1.2, 0.5, 0.75]], 9: [[0.85, 0.5, 0.45, 0.8, 0.1, 0.4, 0.5, 0, 0.88, 0.4, 0.75, 1.6]],
  "+": [[0.5, 0.45, 0.5, 1.25], [0.1, 0.85, 0.9, 0.85]], "-": [[0.15, 0.85, 0.85, 0.85]], "!": [[0.5, 0, 0.48, 1.05], [0.48, 1.5, 0.5, 1.56]], ",": [[0.5, 1.45, 0.35, 1.9]], ".": [[0.48, 1.5, 0.52, 1.56]], "?": [[0.1, 0.35, 0.5, 0, 0.9, 0.4, 0.5, 0.8, 0.5, 1.1], [0.48, 1.5, 0.5, 1.56]], "&": [[0.95, 1.6, 0.2, 0.5, 0.45, 0, 0.7, 0.4, 0.05, 1.2, 0.4, 1.6, 0.95, 1]],
};
const NARROW = new Set("I1!,.");
export const canWrite = (s: string) => [...plain(s)].some((c) => ABC[c]);
/** Names come with all sorts in them. He does the letters he knows. */
export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 +\-!,.?&]/g, "").replace(/\s+/g, " ").trim();
export const wideOf = (s: string) => [...plain(s)].reduce((t, c) => t + (c === " " ? 0.7 : NARROW.has(c) ? 0.8 : 1.32), 0);
/** Writes it, that tall, and no wider than there's room for. Some of them come out backwards. */
export function write(h: Hand, text: string, x: number, y: number, size: number, o: How & { most?: number; mid?: boolean } = {}) {
  const t = plain(text);
  const k0 = size / 1.6;
  const k = Math.min(k0, o.most ? o.most / Math.max(0.1, wideOf(t)) : k0);
  let at = o.mid ? x - (wideOf(t) * k) / 2 : x;
  for (const c of t) {
    if (c === " ") { at += 0.7 * k; continue; }
    const g = ABC[c];
    if (!g) continue;
    const back = "SNEZ37J".includes(c) && h.roll() < 0.16;
    const s = k * h.r(0.9, 1.1);
    h.at(at + (back ? s : 0) + (NARROW.has(c) ? -0.18 * k : 0), y + size - s * 1.6 + h.r(-0.07, 0.07) * k, s, () => { for (const l of g) { const p: Pts = []; for (let i = 0; i < l.length; i += 2) p.push([l[i], l[i + 1]]); const sharp = "AEFHIKLMNTVWXYZ147+-!.,".includes(c); h.line(p, { w: Math.max(0.8, k * 0.23), p: 0.8, wob: 0.55, ...o }, sharp); } }, h.r(-0.07, 0.07), back);
    at += (NARROW.has(c) ? 0.8 : 1.32) * k;
  }
  return at;
}
/** What the rest of it looks like when you can't write yet and you're not going to let that stop you. */
export function scrawl(h: Hand, x: number, to: number, y: number, tall: number, o: How = {}) {
  let at = x;
  while (at < to - 3) {
    const end = Math.min(to, at + h.r(7, 17));
    const p: Pts = [];
    let i = 0;
    for (let q = at; q < end; q += h.r(0.8, 1.35)) { const up = i % 2 ? 0 : -tall * (h.roll() < 0.18 ? 1 : h.r(0.34, 0.56)); p.push([q, y + up + h.r(-0.12, 0.12)]); if (h.roll() < 0.22) p.push([q - 0.7, y - tall * 0.2]); i += 1; }
    if (p.length > 2) h.line(p, { w: 0.78, p: 0.72, wob: 0.4, ...o });
    at = end + h.r(1.8, 3);
  }
}
/** How long a stroke would take him, more or less, in seconds. */
export const slow = (s: Stroke) => { let l = 0; for (let i = 2; i < s.xy.length; i += 2) l += Math.hypot(s.xy[i] - s.xy[i - 2], s.xy[i + 1] - s.xy[i - 1]); return 0.05 + l / 260; };
