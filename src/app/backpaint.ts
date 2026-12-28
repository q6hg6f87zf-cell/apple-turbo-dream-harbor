import type { Season } from "../lib/home/backdrop";
import { heaven, lookFor, moonOver, nightAt, turned, type Heaven, type Spot } from "./skymap";

/**
 * Every wallpaper that isn't a picture, painted straight onto a canvas. The still ones are painted once and left alone.
 * The moving ones run at half speed or less, stop when nobody's looking, and hold still for anybody who's asked for that.
 */
type X = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const rng = (n: number) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
const part = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** From one colour towards another. */
const mix = (a: string, b: string, k: number) => { const [p, q] = [part(a), part(b)]; return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(",")})`; };
const see = (a: string, k: number) => `rgba(${part(a).join(",")},${k})`;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const down = (x: X, h: number, stops: [number, string][]) => { const g = x.createLinearGradient(0, 0, 0, h); for (const [a, c] of stops) g.addColorStop(a, c); return g; };
const ball = (x: X, X0: number, Y0: number, r: number, c: string, k: number) => { const g = x.createRadialGradient(X0, Y0, 0, X0, Y0, r); g.addColorStop(0, see(c, k)); g.addColorStop(0.5, see(c, k * 0.32)); g.addColorStop(1, see(c, 0)); x.fillStyle = g; x.fillRect(X0 - r, Y0 - r, r * 2, r * 2); };
/** Smooth hills, the same every time for the same seed. */
const hill = (seed: number) => { const r = rng(seed * 7919 + 11); const w = Array.from({ length: 5 }, (_, i) => [0.6 + i * 0.9 + r() * 0.8, r() * TAU, 1 / (1 + i * 0.9)]); return (u: number) => w.reduce((s, [f, p, a]) => s + Math.sin(u * f * 2.4 + p) * a, 0) / 2.2; };

// ---- the still ones ----
const DRAW: Record<string, (x: X, w: number, h: number, c: string, d: string) => void> = {
  plain(x, w, h, c) { x.fillStyle = c; x.fillRect(0, 0, w, h); },
  fade(x, w, h, c, d) { x.fillStyle = down(x, h, [[0, c], [1, d]]); x.fillRect(0, 0, w, h); },
  glow(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    const m = Math.max(w, h);
    ball(x, w * 0.12, h * 0.14, m * 0.5, d, 0.75); ball(x, w * 1.02, h * 0.42, m * 0.42, mixHex(d, "#ffffff", 0.24), 0.5); ball(x, w * 0.2, h * 0.86, m * 0.5, mixHex(d, c, 0.35), 0.8);
  },
  ridge(x, w, h, c, d) {
    x.fillStyle = down(x, h, [[0, c], [0.62, mix(c, d, 0.72)], [1, mix(c, d, 0.9)]]); x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i += 1) {
      const f = hill(i + 3), g = hill(i + 31), y0 = h * (0.46 + i * 0.095);
      x.beginPath(); x.moveTo(0, h);
      for (let k = 0; k <= 90; k += 1) { const u = k / 90; x.lineTo(u * w, y0 - f(u * 1.4 * Math.min(2, w / h + 0.6)) * h * 0.05 - Math.abs(g(u * 3)) * h * 0.028); }
      x.lineTo(w, h); x.closePath(); x.fillStyle = mix(d, c, 0.2 + i * 0.15); x.fill();
    }
  },
  moonrise(x, w, h, c, d) {
    x.fillStyle = down(x, h, [[0, c], [0.75, mix(c, d, 0.34)], [1, mix(c, d, 0.5)]]); x.fillRect(0, 0, w, h);
    const r = Math.min(w * 0.33, h * 0.24), cx = w / 2, cy = h * 0.44;
    ball(x, cx, cy, r * 2.4, d, 0.34);
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip();
    x.fillStyle = down(x, cy + r, [[0, "#fff3d4"], [clamp((cy - r) / (cy + r)), mix(d, "#fff3d4", 0.7)], [1, d]]); x.fillRect(cx - r, cy - r, r * 2, r * 2);
    // Cut into bands by the water.
    x.fillStyle = mix(c, d, 0.3); for (let i = 0; i < 7; i += 1) { const y = cy + r * (0.06 + i * 0.145); x.fillRect(cx - r, y, r * 2, r * (0.018 + i * 0.0125)); }
    x.restore();
    const at = cy + r * 1.06;
    for (let i = 0; i < 26; i += 1) { const u = i / 26, q = rng(i + 5), len = r * (1.9 - u * 1.2) * (0.35 + q() * 0.65); x.fillStyle = see(d, 0.5 * (1 - u)); x.fillRect(cx - len / 2 + (q() - 0.5) * r * 0.5, at + u * u * h * 0.34 + i * h * 0.004, len, Math.max(1, h * 0.0022)); }
  },
  pinewood(x, w, h, c, d) {
    x.fillStyle = down(x, h, [[0, c], [0.7, mix(c, d, 0.62)], [1, mix(c, d, 0.85)]]); x.fillRect(0, 0, w, h);
    for (let l = 0; l < 4; l += 1) {
      const r = rng(l * 97 + 13), y0 = h * (0.6 + l * 0.105), t = h * (0.075 + l * 0.038), f = hill(l + 9);
      x.fillStyle = mix(d, c, 0.3 + l * 0.22); x.beginPath(); x.moveTo(0, h); x.lineTo(0, y0);
      for (let u = -0.05; u < 1.05;) {
        const s = t * (0.6 + r() * 0.75), b = s * 0.34, X0 = u * w, Y = y0 + f(u * 2) * h * 0.012;
        x.lineTo(X0 - b, Y);
        for (let k = 0; k < 4; k += 1) { const p = k / 4; x.lineTo(X0 - b * (1 - p) * 0.62, Y - s * (p + 0.17)); if (k < 3) x.lineTo(X0 - b * (1 - p) * 0.84, Y - s * (p + 0.2)); }
        x.lineTo(X0, Y - s);
        for (let k = 3; k >= 0; k -= 1) { const p = k / 4; if (k < 3) x.lineTo(X0 + b * (1 - p) * 0.84, Y - s * (p + 0.2)); x.lineTo(X0 + b * (1 - p) * 0.62, Y - s * (p + 0.17)); }
        x.lineTo(X0 + b, Y); u += (b * (1.05 + r() * 0.9)) / w;
      }
      x.lineTo(w, y0); x.lineTo(w, h); x.closePath(); x.fill();
    }
  },
  waves(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    const r = Math.max(34, Math.min(w, h) * 0.115), rows = Math.ceil(h / (r * 0.5)) + 2, cols = Math.ceil(w / (r * 2)) + 2;
    for (let j = 0; j < rows; j += 1) for (let i = -1; i < cols; i += 1) { const X0 = i * r * 2 + (j % 2 ? r : 0), Y0 = j * r * 0.5; for (let k = 0; k < 4; k += 1) { x.beginPath(); x.arc(X0, Y0 + r, r * (1 - k * 0.24), Math.PI, TAU); x.fillStyle = k % 2 ? c : mix(c, d, 0.14 + (j / rows) * 0.42); x.fill(); } }
  },
  orbits(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.45, m = Math.hypot(w, h) * 0.5; ball(x, cx, cy, m * 0.9, d, 0.32);
    x.lineWidth = Math.max(1, m * 0.0022);
    for (let i = 0; i < 8; i += 1) { const r = m * (0.12 + i * 0.125), a = i * 2.4 + 0.6; x.strokeStyle = see(d, 0.62 - i * 0.05); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); const s = m * (0.014 + (i % 3) * 0.009), [X0, Y0] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; ball(x, X0, Y0, s * 4, d, 0.5); x.fillStyle = mix(d, "#ffffff", 0.35); x.beginPath(); x.arc(X0, Y0, s, 0, TAU); x.fill(); }
    x.fillStyle = mix(d, "#ffffff", 0.55); x.beginPath(); x.arc(cx, cy, m * 0.034, 0, TAU); x.fill();
  },
  contour(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    // A made-up hillside, drawn the way a trail map would.
    const f1 = hill(4), f2 = hill(8), f3 = hill(15), n = 74, s = Math.max(w, h) / n;
    const at = (i: number, j: number) => { const u = i / n, v = j / n; return f1(u * 1.7 + v * 0.8) + f2(v * 1.9 - u * 0.7) + f3((u + v) * 1.2) * 0.6; };
    const g: number[][] = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_2, i) => at(i, j)));
    for (let k = -11; k <= 11; k += 1) {
      const L = k * 0.17; x.strokeStyle = see(d, k % 4 === 0 ? 0.75 : 0.36); x.lineWidth = Math.max(1, (k % 4 === 0 ? 0.0032 : 0.0019) * Math.min(w, h) * 1.2); x.beginPath();
      for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
        const v = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]], p: [number, number][] = [];
        for (let e = 0; e < 4; e += 1) { const [a, b] = [v[e], v[(e + 1) % 4]]; if (a > L === b > L) continue; const t = (L - a) / (b - a); p.push(e === 0 ? [i + t, j] : e === 1 ? [i + 1, j + t] : e === 2 ? [i + 1 - t, j + 1] : [i, j + 1 - t]); }
        for (let q = 0; q + 1 < p.length; q += 2) { x.moveTo(p[q][0] * s, p[q][1] * s); x.lineTo(p[q + 1][0] * s, p[q + 1][1] * s); }
      }
      x.stroke();
    }
  },
  dots(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    const s = Math.max(9, Math.min(w, h) / 17), f = hill(6), g = hill(12);
    for (let j = 0; j * s < h + s; j += 1) for (let i = 0; i * s < w + s; i += 1) { const k = clamp(0.5 + (f((i * s) / Math.max(w, h) * 2) + g((j * s) / Math.max(w, h) * 2.4)) * 0.42); x.fillStyle = see(d, 0.2 + k * 0.7); x.beginPath(); x.arc(i * s + (j % 2 ? s / 2 : 0), j * s, s * (0.07 + k * 0.2), 0, TAU); x.fill(); }
  },
  plaid(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    const s = Math.min(w, h) * 0.46, bars: [number, number, number][] = [[0, 0.3, 0.34], [0.42, 0.06, 0.55], [0.56, 0.16, 0.24], [0.8, 0.035, 0.8], [0.88, 0.035, 0.8]];
    for (const [a, b, k] of bars) { x.fillStyle = see(d, k * 0.62); for (let i = -1; i * s < w; i += 1) x.fillRect(i * s + a * s, 0, b * s, h); for (let j = -1; j * s < h; j += 1) x.fillRect(0, j * s + a * s, w, b * s); }
    x.strokeStyle = see(c, 0.24); x.lineWidth = Math.max(1, s * 0.006); x.beginPath(); for (let i = -h; i < w; i += s * 0.03) { x.moveTo(i, h); x.lineTo(i + h, 0); } x.stroke();
  },
  stripes(x, w, h, c, d) {
    x.fillStyle = c; x.fillRect(0, 0, w, h);
    const t = Math.max(w, h), b = Math.min(w, h) * 0.105; x.save(); x.translate(w * 0.5, h * 0.52); x.rotate(-0.42);
    for (let i = 0; i < 5; i += 1) { x.fillStyle = [mix(d, "#fff3da", 0.68), mix(d, "#ffd27a", 0.42), d, mix(d, c, 0.34), mix(d, c, 0.62)][i]; x.fillRect(-t, (i - 2.5) * b, t * 2, b * 0.9); } x.restore();
  },
};
const mixHex = (a: string, b: string, k: number) => `#${part(a).map((v, i) => Math.round(v + (part(b)[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
const night = (x: X, w: number, h: number, c: string, d: string) => { x.fillStyle = down(x, h, [[0, c], [0.72, mix(c, d, 0.3)], [1, mix(c, d, 0.58)]]); x.fillRect(0, 0, w, h); };

// ---- the moving ones ----
type Run = (x: X, w: number, h: number, t: number, dt: number) => void;
type Order = { c?: string; c2?: string; /** The sky map needs to know whose roof it's over. */ spot?: Spot | null; lang?: string; /** How far down the screen there's room for a constellation, 0 to 1, and how far across. */ aim?: number; mid?: number; /** Where the fire is, on the canvas. */ fire?: () => [number, number, number] | null };
/** A picture that never changes, kept beside the canvas so it isn't painted twice. */
function still(paint: (x: X, w: number, h: number) => void) { let c: HTMLCanvasElement | null = null; return (x: X, w: number, h: number) => { const k = x.canvas; if (!c || c.width !== k.width || c.height !== k.height) { c = document.createElement("canvas"); c.width = k.width; c.height = k.height; const q = c.getContext("2d")!; q.scale(k.width / w, k.height / h); paint(q, w, h); } x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(c, 0, 0); x.restore(); }; }
const many = <T,>(n: number, f: (i: number, r: () => number) => T) => { const r = rng(7 * n + 3); return Array.from({ length: n }, (_, i) => f(i, r)); };
/** The same soft dot, stamped. Far cheaper than painting a glow for every snowflake. */
const stamps = new Map<string, HTMLCanvasElement>();
const stamp = (c: string) => { let s = stamps.get(c); if (!s) { s = document.createElement("canvas"); s.width = s.height = 64; const q = s.getContext("2d")!; const g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, see(c, 1)); g.addColorStop(0.35, see(c, 0.55)); g.addColorStop(1, see(c, 0)); q.fillStyle = g; q.fillRect(0, 0, 64, 64); stamps.set(c, s); } return s; };
const put = (x: X, c: string, X0: number, Y0: number, r: number, k: number) => { if (k <= 0.01) return; x.globalAlpha = Math.min(1, k); x.drawImage(stamp(c), X0 - r, Y0 - r, r * 2, r * 2); x.globalAlpha = 1; };

const MOVES: Record<string, (o: Order) => Run> = {
  shoot({ c = "#0b1033", c2 = "#3a55c8" }) {
    const pts = many(230, (_, r) => ({ x: r(), y: r() ** 1.2, s: 0.4 + r() ** 4 * 1.5, a: 0.25 + r() * 0.65, w: 1 + r() * 2.5 }));
    const sky = still((x, w, h) => { night(x, w, h, c, c2); for (const p of pts) { x.fillStyle = `rgba(255,255,255,${p.a * (1 - p.y * 0.55)})`; x.beginPath(); x.arc(p.x * w, p.y * h, p.s, 0, TAU); x.fill(); } });
    let next = 1.1; const r = rng(Math.floor(Math.random() * 1e6) + 5); const fly: { x: number; y: number; a: number; l: number; t: number; for: number }[] = [];
    return (x, w, h, t, dt) => {
      sky(x, w, h);
      for (const p of pts.slice(0, 18)) put(x, "#dfe9ff", p.x * w, p.y * h, 4 + p.s * 3, (0.22 + 0.22 * Math.sin(t * p.w + p.x * 40)) * p.a);
      next -= dt;
      if (next < 0) { next = 2.6 + r() * 4.4; const right = r() < 0.5; fly.push({ x: right ? 0.45 + r() * 0.6 : r() * 0.55 - 0.05, y: r() * 0.34, a: right ? Math.PI * (0.76 + r() * 0.09) : Math.PI * (0.15 + r() * 0.09), l: 0.32 + r() * 0.3, t: 0, for: 1.3 + r() * 0.8 }); }
      for (let i = fly.length - 1; i >= 0; i -= 1) {
        const f = fly[i]; f.t += dt; const k = f.t / f.for; if (k >= 1) { fly.splice(i, 1); continue; }
        const m = Math.max(w, h), e = 1 - (1 - k) ** 2, len = f.l * m * 0.42 * Math.sin(Math.min(1, k * 1.35) * Math.PI * 0.5) * (1 - k * 0.35), [hx, hy] = [f.x * w + Math.cos(f.a) * e * m * f.l * 1.5, f.y * h + Math.sin(f.a) * e * m * f.l * 1.5], [tx, ty] = [hx - Math.cos(f.a) * len, hy - Math.sin(f.a) * len], a = Math.sin(k * Math.PI) ** 0.6;
        const g = x.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, "rgba(180,205,255,0)"); g.addColorStop(0.75, `rgba(205,224,255,${a * 0.45})`); g.addColorStop(1, `rgba(255,255,255,${a})`);
        x.strokeStyle = g; x.lineWidth = 1.7; x.lineCap = "round"; x.beginPath(); x.moveTo(tx, ty); x.lineTo(hx, hy); x.stroke(); put(x, "#eaf2ff", hx, hy, 9, a * 0.9);
      }
    };
  },
  snowfall({ c = "#0b1033", c2 = "#3a55c8" }) { const back = still((x, w, h) => { night(x, w, h, c, c2); }); const s = flurry(110, "#ffffff"); return (x, w, h, t, dt) => { back(x, w, h); s(x, w, h, t, dt); }; },
  embers({ c = "#250b14", c2 = "#d2562c" }) {
    const back = still((x, w, h) => { night(x, w, h, c, c2); ball(x, w / 2, h * 1.04, Math.max(w, h) * 0.55, mixHex(c2, "#ffb050", 0.4), 0.55); });
    const e = many(70, (_, r) => ({ x: r(), y: r(), s: 0.5 + r() * 1.2, v: 0.03 + r() * 0.06, w: r() * TAU, a: 0.4 + r() * 0.6 }));
    return (x, w, h, t) => { back(x, w, h); x.globalCompositeOperation = "lighter"; for (const p of e) { const u = (p.y + t * p.v) % 1, f = 1 - u; put(x, "#ffb45a", (p.x + Math.sin(t * 0.6 + p.w + u * 5) * 0.035) * w, h - u * h * 1.02, p.s * 4.2, p.a * f * (0.7 + 0.3 * Math.sin(t * 5 + p.w))); } x.globalCompositeOperation = "source-over"; };
  },
  aurora() {
    const pts = many(240, (_, r) => ({ x: r(), y: r() ** 1.1, s: 0.4 + r() ** 5 * 1.6, a: 0.25 + r() * 0.65 }));
    const f = hill(21), sky = still((x, w, h) => { x.fillStyle = down(x, h, [[0, "#030716"], [0.55, "#071c3a"], [0.82, "#0c3a4c"], [1, "#0a2430"]]); x.fillRect(0, 0, w, h); for (const p of pts) { x.fillStyle = `rgba(255,255,255,${p.a * (1 - p.y * 0.7)})`; x.beginPath(); x.arc(p.x * w, p.y * h * 0.8, p.s, 0, TAU); x.fill(); } });
    const land = still((x, w, h) => { for (const [k, c] of [[0, "#082436"], [1, "#04121f"]] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 80; i += 1) x.lineTo((i / 80) * w, h * (0.83 + k * 0.07) - f(i / 40 + k * 3) * h * 0.03 - (k ? Math.abs(Math.sin(i * 2.1)) * h * 0.012 : 0)); x.lineTo(w, h); x.fill(); } });
    const bands = [{ y: 0.52, c: ["60,255,170", "40,170,255"], v: 0.07, a: 0.62, l: 0.36 }, { y: 0.4, c: ["90,255,200", "150,90,255"], v: -0.05, a: 0.5, l: 0.34 }, { y: 0.62, c: ["120,255,140", "40,220,230"], v: 0.09, a: 0.36, l: 0.22 }];
    return (x, w, h, t) => {
      sky(x, w, h); x.globalCompositeOperation = "lighter"; const n = Math.min(110, Math.max(46, Math.round(w / 6))), s = w / n;
      for (const [q, b] of bands.entries()) for (let i = 0; i <= n; i += 1) {
        const u = i / n, wob = Math.sin(u * 5 + t * b.v * 3 + q * 2) * 0.055 + Math.sin(u * 11 - t * b.v * 4 + q) * 0.022, y = (b.y + wob) * h, ray = 0.45 + 0.55 * Math.abs(Math.sin(u * 23 + t * 0.35 * (q + 1) + Math.sin(u * 9 - t * 0.2) * 2)), len = b.l * h * (0.55 + 0.45 * Math.sin(u * 4 + q + t * 0.1) ** 2) * (0.7 + ray * 0.3), k = b.a * ray * (0.55 + 0.45 * Math.sin(u * 3.1 + t * 0.13 + q * 1.7));
        if (k < 0.02) continue; const g = x.createLinearGradient(0, y - len, 0, y + h * 0.02); g.addColorStop(0, `rgba(${b.c[1]},0)`); g.addColorStop(0.45, `rgba(${b.c[1]},${k * 0.3})`); g.addColorStop(0.88, `rgba(${b.c[0]},${k * 0.75})`); g.addColorStop(1, `rgba(${b.c[0]},0)`); x.fillStyle = g; x.fillRect(i * s - 0.5, y - len, s + 1, len + h * 0.02);
      }
      x.globalCompositeOperation = "source-over"; land(x, w, h);
    };
  },
  lanterns() {
    const sky = still((x, w, h) => { x.fillStyle = down(x, h, [[0, "#0b0a2a"], [0.5, "#2c1650"], [0.8, "#7a2f5e"], [1, "#c2604e"]]); x.fillRect(0, 0, w, h); const r = rng(77); for (let i = 0; i < 150; i += 1) { x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; x.beginPath(); x.arc(r() * w, r() ** 1.5 * h * 0.6, 0.4 + r() ** 4 * 1.2, 0, TAU); x.fill(); } const f = hill(40); for (const [k, c] of [[0, "#4a1f4a"], [1, "#231033"]] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 60; i += 1) x.lineTo((i / 60) * w, h * (0.86 + k * 0.06) - f(i / 30 + k * 5) * h * 0.028); x.lineTo(w, h); x.fill(); } });
    const all = many(26, (i, r) => ({ x: r(), y: r(), z: 0.25 + (i / 26) ** 1.6 * 0.75, v: 0.008 + r() * 0.008, w: r() * TAU, tilt: r() - 0.5 }));
    return (x, w, h, t) => {
      sky(x, w, h); const m = Math.min(w, h * 0.62);
      for (const p of all) {
        const u = (p.y + t * p.v * (0.5 + p.z)) % 1, s = m * 0.062 * p.z * 1.6, X0 = (p.x + Math.sin(t * 0.21 + p.w) * 0.025) * w, Y0 = h * (1.02 - u * 1.12), a = clamp((1 - u) * 6) * (0.45 + p.z * 0.55), fl = 0.86 + 0.14 * Math.sin(t * 3.1 + p.w * 5);
        put(x, "#ff9a3c", X0, Y0, s * 2.6, 0.5 * a * fl); x.save(); x.globalAlpha = a; x.translate(X0, Y0); x.rotate(p.tilt * 0.2 + Math.sin(t * 0.5 + p.w) * 0.05);
        const g = x.createLinearGradient(0, -s, 0, s); g.addColorStop(0, "#e8622e"); g.addColorStop(0.55, "#ffab4a"); g.addColorStop(1, "#fff0b8"); x.fillStyle = g;
        x.beginPath(); x.moveTo(-s * 0.52, s * 0.8); x.bezierCurveTo(-s * 0.72, s * 0.1, -s * 0.78, -s * 0.72, 0, -s * 0.94); x.bezierCurveTo(s * 0.78, -s * 0.72, s * 0.72, s * 0.1, s * 0.52, s * 0.8); x.closePath(); x.fill(); x.fillStyle = "rgba(120,40,20,.5)"; x.fillRect(-s * 0.52, s * 0.76, s * 1.04, s * 0.09); x.restore();
      }
    };
  },
  /** The real thing: the stars over their own roof, a figure at a time. */
  stars({ spot, lang, aim = 0.42, mid: across = 0.5 }) {
    const at = spot ?? { lat: 55, lon: -114 }, li = lang === "es" ? 1 : lang === "fr" ? 2 : 0;
    let map: Heaven | null = null; void heaven().then((m) => { map = m; }).catch(() => undefined);
    const south = at.lat < 0, f = hill(52); let look = south ? 0 : Math.PI, lit: { c: Heaven["c"][number]; t: number } | null = null, rest = 1.2; const seen: string[] = [];
    const ground = still((x, w, h) => { for (const [k, c] of [[0, "#0a1626"], [1, "#050b16"]] as const) { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); const n = Math.round(w / 3); for (let i = 0; i <= n; i += 1) { const u = i / n; x.lineTo(u * w, h * (0.875 + k * 0.045) - f(u * 2 + k * 4) * h * 0.02 - Math.abs(((i * 0.37 + k) % 1) - 0.5) * h * (0.018 + k * 0.012)); } x.lineTo(w, h); x.fill(); } });
    // A few windows still lit down in town.
    const town = many(11, (_, r) => ({ x: 0.12 + r() * 0.76, y: 0.9 + r() * 0.05, a: 0.4 + r() * 0.5 }));
    const back = still((x, w, h) => { x.fillStyle = down(x, h, [[0, "#02040f"], [0.45, "#060d28"], [0.8, "#0f2146"], [0.9, "#1d3558"], [1, "#0a1626"]]); x.fillRect(0, 0, w, h); });
    return (x, w, h, t, dt) => {
      back(x, w, h);
      if (!map) { ground(x, w, h); return; }
      look += dt * 0.0062; // Once round the horizon every seventeen minutes, so everything gets its turn.
      const now = nightAt(Date.now(), at) + t * 1000, lst = turned(now, at.lon), foot = h * 0.88, up0 = 0.86, k = foot / (2 * Math.tan(0.98 / 2) + 2 * Math.tan((up0) / 2)), cs = Math.sin(up0), cc = Math.cos(up0), mid = foot - 2 * Math.tan(up0 / 2) * k;
      /** Onto the glass. Null when it's behind you or under the ground. */
      const show = (ra: number, dec: number): [number, number, number] | null => { const [alt, az] = lookFor(ra, dec, lst, at.lat); if (alt < -0.03) return null; return glass(alt, az); };
      const glass = (alt: number, az: number): [number, number, number] | null => { const da = az - look, ca = Math.cos(alt), q = cs * Math.sin(alt) + cc * ca * Math.cos(da); if (q < -0.1) return null; const s = (2 / (1 + q)) * k; return [w * across + s * ca * Math.sin(da), mid - s * (cc * Math.sin(alt) - cs * ca * Math.cos(da)), alt]; };
      const S = map.s;
      for (let i = 0; i < S.length; i += 4) {
        const p = show(S[i], S[i + 1]); if (!p || p[0] < -8 || p[0] > w + 8 || p[1] < -8) continue;
        const m = S[i + 2], hazy = clamp(p[2] / 0.3) * 0.75 + 0.25, tw = m < 2 ? 0.84 + 0.16 * Math.sin(t * (2 + (i % 7) * 0.4) + i) : 1, r = Math.max(0.62, 2.3 - m * 0.34), a = clamp(1.22 - m * 0.13) * hazy * tw, warm = S[i + 3], c = warm > 1.2 ? "#ffcf9a" : warm > 0.7 ? "#ffeccc" : warm < 0.02 ? "#c4d8ff" : "#f4f7ff";
        if (m < 2.3) put(x, c, p[0], p[1], r * 5.2, a * 0.6); x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.arc(p[0], p[1], r, 0, TAU); x.fill(); x.globalAlpha = 1;
      }
      const moon = moonOver(now, at), mp = moon.alt > 0 ? glass(moon.alt, moon.az) : null;
      if (mp && mp[0] > -60 && mp[0] < w + 60) paintMoon(x, mp[0], mp[1], Math.min(w, h) * 0.038, moon.phase, south);
      // One figure at a time: found, joined up, named, and let go.
      const idle = dt < 0.001; if (!lit) { rest -= idle ? 1 : dt; if (rest < 0) { const ok = map.c.filter((c) => c.r < 3 && !seen.includes(c.id)).flatMap((c) => { const pts = c.l.flatMap((l) => l.reduce<[number, number][]>((a, v, i) => { if (i % 2) a[a.length - 1][1] = v; else a.push([v, 0]); return a; }, [])).map(([a, b]) => show(a, b)); const inn = pts.filter((p) => p && p[0] > w * (across > 0.55 ? across * 2 - 0.97 : 0.03) && p[0] < w * 0.97 && p[1] > h * 0.07 && p[1] < h * 0.8).length; if (inn < pts.length * 0.8) return []; const on = pts.filter(Boolean) as [number, number, number][], cy = on.reduce((a, p) => a + p[1], 0) / on.length / h; return [{ c, r: c.r + (inn === pts.length ? 0 : 2) + Math.abs(cy - aim) * 5 }]; }).sort((a, b) => a.r - b.r); if (ok[0]) { lit = { c: ok[0].c, t: idle ? 4 : 0 }; seen.push(ok[0].c.id); if (seen.length > 14) seen.shift(); } else { rest = 2; seen.splice(0, 4); } } }
      if (lit) {
        lit.t += dt; const T0 = 2.6, HOLD = 7, OUT = 1.6, u = lit.t, a = u < T0 ? 1 : clamp(1 - (u - T0 - HOLD) / OUT), grow = clamp(u / T0); let xs = 0, ys = 0, n = 0, low = 0;
        x.lineCap = "round"; x.lineJoin = "round";
        for (const l of lit.c.l) { const p: ([number, number, number] | null)[] = []; for (let i = 0; i < l.length; i += 2) p.push(show(l[i], l[i + 1])); const seg = (p.length - 1) * (1 - (1 - grow) ** 2);
          for (const [lw, al] of [[5, 0.14], [1.35, 0.85]]) { x.strokeStyle = `rgba(255,214,132,${al * a})`; x.lineWidth = lw; x.beginPath(); let on = false; for (let i = 0; i < p.length; i += 1) { const q = p[i]; if (!q || i > seg + 1) { on = false; continue; } const b = p[i - 1]; const part2 = i > seg ? seg - (i - 1) : 1; if (!on || !b) { x.moveTo(q[0], q[1]); on = true; if (part2 < 1 && b) x.moveTo(b[0], b[1]); else continue; } if (part2 > 0) x.lineTo(b![0] + (q[0] - b![0]) * part2, b![1] + (q[1] - b![1]) * part2); } x.stroke(); }
          for (const [i, q] of p.entries()) if (q) { xs += q[0]; ys += q[1]; n += 1; low = Math.max(low, q[1]); if (i <= seg) put(x, "#ffd98a", q[0], q[1], 9, a * 0.85); }
        }
        if (n) { const s = Math.max(12, Math.min(16, w * 0.036)); x.font = `600 ${s}px "National Park", system-ui, sans-serif`; x.textAlign = "center"; x.fillStyle = `rgba(255,232,186,${a * clamp((u - 1.4) / 1) * 0.95})`; x.shadowColor = "rgba(2,4,15,.9)"; x.shadowBlur = 6; x.fillText(lit.c.n[li], Math.min(w - 60, Math.max(across > 0.55 ? w * (across * 2 - 1) + 60 : 60, xs / n)), Math.min(h * 0.85, low + s * 1.9)); x.shadowBlur = 0; }
        if (u > T0 + HOLD + OUT) { lit = null; rest = 1.6; }
      }
      ground(x, w, h); for (const p of town) put(x, "#ffc66a", p.x * w, p.y * h, 4.5, p.a * (0.85 + 0.15 * Math.sin(t * 1.7 + p.x * 30)));
    };
  },
};
/** Lit from the side it's really lit from tonight. */
function paintMoon(x: X, X0: number, Y0: number, r: number, phase: number, south: boolean) {
  const k = Math.cos((phase * Math.PI) / 180), right = phase < 180 !== south, bright = (1 - k) / 2;
  put(x, "#fff0cc", X0, Y0, r * 4.6, 0.12 + bright * 0.42); x.fillStyle = "#1b2546"; x.beginPath(); x.arc(X0, Y0, r, 0, TAU); x.fill();
  x.save(); x.translate(X0, Y0); if (!right) x.scale(-1, 1); x.fillStyle = "#fff2d2"; x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); x.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); x.fill();
  x.clip(); x.fillStyle = "rgba(190,160,110,.34)"; for (const [a, b, s] of [[0.1, -0.3, 0.24], [0.42, 0.2, 0.3], [-0.3, 0.32, 0.2], [0.5, -0.45, 0.13]]) { x.beginPath(); x.arc(a * r, b * r, s * r, 0, TAU); x.fill(); } x.restore();
}

// ---- what drifts over the campfire's pictures ----
const flurry = (n: number, c: string): Run => { const f = many(n, (_, r) => ({ x: r(), y: r(), z: 0.25 + r() ** 1.7 * 0.75, w: r() * TAU, v: 0.6 + r() * 0.8 })); return (x, w, h, t) => { for (const p of f) { const u = (p.y + (t * 0.05 * p.v * (0.4 + p.z))) % 1; put(x, c, ((p.x + Math.sin(t * 0.35 * p.v + p.w) * 0.03 + t * 0.006 * p.z) % 1.04) * w, u * h * 1.04 - 8, 1.4 + p.z * 4.6, 0.25 + p.z * 0.6); } }; };
const heart = (x: X, s: number) => { x.beginPath(); x.moveTo(0, s * 0.9); x.bezierCurveTo(-s * 0.35, s * 0.6, -s, s * 0.2, -s, -s * 0.35); x.bezierCurveTo(-s, -s * 0.95, -s * 0.25, -s, 0, -s * 0.45); x.bezierCurveTo(s * 0.25, -s, s, -s * 0.95, s, -s * 0.35); x.bezierCurveTo(s, s * 0.2, s * 0.35, s * 0.6, 0, s * 0.9); x.closePath(); };
const AIR: Record<Season["air"], () => Run> = {
  flurry: () => flurry(90, "#ffffff"),
  hearts() { const f = many(26, (_, r) => ({ x: r(), y: r(), s: 4 + r() ** 2 * 9, v: 0.02 + r() * 0.025, w: r() * TAU, c: ["#ff4a78", "#ff8ab0", "#ffb8cc", "#ff2f60"][Math.floor(r() * 4)] })); return (x, w, h, t) => { for (const p of f) { const u = (p.y + t * p.v) % 1; x.save(); x.globalAlpha = Math.sin(u * Math.PI) ** 0.7 * 0.8; x.translate((p.x + Math.sin(t * 0.5 + p.w) * 0.04) * w, h * (1 - u)); x.rotate(Math.sin(t * 0.7 + p.w) * 0.35); put(x, p.c, 0, 0, p.s * 2.4, 0.4); x.globalAlpha = Math.sin(u * Math.PI) ** 0.7 * 0.85; x.fillStyle = p.c; heart(x, p.s); x.fill(); x.restore(); } }; },
  gold() { const f = many(34, (_, r) => ({ x: r(), y: r(), w: r() * TAU, v: 0.4 + r() * 1.1, s: 2.4 + r() * 4.6, coin: r() < 0.3 })); return (x, w, h, t) => { for (const p of f) { if (p.coin) { const u = (p.y + t * 0.05 * p.v) % 1, q = Math.abs(Math.cos(t * 2.4 * p.v + p.w)), s = 3.5 + p.s * 0.9; x.fillStyle = q > 0.72 ? "#fff0b0" : q > 0.35 ? "#ffc23a" : "#d08a1a"; x.globalAlpha = 0.9; x.beginPath(); x.ellipse((p.x + Math.sin(t * 0.4 + p.w) * 0.02) * w, u * h * 1.05 - 10, Math.max(0.6, s * q), s, 0.2, 0, TAU); x.fill(); x.globalAlpha = 1; } else put(x, "#c8ff7a", (p.x + Math.sin(t * 0.2 * p.v + p.w) * 0.07) * w, (0.38 + p.y * 0.6 + Math.sin(t * 0.33 * p.v + p.w * 2) * 0.05) * h, p.s * 1.7, 0.75 * Math.max(0, Math.sin(t * 0.9 * p.v + p.w * 3))); } }; },
  petals() { const f = many(38, (_, r) => ({ x: r(), y: r(), s: 3.5 + r() * 5, v: 0.03 + r() * 0.03, w: r() * TAU, c: ["#ffc2d6", "#ffe0ea", "#ff9cc0", "#fff4f8"][Math.floor(r() * 4)] })); return (x, w, h, t) => { for (const p of f) { const u = (p.y + t * p.v) % 1; x.save(); x.globalAlpha = 0.9; x.translate(((p.x + u * 0.25 + Math.sin(t * 0.8 + p.w) * 0.04) % 1.06) * w, u * h * 1.06 - 10); x.rotate(t * 0.8 * (p.w > 3 ? 1 : -1) + p.w); x.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 1.3 + p.w))); x.fillStyle = p.c; x.beginPath(); x.moveTo(0, -p.s); x.quadraticCurveTo(p.s * 0.95, -p.s * 0.1, 0, p.s); x.quadraticCurveTo(-p.s * 0.95, -p.s * 0.1, 0, -p.s); x.fill(); x.restore(); } }; },
  confetti() {
    const f = many(64, (_, r) => ({ x: r(), y: r(), a: 3 + r() * 4, b: 5 + r() * 6, v: 0.05 + r() * 0.05, w: r() * TAU, c: ["#ffd060", "#ffb030", "#fff0c0", "#ff5a6a", "#b88aff", "#6ad8ff"][Math.floor(r() * 6)] })); const go: { x: number; y: number; t: number; c: string; n: number }[] = []; let next = 0.8; const r = rng(91);
    return (x, w, h, t, dt) => {
      // Fireworks up behind his name, one after another.
      next -= dt; if (next < 0) { next = 1.1 + r() * 1.7; go.push({ x: 0.06 + r() * 0.88, y: 0.03 + r() * 0.36, t: 0, c: ["#ffd060", "#ff8ab8", "#8ad8ff", "#c8a0ff", "#ffb04a"][Math.floor(r() * 5)], n: 26 + Math.floor(r() * 14) }); }
      x.globalCompositeOperation = "lighter";
      for (let i = go.length - 1; i >= 0; i -= 1) { const g = go[i]; g.t += dt; const k = g.t / 1.9; if (k >= 1) { go.splice(i, 1); continue; } const e = 1 - (1 - k) ** 3, R0 = Math.min(w, h * 0.7) * 0.2 * e, a = (1 - k) ** 1.2; if (k < 0.14) put(x, "#ffffff", g.x * w, g.y * h, 26, 0.7); for (let j = 0; j < g.n; j += 1) { const q = (j / g.n) * TAU, m = j % 2 ? 1 : 0.62; put(x, g.c, g.x * w + Math.cos(q) * R0 * m, g.y * h + Math.sin(q) * R0 * m + k * k * h * 0.035, 5.2 - k * 2.4, a); } }
      x.globalCompositeOperation = "source-over";
      for (const p of f) { const u = (p.y + t * p.v) % 1; x.save(); x.translate((p.x + Math.sin(t * 0.9 + p.w) * 0.03) * w, u * h * 1.06 - 12); x.rotate(t * 1.6 * (p.w > 3 ? 1 : -1) + p.w); x.scale(1, Math.cos(t * 3.2 + p.w)); x.fillStyle = p.c; x.fillRect(-p.a / 2, -p.b / 2, p.a, p.b); x.restore(); }
    };
  },
};
/** Light and sparks off the painted fire, so it isn't only a painting. */
const hearth = (where: () => [number, number, number] | null): Run => { const s = many(20, (_, r) => ({ w: r() * TAU, y: r(), v: 0.22 + r() * 0.3, d: r() - 0.5, s: 0.7 + r() })); return (x, _w, _h, t) => { const p = where(); if (!p) return; const [X0, Y0, m] = p; x.globalCompositeOperation = "lighter"; put(x, "#ff8a30", X0, Y0, m * 0.36 * (1 + 0.06 * Math.sin(t * 7.1) + 0.05 * Math.sin(t * 11.7)), 0.2 + 0.07 * Math.sin(t * 9.3) + 0.05 * Math.sin(t * 5.3)); for (const q of s) { const u = (q.y + t * q.v) % 1; put(x, "#ffc878", X0 + (q.d * 0.18 + Math.sin(t * 2 + q.w + u * 4) * 0.045) * m * (0.4 + u), Y0 - u * m * 0.62, q.s * 3.4 * (1 - u * 0.5), (1 - u) * 0.95 * clamp(u * 8)); } x.globalCompositeOperation = "source-over"; }; };

export const isMoving = (k: string) => k in MOVES;
/** The whole wallpaper, once. For thumbnails, and for phones asked to keep still. */
export function paintOnce(c: HTMLCanvasElement, k: string, o: Order) {
  const [w, h] = [c.clientWidth, c.clientHeight]; if (!w || !h) return;
  const d = Math.min(3, devicePixelRatio || 1); [c.width, c.height] = [Math.round(w * d), Math.round(h * d)];
  const x = c.getContext("2d"); if (!x) return; x.scale(d, d);
  if (k in DRAW) DRAW[k](x, w, h, o.c ?? "#0b1033", o.c2 ?? "#3a55c8"); else MOVES[k]?.(o)(x, w, h, 7.3, 0);
}
/** Keeps one going. Returns how to stop it. `held` is asked every frame, so Pause works straight away. */
export function run(c: HTMLCanvasElement, what: { k: string } | { air: Season["air"] }, o: Order, held: () => boolean): () => void {
  const x = c.getContext("2d"); if (!x) return () => undefined;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, over = "air" in what, jobs: Run[] = over ? [...(o.fire ? [hearth(o.fire)] : []), AIR[what.air]()] : [MOVES[what.k](o)];
  let raf = 0, was = 0, t = over ? 0 : 5, w = 0, h = 0, frames = 0, dead = false;
  const fit = () => { w = c.clientWidth; h = c.clientHeight; const d = Math.min(over ? 1.5 : 2, devicePixelRatio || 1); c.width = Math.round(w * d); c.height = Math.round(h * d); x.setTransform(d, 0, 0, d, 0, 0); frames = 0; };
  const look = new ResizeObserver(fit); look.observe(c); fit();
  const tick = (now: number) => {
    if (dead) return; raf = requestAnimationFrame(tick);
    if (document.hidden || !w || now - was < 31) return;
    const dt = Math.min(0.08, (now - (was || now)) / 1000); was = now;
    // Held still, it's painted a few times (the star map arrives late) and then left alone.
    if ((held() || calm) && frames > 40) return;
    frames = held() || calm ? frames + 1 : 0; if (!held() && !calm) t += dt; if (over) x.clearRect(0, 0, w, h); if (over && calm) return;
    for (const j of jobs) j(x, w, h, t, held() || calm ? 0.0001 : dt);
  };
  raf = requestAnimationFrame(tick);
  return () => { dead = true; cancelAnimationFrame(raf); look.disconnect(); };
}
