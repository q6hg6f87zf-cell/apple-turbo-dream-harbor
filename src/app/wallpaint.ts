import { BH, BW, type Bit, type Board, type Ink, type Note, type Photo, type Pin, type Stamp, type Stroke, type Up } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import { LIVE_BITS, LIVE_MOST } from "../lib/home/board";
import type { Made } from "../lib/home/crafts";
import { CARDS, placeName } from "../lib/home/trips";
import { FONTS, SHAPES } from "./collage";
import { hands } from "./hands";

/**
 * Paints a bulletin board: what it's made of, everything on it, the lights and the visitors' stickers. One painter does the big
 * one people open, the one standing in the playground and the picture they save, so they always match. No pictures of textures
 * are downloaded for any of it. It's all drawn here, which is why a board costs nothing to look at.
 */
export const OFF = 60;
export const FW = BW + OFF * 2;
export const FH = BH + OFF * 2;
type X = CanvasRenderingContext2D;
type Pics = Map<string, CanvasImageSource>;
const TAU = Math.PI * 2;
/** How many real dots one unit is just now. Shadows and glows are measured in real dots, so they need telling. */
let K = 1;
const dice = (seed: number) => { let s = (Math.floor(seed) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, k: number) => { const [p, q] = [rgb(a), rgb(b)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join("")}`; };
const fade = (c: string, a: number) => `rgba(${rgb(c).join()},${a})`;
export const isDark = (c: string) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11 < 140; };
const sheet = (w: number, h: number): X => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c.getContext("2d")!; };
const drop = (x: X, blur: number, dy: number, a = 0.4, dx = 0) => { x.shadowColor = `rgba(12,6,20,${a})`; x.shadowBlur = blur * K; x.shadowOffsetY = dy * K; x.shadowOffsetX = dx * K; };
const flat = (x: X) => { x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = x.shadowOffsetX = 0; };
const grad = (x: X, a: [number, number, number, number], ...stops: string[]) => { const g = x.createLinearGradient(...a); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const glow = (x: X, cx: number, cy: number, r: number, c: string, a: number) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, fade(c, a)); g.addColorStop(0.35, fade(c, a * 0.42)); g.addColorStop(1, fade(c, 0)); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
const dot = (x: X, cx: number, cy: number, r: number, c: string | CanvasGradient) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
const css = (font: string, px: number) => `${FONTS.find((f) => f[0] === font)?.[1] ?? 700} ${px}px "${font}", "National Park", sans-serif`;

// ---- what you draw with ----
const tiles = new Map<string, HTMLCanvasElement>();
/** A little square of colour with the right grain in it. Lines and lettering are filled from it. */
function tile(ink: Ink, c: string): HTMLCanvasElement {
  const key = ink + c;
  const had = tiles.get(key);
  if (had) return had;
  if (tiles.size > 60) tiles.delete(tiles.keys().next().value!);
  const S = 180;
  const x = sheet(S, S);
  const R = dice(ink.length * 977 + 5);
  x.fillStyle = c; x.fillRect(0, 0, S, S);
  if (ink === "gold") { x.fillStyle = grad(x, [0, 0, S, S], "#a8691a", "#ffeeb0", "#d39325", "#fff3c4", "#b87a1e", "#ffdf86", "#a8691a"); x.fillRect(0, 0, S, S); for (let i = 0; i < 260; i += 1) { x.fillStyle = R() > 0.5 ? "rgba(255,250,220,.5)" : "rgba(110,60,10,.3)"; x.fillRect(R() * S, R() * S, 1 + R() * 7, 1 + R() * 2); } }
  if (ink === "glitter") for (let i = 0; i < 5200; i += 1) { const k = R(); x.fillStyle = k > 0.94 ? "#ffffff" : k > 0.7 ? mix(c, "#ffffff", 0.6) : k > 0.4 ? mix(c, "#1a0a2a", 0.35) : mix(c, ["#ff9ae0", "#9ae8ff", "#fff29a"][i % 3], 0.5); x.fillRect(R() * S, R() * S, 1 + R() * 2.4, 1 + R() * 2.4); }
  if (ink === "chalk" || ink === "pencil" || ink === "crayon") {
    x.globalCompositeOperation = "destination-out";
    const n = { chalk: 9500, pencil: 5200, crayon: 3000 }[ink];
    for (let i = 0; i < n; i += 1) { x.fillStyle = `rgba(0,0,0,${0.15 + R() * (ink === "pencil" ? 0.45 : 0.75)})`; const s = ink === "crayon" ? 1 + R() * 3.4 : 0.6 + R() * 1.8; x.fillRect(R() * S, R() * S, s * (ink === "crayon" ? 1.8 : 1), s); }
    if (ink === "crayon") for (let i = 0; i < 46; i += 1) { x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(R() * S, R() * S, 20 + R() * 50, 1.4); }
  }
  tiles.set(key, x.canvas);
  return x.canvas;
}
const fill = (x: X, ink: Ink, c: string): string | CanvasPattern => (ink === "marker" || ink === "paint" || ink === "neon" ? c : x.createPattern(tile(ink, c), "repeat")!);
const trace = (x: X, p: number[]) => {
  x.beginPath(); x.moveTo(p[0], p[1]);
  if (p.length < 6) { x.lineTo(p[p.length - 2] + 0.01, p[p.length - 1]); return; }
  for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  x.lineTo(p[p.length - 2], p[p.length - 1]);
};
export function stroke(x: X, s: Pick<Stroke, "ink" | "c" | "w" | "p" | "rub">) {
  x.save(); x.lineCap = x.lineJoin = "round";
  if (s.rub) { x.globalCompositeOperation = "destination-out"; x.lineWidth = s.w * 2.2; trace(x, s.p); x.stroke(); x.restore(); return; }
  const go = (w: number, c: string | CanvasPattern, a = 1, dx = 0, dy = 0) => { x.save(); x.translate(dx, dy); x.globalAlpha = a; x.strokeStyle = c; x.lineWidth = w; trace(x, s.p); x.stroke(); x.restore(); };
  const { w, c, ink } = s;
  if (ink === "neon") { x.shadowColor = c; x.shadowBlur = w * 2.6 * K; go(w * 0.8, c); x.shadowBlur = w * 1.1 * K; go(w * 0.8, mix(c, "#ffffff", 0.25)); flat(x); go(w * 0.34, mix(c, "#ffffff", 0.86)); }
  else if (ink === "paint") { drop(x, 3, 2, 0.35); go(w * 1.15, c); flat(x); [[-0.3, -0.24, 0.3], [0.26, 0.2, -0.24], [0.1, -0.34, 0.42], [-0.16, 0.34, -0.3]].forEach(([dx, dy, k]) => go(w * 0.16, k > 0 ? mix(c, "#ffffff", k) : mix(c, "#000000", -k), 0.55, dx * w, dy * w)); }
  else if (ink === "marker") { go(w * 1.05, c, 0.94); go(w * 0.5, mix(c, "#000000", 0.25), 0.2); }
  else if (ink === "gold") { drop(x, 3, 2, 0.5); go(w, fill(x, ink, c)); flat(x); go(w * 0.18, "#fffbe0", 0.65, -w * 0.18, -w * 0.2); }
  else if (ink === "glitter") { drop(x, 4, 3, 0.4); go(w * 1.1, c, 0.95); flat(x); go(w * 1.1, fill(x, ink, c)); }
  else if (ink === "chalk") { go(w * 1.25, c, 0.16); go(w, fill(x, ink, c)); }
  else if (ink === "crayon") { go(w * 0.9, c, 0.45); go(w * 1.1, fill(x, ink, c)); }
  else { go(Math.max(2, w * 0.5), fill(x, ink, c)); }
  x.restore();
}
/** A line of words in whatever it's written with. */
function letter(x: X, l: string, ink: Ink, c: string, px: number) {
  if (ink === "neon") { x.save(); x.shadowColor = c; x.shadowBlur = px * 0.4 * K; x.fillStyle = c; x.fillText(l, 0, 0); x.shadowBlur = px * 0.16 * K; x.fillStyle = mix(c, "#ffffff", 0.8); x.fillText(l, 0, 0); x.restore(); return; }
  if (ink === "chalk") { x.fillStyle = fade(c, 0.22); x.fillText(l, 0, 0); }
  if (ink === "crayon") { x.fillStyle = fade(c, 0.5); x.fillText(l, 0, 0); }
  if (ink === "gold" || ink === "glitter") { x.save(); drop(x, 2, 2, 0.5); x.fillStyle = c; x.fillText(l, 0, 0); x.restore(); }
  x.fillStyle = fill(x, ink, c); x.fillText(l, 0, 0);
}

// ---- what it's made of ----
const grainy = (x: X, w: number, h: number, c: string, R: () => number, n = 60) => { x.fillStyle = c; x.fillRect(0, 0, w, h); for (let i = 0; i < n; i += 1) { const v = R() * h; x.strokeStyle = R() > 0.35 ? `rgba(30,12,2,${0.06 + R() * 0.2})` : `rgba(255,230,190,${0.05 + R() * 0.12})`; x.lineWidth = 0.6 + R() * 2.4; x.beginPath(); const a = 1 + R() * 5; const f = 0.004 + R() * 0.01; for (let u = 0; u <= w + 20; u += 20) x.lineTo(u, v + Math.sin(u * f + i) * a); x.stroke(); } };
const BASE: Record<string, (x: X, R: () => number, look: Look3) => void> = {
  cork(x, R) { x.fillStyle = "#c48d57"; x.fillRect(0, 0, BW, BH); for (let i = 0; i < 9000; i += 1) { const k = R(); x.fillStyle = k > 0.8 ? "rgba(74,40,16,.55)" : k > 0.4 ? "rgba(150,94,48,.5)" : "rgba(236,190,132,.5)"; x.beginPath(); x.ellipse(R() * BW, R() * BH, 1 + R() * 6, 1 + R() * 3.4, R() * 3, 0, TAU); x.fill(); } for (let i = 0; i < 240; i += 1) { x.fillStyle = "rgba(60,30,10,.7)"; x.beginPath(); x.ellipse(R() * BW, R() * BH, 2 + R() * 5, 1 + R() * 2, R() * 3, 0, TAU); x.fill(); } },
  linen(x, R, l) { x.fillStyle = "#e9dfcb"; x.fillRect(0, 0, BW, BH); x.lineWidth = 1.4; for (let i = 0; i < BW; i += 3.4) { x.strokeStyle = `rgba(120,96,60,${0.05 + R() * 0.12})`; x.beginPath(); x.moveTo(i, 0); x.lineTo(i, BH); x.stroke(); } for (let i = 0; i < BH; i += 3.4) { x.strokeStyle = `rgba(255,255,255,${0.1 + R() * 0.2})`; x.beginPath(); x.moveTo(0, i); x.lineTo(BW, i); x.stroke(); }
    const q = 208; for (const s of [1, -1]) for (let i = -7; i < 13; i += 1) { x.save(); drop(x, 7, 5, 0.3); x.translate(s > 0 ? i * q : BW - i * q, 0); x.rotate(s * Math.PI / 4); x.fillStyle = grad(x, [0, 0, 18, 0], mix(l.trim, "#000000", 0.2), mix(l.trim, "#ffffff", 0.32), l.trim, mix(l.trim, "#000000", 0.25)); x.fillRect(0, -1500, 18, 4200); x.restore(); }
    for (let i = -1; i < 11; i += 1) for (let j = -1; j < 13; j += 1) if ((i + j) % 2 === 0) { x.save(); drop(x, 6, 4, 0.4); const cx = 13 + (i * q) / 2; const cy = (j * q) / 2; const g = x.createRadialGradient(cx - 4, cy - 5, 1, cx, cy, 13); g.addColorStop(0, "#fff6cc"); g.addColorStop(0.5, "#e0a63e"); g.addColorStop(1, "#7d5012"); dot(x, cx, cy, 12, g); x.restore(); } },
  chalk(x, R) { x.fillStyle = grad(x, [0, 0, BW, BH], "#2d3d36", "#22302b", "#2a3a34"); x.fillRect(0, 0, BW, BH); for (let i = 0; i < 30; i += 1) { let u = R() * BW; let v = R() * BH; const a = R() * 3; const r = 60 + R() * 90; for (let k = 0; k < 9; k += 1) { glow(x, u, v, r, "#e6f2ea", 0.035); u += Math.cos(a + k * 0.16) * r * 0.5; v += Math.sin(a + k * 0.16) * r * 0.36; } } for (let i = 0; i < 4200; i += 1) { x.fillStyle = `rgba(240,250,244,${R() * 0.13})`; x.fillRect(R() * BW, R() * BH, 1 + R() * 2, 1 + R() * 2); } x.save(); x.globalAlpha = 0.045; x.fillStyle = "#fff"; x.font = css("Caveat", 130); x.rotate(-0.06); x.fillText("7 x 8 = moon", 120, 420); x.fillText("be home by dark", 180, 900); x.restore(); x.fillStyle = grad(x, [0, BH - 60, 0, BH], "rgba(255,255,255,0)", "rgba(240,246,240,.16)"); x.fillRect(0, BH - 60, BW, 60); },
  white(x, R) { x.fillStyle = grad(x, [0, 0, BW, BH], "#ffffff", "#eef3f8", "#f8fbfd"); x.fillRect(0, 0, BW, BH); x.save(); x.globalAlpha = 0.5; x.fillStyle = grad(x, [0, 0, 700, 700], "rgba(255,255,255,0)", "rgba(200,218,236,.5)", "rgba(255,255,255,0)"); x.fillRect(0, 0, BW, BH); x.restore(); for (let i = 0; i < 12; i += 1) { x.strokeStyle = ["rgba(40,90,220,.035)", "rgba(220,40,60,.03)", "rgba(20,120,70,.03)"][i % 3]; x.lineWidth = 8 + R() * 40; x.lineCap = "round"; x.beginPath(); const u = R() * BW; const v = R() * BH; x.moveTo(u, v); x.lineTo(u + 100 + R() * 260, v + R() * 40 - 20); x.stroke(); } x.save(); drop(x, 14, 8, 0.35); x.fillStyle = grad(x, [0, BH - 34, 0, BH], "#f4f7fa", "#9aa8b8", "#dfe6ee"); x.beginPath(); x.roundRect(120, BH - 34, BW - 240, 30, 10); x.fill(); x.restore(); ["#e0283a", "#2456e0", "#1f9a55"].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.roundRect(200 + i * 150, BH - 50, 118, 20, 9); x.fill(); x.fillStyle = "#fff"; x.fillRect(236 + i * 150, BH - 50, 52, 20); }); },
  barn(x, R) { const n = 7; const w = BW / n; for (let i = 0; i < n; i += 1) { x.save(); x.translate((i + 1) * w, 0); x.rotate(Math.PI / 2); x.beginPath(); x.rect(0, 2, BH, w - 4); x.clip(); grainy(x, BH, w, ["#8e4a34", "#7f4030", "#9a5640", "#874636"][Math.floor(R() * 4)], R, 46); for (let k = 0; k < 2; k += 1) { const u = R() * BH; const v = w * (0.25 + R() * 0.5); for (let q = 5; q > 0; q -= 1) { x.strokeStyle = "rgba(40,14,6,.4)"; x.lineWidth = 2; x.beginPath(); x.ellipse(u, v, q * 8, q * 4, 0, 0, TAU); x.stroke(); } } x.fillStyle = "rgba(235,225,215,.1)"; for (let k = 0; k < 70; k += 1) x.fillRect(R() * BH, R() * w, 30 + R() * 140, 1 + R() * 3); x.restore(); x.fillStyle = "rgba(20,6,4,.75)"; x.fillRect(i * w - 2, 0, 4, BH); for (const y of [70, BH - 70]) for (const d of [0.26, 0.74]) { dot(x, (i + d) * w, y, 7, "#2c211e"); dot(x, (i + d) * w - 2, y - 2, 2.4, "#8d8078"); } } },
  brick(x, R) { x.fillStyle = "#b9aa9c"; x.fillRect(0, 0, BW, BH); const h = 62; const w = 158; for (let j = 0; j * h < BH; j += 1) for (let i = -1; i * w < BW + w; i += 1) { const c = ["#9c4a38", "#8a3d30", "#a85a44", "#7e3a34", "#b0654c"][Math.floor(R() * 5)]; const u = i * w + (j % 2 ? w / 2 : 0); x.fillStyle = grad(x, [0, j * h, 0, j * h + h], mix(c, "#ffffff", 0.12), c, mix(c, "#000000", 0.22)); x.beginPath(); x.roundRect(u + 4, j * h + 4, w - 8, h - 8, 5); x.fill(); for (let k = 0; k < 26; k += 1) { x.fillStyle = R() > 0.5 ? "rgba(40,10,6,.24)" : "rgba(255,220,200,.16)"; x.fillRect(u + 6 + R() * (w - 16), j * h + 6 + R() * (h - 16), 1 + R() * 7, 1 + R() * 3); } } for (let i = 0; i < 9; i += 1) { x.save(); x.globalAlpha = 0.09; glow(x, R() * BW, R() * BH, 170 + R() * 170, "#fff6e8", 1); x.restore(); } },
  fridge(x) { x.fillStyle = grad(x, [0, 0, BW, 0], "#7fb8ae", "#a9dcd1", "#b9e6dc", "#93cabf", "#74aca2"); x.fillRect(0, 0, BW, BH); x.fillStyle = grad(x, [0, 0, 0, BH], "rgba(255,255,255,.3)", "rgba(255,255,255,0)", "rgba(10,50,50,.18)"); x.fillRect(0, 0, BW, BH); x.strokeStyle = "rgba(20,70,66,.55)"; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 262); x.lineTo(BW, 262); x.stroke(); x.strokeStyle = "rgba(255,255,255,.5)"; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 267); x.lineTo(BW, 267); x.stroke(); for (const [y, h] of [[70, 150], [330, 300]]) { x.save(); drop(x, 16, 9, 0.45); x.fillStyle = grad(x, [22, 0, 58, 0], "#76838c", "#ffffff", "#b6c2ca", "#5c6870"); x.beginPath(); x.roundRect(22, y, 34, h, 17); x.fill(); x.restore(); } x.save(); drop(x, 4, 3, 0.4); x.fillStyle = grad(x, [0, 40, 0, 90], "#ffffff", "#98a6b0", "#e8eef2"); x.font = css("Pacifico", 62); x.textAlign = "right"; x.fillText("Moonaire", BW - 60, 104); x.restore(); x.save(); x.globalAlpha = 0.16; x.fillStyle = "#fff"; x.beginPath(); x.moveTo(620, 0); x.lineTo(760, 0); x.lineTo(420, BH); x.lineTo(280, BH); x.fill(); x.restore(); },
  bark(x, R) { x.fillStyle = "#efe6d8"; x.fillRect(0, 0, BW, BH); for (let i = 0; i < 60; i += 1) glow(x, R() * BW, R() * BH, 80 + R() * 200, R() > 0.5 ? "#ffffff" : "#d8c4a8", 0.3); for (let i = 0; i < 420; i += 1) { const w = 10 + R() ** 3 * 190; x.fillStyle = `rgba(50,34,28,${0.2 + R() * 0.5})`; x.beginPath(); x.ellipse(R() * BW, R() * BH, w, 1 + R() * 3.6, 0, 0, TAU); x.fill(); } for (let i = 0; i < 5; i += 1) { const u = R() * BW; const v = 120 + R() * (BH - 240); const w = 60 + R() * 90; x.fillStyle = "#3a2822"; x.beginPath(); x.ellipse(u, v, w, w * 0.32, 0, 0, TAU); x.fill(); x.strokeStyle = "rgba(60,40,32,.45)"; x.lineWidth = 6; for (let k = 1; k < 4; k += 1) { x.beginPath(); x.ellipse(u, v, w + k * 20, w * 0.32 + k * 13, 0, 0, TAU); x.stroke(); } } for (let i = 0; i < 4; i += 1) { const v = R() * BH; const u = R() * 700; x.save(); drop(x, 9, 7, 0.4); x.fillStyle = grad(x, [0, v, 0, v + 50], "#c98f62", "#f1ddc2"); x.beginPath(); x.moveTo(u, v); x.quadraticCurveTo(u + 130, v + 36, u + 300, v + 6); x.quadraticCurveTo(u + 160, v + 78, u, v); x.fill(); x.restore(); } },
  quilt(x, R, l) { const q = 250; const C = [l.paint, l.trim, "#f4ead6", mix(l.paint, "#1a1030", 0.45), mix(l.trim, "#ffffff", 0.45), "#d65a5a", "#4a7ab0"]; for (let j = 0; j < 5; j += 1) for (let i = 0; i < 4; i += 1) { const [a, b] = [C[(i * 3 + j * 2) % 7], C[(i * 3 + j * 2 + 3) % 7]]; x.save(); x.translate(i * q, j * q); x.fillStyle = a; x.fillRect(0, 0, q, q); const m = (i + j * 3) % 5; x.fillStyle = b; if (m === 0) for (let k = 0; k < 25; k += 1) dot(x, 25 + (k % 5) * 50, 25 + Math.floor(k / 5) * 50, 9, b); if (m === 1) for (let k = 0; k < 6; k += 1) x.fillRect(k * 42, 0, 20, q); if (m === 2) for (let k = 0; k < 4; k += 1) { x.beginPath(); x.moveTo((k % 2) * 125, Math.floor(k / 2) * 125); x.lineTo((k % 2) * 125 + 125, Math.floor(k / 2) * 125); x.lineTo((k % 2) * 125, Math.floor(k / 2) * 125 + 125); x.fill(); } if (m === 3) { x.globalAlpha = 0.55; for (let k = 0; k < 4; k += 1) { x.fillRect(k * 64 + 10, 0, 26, q); x.fillRect(0, k * 64 + 10, q, 26); } x.globalAlpha = 1; } if (m === 4) { x.translate(125, 125); x.fill(new Path2D(SHAPES.star.d)); x.translate(-125, -125); } x.fillStyle = "rgba(255,255,255,.05)"; for (let k = 0; k < 80; k += 1) x.fillRect(0, k * 3.2, q, 1.2); x.strokeStyle = "rgba(255,250,235,.8)"; x.lineWidth = 3; x.setLineDash([12, 9]); x.strokeRect(11, 11, q - 22, q - 22); x.setLineDash([]); const g = x.createRadialGradient(125, 125, 40, 125, 125, 180); g.addColorStop(0, "rgba(255,255,255,.13)"); g.addColorStop(1, "rgba(20,6,30,.32)"); x.fillStyle = g; x.fillRect(0, 0, q, q); x.restore(); } void R; },
  map(x, R) { x.fillStyle = "#e8d5a6"; x.fillRect(0, 0, BW, BH); for (let i = 0; i < 40; i += 1) glow(x, R() * BW, R() * BH, 90 + R() * 240, R() > 0.5 ? "#c9a662" : "#fff2cf", 0.24); const land = (cx: number, cy: number, r: number) => { const p = new Path2D(); for (let i = 0; i <= 60; i += 1) { const a = (i / 60) * TAU; const d = r * (0.78 + 0.16 * Math.sin(a * 3 + cx) + 0.1 * Math.sin(a * 7 + cy) + R() * 0.05); p.lineTo(cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d); } p.closePath(); for (let k = 4; k > 0; k -= 1) { x.strokeStyle = `rgba(70,110,120,${0.1 + (4 - k) * 0.05})`; x.lineWidth = k * 15; x.stroke(p); } x.fillStyle = "#d9bd7f"; x.fill(p); x.strokeStyle = "#6a4420"; x.lineWidth = 3.4; x.stroke(p); }; land(330, 340, 210); land(690, 820, 260); land(180, 1010, 110); land(820, 260, 90); x.strokeStyle = "#8a5a2c"; x.lineWidth = 3.4; x.lineJoin = "round"; for (const [u, v] of [[300, 300], [350, 330], [270, 350], [650, 780], [710, 810], [760, 770]]) { x.beginPath(); x.moveTo(u - 26, v + 22); x.lineTo(u, v - 22); x.lineTo(u + 26, v + 22); x.moveTo(u, v - 22); x.lineTo(u + 7, v + 14); x.stroke(); } x.strokeStyle = "#b03a28"; x.lineWidth = 6; x.setLineDash([18, 15]); x.beginPath(); x.moveTo(390, 390); x.bezierCurveTo(520, 520, 380, 640, 560, 700); x.bezierCurveTo(660, 740, 620, 880, 760, 920); x.stroke(); x.setLineDash([]); x.lineWidth = 11; x.beginPath(); x.moveTo(742, 902); x.lineTo(778, 938); x.moveTo(778, 902); x.lineTo(742, 938); x.stroke(); x.save(); x.translate(830, 1110); for (let i = 0; i < 8; i += 1) { x.rotate(Math.PI / 4); x.fillStyle = i % 2 ? "#6a4420" : "#a8482f"; x.beginPath(); x.moveTo(0, i % 2 ? -86 : -56); x.lineTo(12, -12); x.lineTo(-12, -12); x.fill(); } x.strokeStyle = "#6a4420"; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 62, 0, TAU); x.stroke(); x.restore(); x.strokeStyle = "rgba(120,80,30,.22)"; x.lineWidth = 2; for (const u of [BW / 3, (BW / 3) * 2]) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u, BH); x.stroke(); } for (const v of [BH / 3, (BH / 3) * 2]) { x.beginPath(); x.moveTo(0, v); x.lineTo(BW, v); x.stroke(); } },
  rock(x, R) { x.fillStyle = grad(x, [0, 0, BW, BH], "#a4a8ba", "#7f8498", "#8f93a8"); x.fillRect(0, 0, BW, BH); for (let i = 0; i < 5200; i += 1) { x.fillStyle = R() > 0.5 ? "rgba(255,255,255,.13)" : "rgba(20,22,44,.16)"; x.beginPath(); x.arc(R() * BW, R() * BH, 0.6 + R() * 3, 0, TAU); x.fill(); } for (let i = 0; i < 46; i += 1) { const r = 12 + R() ** 3 * 150; const u = R() * BW; const v = R() * BH; x.fillStyle = grad(x, [u - r, v - r, u + r, v + r], "rgba(26,28,56,.62)", "rgba(110,114,136,.3)", "rgba(240,242,255,.34)"); x.beginPath(); x.ellipse(u, v, r, r * 0.86, 0, 0, TAU); x.fill(); x.strokeStyle = "rgba(255,255,255,.34)"; x.lineWidth = 1 + r * 0.05; x.beginPath(); x.ellipse(u, v, r * 1.04, r * 0.9, 0, 0.1, 2.2); x.stroke(); } },
  sky(x, R) { x.fillStyle = grad(x, [0, 0, 0, BH], "#050822", "#141245", "#3b1f63", "#803a63"); x.fillRect(0, 0, BW, BH); x.save(); x.translate(BW / 2, BH / 2); x.rotate(-0.7); for (let i = 0; i < 60; i += 1) glow(x, (R() - 0.5) * 1700, (R() - 0.5) * 220, 60 + R() * 150, ["#8a7aff", "#ff9ad8", "#6ad0ff"][i % 3], 0.07); x.restore(); for (let i = 0; i < 700; i += 1) { const r = 0.5 + R() ** 6 * 4; dot(x, R() * BW, R() * BH * 0.92, r, `rgba(255,255,255,${0.35 + R() * 0.65})`); if (r > 2.6) glow(x, R() * BW, R() * BH * 0.9, 20, "#cfe0ff", 0.5); } glow(x, 780, 230, 240, "#ffe9b0", 0.6); dot(x, 780, 230, 78, grad(x, [720, 170, 840, 300], "#fffbe6", "#f3cf86")); for (const [a, b, r] of [[755, 210, 16], [805, 250, 22], [790, 190, 9], [750, 262, 11]]) dot(x, a, b, r, "rgba(190,140,70,.3)"); x.fillStyle = "#0b0a26"; x.beginPath(); x.moveTo(0, BH); let u = 0; while (u < BW + 40) { const h = 60 + R() * 120; x.lineTo(u, BH - 40); x.lineTo(u + 17, BH - 40 - h); x.lineTo(u + 34, BH - 40); u += 26 + R() * 14; } x.lineTo(BW, BH); x.fill(); x.save(); x.globalAlpha = 0.09; x.fillStyle = "#fff"; for (const [a, w] of [[180, 130], [360, 40]]) { x.beginPath(); x.moveTo(a + 300, 0); x.lineTo(a + 300 + w, 0); x.lineTo(a - 200 + w, BH); x.lineTo(a - 200, BH); x.fill(); } x.restore(); },
};
type Look3 = { paint: string; trim: string; glow: string };

// ---- what's round it ----
/** Four sides, each drawn lying flat and cut to a neat corner. */
const sides = (x: X, side: (x: X, l: number, i: number) => void, mitre = true) => { for (const [i, [u, v, l]] of ([[0, 0, FW], [FW, 0, FH], [FW, FH, FW], [0, FH, FH]] as const).entries()) { x.save(); x.translate(u, v); x.rotate((i * Math.PI) / 2); if (mitre) { x.beginPath(); x.moveTo(0, 0); x.lineTo(l, 0); x.lineTo(l - OFF, OFF); x.lineTo(OFF, OFF); x.clip(); } side(x, l, i); x.restore(); } };
const LIT = [1.12, 0.9, 0.78, 1];
const lit = (x: X, l: number, i: number) => { const k = LIT[i]; x.fillStyle = k > 1 ? `rgba(255,255,255,${k - 1})` : `rgba(10,2,16,${1 - k})`; x.fillRect(0, 0, l, OFF); x.fillStyle = grad(x, [0, 0, 0, OFF], "rgba(255,255,255,.34)", "rgba(255,255,255,0)", "rgba(0,0,0,.08)", "rgba(0,0,0,.42)"); x.fillRect(0, 0, l, OFF); };
const EDGE: Record<string, (x: X, R: () => number) => void> = {
  pine(x, R) { sides(x, (y, l, i) => { grainy(y, l, OFF, "#cf9a5c", R, 26); lit(y, l, i); }); },
  painted(x, R) { sides(x, (y, l, i) => { y.fillStyle = "#f3efe6"; y.fillRect(0, 0, l, OFF); y.fillStyle = "rgba(0,0,0,.09)"; y.fillRect(0, 20, l, 3); y.fillRect(0, 42, l, 3); for (let k = 0; k < 46; k += 1) { y.fillStyle = "#a87a50"; y.beginPath(); y.ellipse(R() * l, R() > 0.5 ? R() * 7 : OFF - R() * 7, 4 + R() * 18, 1 + R() * 5, 0, 0, TAU); y.fill(); } lit(y, l, i); }); },
  brass(x, R) { sides(x, (y, l, i) => { y.fillStyle = grad(y, [0, 0, 0, OFF], "#fff0b4", "#c98b2a", "#f3c763", "#8d5a14", "#e2ab48", "#5a360a"); y.fillRect(0, 0, l, OFF); for (let k = 0; k < 90; k += 1) { y.fillStyle = "rgba(255,250,220,.12)"; y.fillRect(R() * l, R() * OFF, 30 + R() * 120, 1); } lit(y, l, i); for (let u = 60; u < l - 30; u += 100) { dot(y, u, 30, 11, "#6b430d"); dot(y, u - 1, 28, 10, "#f0c25e"); dot(y, u - 4, 24, 4, "#fffbe2"); } }); },
  birch(x, R) { sides(x, (y, l) => { y.fillStyle = grad(y, [0, 0, 0, OFF], "#fffaf0", "#eadfce", "#c5b49c", "#8c7a66"); y.beginPath(); y.roundRect(-6, 3, l + 12, OFF - 8, 26); y.fill(); for (let k = 0; k < l / 13; k += 1) { y.fillStyle = `rgba(46,32,26,${0.35 + R() * 0.5})`; y.beginPath(); y.ellipse(R() * l, 8 + R() * 40, 4 + R() * 22, 1 + R() * 3, 0, 0, TAU); y.fill(); } }, false); for (const [u, v] of [[30, 30], [FW - 30, 30], [FW - 30, FH - 30], [30, FH - 30]]) { x.save(); x.translate(u, v); for (const r of [Math.PI / 4, -Math.PI / 4]) for (let k = -2; k < 3; k += 1) { x.save(); x.rotate(r); drop(x, 3, 3, 0.5); x.strokeStyle = k % 2 ? "#d9b57c" : "#c49a5c"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(-34, k * 9); x.lineTo(34, k * 9); x.stroke(); x.restore(); } x.restore(); } },
  rope(x) { sides(x, (y, l) => { y.fillStyle = "#5b4226"; y.fillRect(0, 6, l, OFF - 12); for (let u = -40; u < l + 40; u += 25) { y.save(); y.translate(u, OFF / 2); y.fillStyle = grad(y, [0, -26, 0, 26], "#f6deb0", "#d9b277", "#a87c42", "#6d4b22"); y.beginPath(); y.ellipse(0, 0, 14, 32, 0.62, 0, TAU); y.fill(); y.strokeStyle = "rgba(90,58,22,.55)"; y.lineWidth = 2; for (const d of [-6, 0, 6]) { y.beginPath(); y.ellipse(d, 0, 5, 27, 0.62, 0.4, 2.7); y.stroke(); } y.restore(); } }, false); for (const [u, v] of [[34, 34], [FW - 34, 34], [FW - 34, FH - 34], [34, FH - 34]]) { x.save(); drop(x, 8, 5, 0.55); dot(x, u, v, 38, grad(x, [u - 30, v - 30, u + 30, v + 30], "#ffe9be", "#c1935a", "#76511f")); x.restore(); x.strokeStyle = "rgba(90,58,22,.6)"; x.lineWidth = 4; for (const r of [12, 22, 32]) { x.beginPath(); x.arc(u, v, r, 0.3, 5); x.stroke(); } } },
  vines(x, R) { sides(x, (y, l, i) => { grainy(y, l, OFF, "#7a5232", R, 26); lit(y, l, i); }); sides(x, (y, l) => { y.strokeStyle = "#3e6b34"; y.lineWidth = 7; y.lineCap = "round"; y.beginPath(); for (let u = 0; u <= l; u += 12) y.lineTo(u, 32 + Math.sin(u * 0.034) * 19); y.stroke(); for (let u = 14; u < l; u += 23) { const v = 32 + Math.sin(u * 0.034) * 19; const s = R() > 0.5 ? 1 : -1; y.save(); y.translate(u, v); y.rotate(s * (0.7 + R() * 0.7)); drop(y, 5, 4, 0.45); const c = ["#5fae4c", "#3f8a3c", "#86c65a", "#2f7038"][Math.floor(R() * 4)]; y.fillStyle = c; y.beginPath(); y.moveTo(0, 0); y.bezierCurveTo(14, -17, 34, -15, 42, 0); y.bezierCurveTo(34, 15, 14, 17, 0, 0); y.fill(); flat(y); y.strokeStyle = "rgba(255,255,230,.4)"; y.lineWidth = 1.6; y.beginPath(); y.moveTo(2, 0); y.lineTo(36, 0); y.stroke(); y.restore(); if (R() > 0.8) { y.save(); y.translate(u, v); drop(y, 5, 4, 0.4); const p = ["#ffffff", "#ff9ac0", "#ffd85a", "#c0a0ff"][Math.floor(R() * 4)]; for (let k = 0; k < 5; k += 1) dot(y, Math.cos(k * 1.257) * 9, Math.sin(k * 1.257) * 9, 8.5, p); flat(y); dot(y, 0, 0, 5.5, "#f2a526"); y.restore(); } } }, false); },
  neon(x) { sides(x, (y, l, i) => { y.fillStyle = grad(y, [0, 0, 0, OFF], "#2c2740", "#15121f", "#0b0912"); y.fillRect(0, 0, l, OFF); lit(y, l, i); }); for (const [c, d, w] of [["#ff3d9a", 22, 9], ["#39d8ff", 42, 7]] as const) { x.save(); x.lineWidth = w; x.shadowColor = c; for (const [b, k] of [[34, c], [14, mix(c, "#ffffff", 0.3)]] as const) { x.shadowBlur = b * K; x.strokeStyle = k; x.beginPath(); x.roundRect(d, d, FW - d * 2, FH - d * 2, 26); x.stroke(); } flat(x); x.lineWidth = w * 0.36; x.strokeStyle = mix(c, "#ffffff", 0.88); x.stroke(); x.restore(); } },
  gilt(x, R) { sides(x, (y, l, i) => { y.fillStyle = grad(y, [0, 0, 0, OFF], "#8a5a14", "#ffe89a", "#d8992a", "#fff2bc", "#b97a1c", "#6b410a"); y.fillRect(0, 0, l, OFF); lit(y, l, i); for (let u = 10; u < l; u += 62) for (const s of [1, -1]) { y.save(); y.translate(u + 31, 31); y.scale(s, 1); drop(y, 3, 3, 0.6); y.lineCap = "round"; for (const [w, c] of [[9, "#9a6416"], [5, "#ffe9a4"]] as const) { y.strokeStyle = c; y.lineWidth = w; y.beginPath(); y.moveTo(0, 22); y.bezierCurveTo(30, 18, 32, -18, 10, -16); y.bezierCurveTo(-3, -14, 4, 4, 13, -2); y.stroke(); } y.restore(); } for (let u = 10; u < l; u += 62) { dot(y, u + 31, 9, 6, "#fff0ba"); dot(y, u, 32, 8, "#8d5a10"); dot(y, u - 1, 30, 7, "#ffdf86"); } void R; }); for (const [u, v] of [[34, 34], [FW - 34, 34], [FW - 34, FH - 34], [34, FH - 34]]) { x.save(); x.translate(u, v); drop(x, 10, 6, 0.6); x.fillStyle = "#c98a22"; for (let k = 0; k < 10; k += 1) { x.rotate(TAU / 10); x.beginPath(); x.ellipse(0, -32, 11, 20, 0, 0, TAU); x.fill(); } flat(x); dot(x, 0, 0, 27, grad(x, [-20, -20, 20, 20], "#fffbe0", "#dc9f32", "#7a4a0c")); dot(x, 0, 0, 13, grad(x, [-9, -9, 9, 9], "#ff9aa8", "#c01838", "#5a0a20")); x.restore(); } },
};

// ---- the lights ----
const COLOURS = ["#ff5a5a", "#ffc83a", "#5cf08a", "#5ab8ff", "#ff7ad8"];
/** Where each one hangs: along the top in swags, a bit past the frame. */
const swag = (n: number, dip: number) => { const out: [number, number, number][] = []; const spans = 4; for (let s = 0; s < spans; s += 1) for (let i = 0; i < n; i += 1) { const u = (i + 0.5) / n; out.push([((s + u) * FW) / spans, 34 + Math.sin(u * Math.PI) * dip, s * n + i]); } return out; };
const wire = (x: X, dip: number, c = "#1d2a20") => { x.save(); drop(x, 4, 5, 0.4); x.strokeStyle = c; x.lineWidth = 5; for (let s = 0; s < 4; s += 1) { x.beginPath(); for (let i = 0; i <= 20; i += 1) x.lineTo(((s + i / 20) * FW) / 4, 34 + Math.sin((i / 20) * Math.PI) * dip); x.stroke(); } x.restore(); };
/** `shine` is only the light they give off, so it can breathe by itself on top of a board that isn't being repainted. */
export function paintLights(x: X, kind: string, look: Look3, shine: boolean) {
  if (kind === "none") return;
  if (shine) { x.globalCompositeOperation = "screen"; x.globalAlpha = 0.62; }
  if (kind === "bulbs") { if (!shine) wire(x, 46); for (const [u, v, i] of swag(5, 46)) { const c = COLOURS[i % 5]; if (shine) { glow(x, u, v + 34, 110, c, 0.62); continue; } x.save(); x.translate(u, v); drop(x, 5, 5, 0.4); x.fillStyle = "#22301f"; x.fillRect(-8, -2, 16, 18); x.fillStyle = grad(x, [-16, 14, 16, 60], "#ffffff", c, mix(c, "#000000", 0.25)); x.beginPath(); x.ellipse(0, 36, 16, 23, 0, 0, TAU); x.fill(); flat(x); x.fillStyle = "rgba(255,255,255,.75)"; x.beginPath(); x.ellipse(-6, 28, 4, 8, 0.3, 0, TAU); x.fill(); x.restore(); } }
  if (kind === "fairy") { const at: [number, number][] = []; for (let i = 0; i < 28; i += 1) at.push([((i + 0.5) / 28) * FW, 44 + Math.sin(i * 1.7) * 13]); for (let i = 1; i < 30; i += 1) at.push([44 + Math.sin(i * 1.9) * 12, (i / 30) * FH], [FW - 44 + Math.sin(i * 1.5) * 12, (i / 30) * FH]); if (!shine) { x.strokeStyle = "rgba(210,170,110,.8)"; x.lineWidth = 2; x.beginPath(); at.slice(0, 28).forEach(([u, v]) => x.lineTo(u, v)); x.stroke(); for (const s of [0, 1]) { x.beginPath(); at.slice(28).filter((_, i) => i % 2 === s).forEach(([u, v]) => x.lineTo(u, v)); x.stroke(); } } for (const [u, v] of at) if (shine) glow(x, u, v, 54, "#ffcf7a", 0.75); else dot(x, u, v, 6.5, "#fff6d8"); }
  if (kind === "bunting" && !shine) { wire(x, 34, "#f3ead6"); for (const [u, v, i] of swag(4, 34)) { const c = [look.paint, look.trim, "#fff4de", mix(look.glow, "#4060ff", 0.4)][i % 4]; x.save(); x.translate(u, v); x.rotate(((i % 4) - 1.5) * -0.07); drop(x, 8, 7, 0.4); x.fillStyle = grad(x, [0, 0, 0, 100], mix(c, "#ffffff", 0.18), mix(c, "#000000", 0.16)); x.beginPath(); x.moveTo(-36, -3); x.lineTo(36, -3); x.lineTo(0, 88); x.fill(); flat(x); x.save(); x.clip(); const b = isDark(c) ? "rgba(255,255,255,.75)" : "rgba(30,14,40,.4)"; if (i % 3 === 0) for (let k = 0; k < 16; k += 1) dot(x, -30 + (k % 5) * 16, 10 + Math.floor(k / 5) * 19, 4.6, b); else if (i % 3 === 1) { x.fillStyle = b; for (let k = -3; k < 4; k += 1) x.fillRect(k * 15, 0, 6, 100); } x.restore(); x.restore(); } }
  if (kind === "stars") { if (!shine) wire(x, 38, "#e8d8b0"); for (const [u, v, i] of swag(4, 38)) { const r = i % 2 ? 0.42 : 0.56; if (shine) { glow(x, u, v + 48, 120, "#ffd98a", 0.55); continue; } x.save(); x.translate(u, v + 48); x.strokeStyle = "#e8d8b0"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -48); x.lineTo(0, -40); x.stroke(); drop(x, 9, 8, 0.4); x.rotate((i % 3) * 0.14 - 0.14); x.scale(r, r); x.fillStyle = "#ffe39a"; x.fill(new Path2D(SHAPES.star.d)); flat(x); for (let k = 0; k < 5; k += 1) { x.save(); x.rotate((k * TAU) / 5); x.fillStyle = "rgba(190,120,30,.4)"; x.beginPath(); x.moveTo(0, -96); x.lineTo(28, -34); x.lineTo(0, 0); x.fill(); x.restore(); } x.restore(); } }
  if (kind === "lanterns") { if (!shine) wire(x, 30, "#40281c"); for (const [u, v, i] of swag(2, 30)) { const c = ["#ff5a4a", "#ffb23a", "#ff7a9a", "#ffd75a"][i % 4]; const s = i % 2 ? 0.86 : 1; if (shine) { glow(x, u, v + 62 * s, 170, c, 0.6); continue; } x.save(); x.translate(u, v + 8); x.scale(s, s); drop(x, 14, 12, 0.45); const g = x.createRadialGradient(-6, 54, 6, 0, 56, 58); g.addColorStop(0, "#fff6cc"); g.addColorStop(0.45, mix(c, "#ffffff", 0.22)); g.addColorStop(1, mix(c, "#5a0a20", 0.35)); x.fillStyle = g; x.beginPath(); x.ellipse(0, 54, 54, 46, 0, 0, TAU); x.fill(); flat(x); x.strokeStyle = "rgba(90,20,20,.35)"; x.lineWidth = 2; for (const k of [0.3, 0.62, 0.88]) { x.beginPath(); x.ellipse(0, 54, 54 * k, 46, 0, 0, TAU); x.stroke(); } x.fillStyle = "#5a2a18"; x.fillRect(-20, 4, 40, 9); x.fillRect(-20, 96, 40, 9); x.strokeStyle = "#ffcf5a"; x.lineWidth = 4; for (const d of [-9, 0, 9]) { x.beginPath(); x.moveTo(d * 0.5, 105); x.lineTo(d, 134); x.stroke(); } x.restore(); } }
  if (kind === "jars") { if (!shine) wire(x, 26, "#c9a56a"); for (const [u, v, i] of swag(2, 26)) { const R = dice(i * 91 + 7); if (shine) { for (let k = 0; k < 5; k += 1) glow(x, u - 22 + R() * 44, v + 46 + R() * 54, 46, "#dcff5a", 0.85); continue; } x.save(); x.translate(u, v); drop(x, 11, 9, 0.4); x.strokeStyle = "#c9a56a"; x.lineWidth = 4; x.beginPath(); x.moveTo(-19, 28); x.quadraticCurveTo(0, -14, 19, 28); x.stroke(); x.fillStyle = grad(x, [-30, 0, 30, 0], "rgba(220,245,255,.62)", "rgba(200,235,255,.2)", "rgba(230,250,255,.5)"); x.beginPath(); x.roundRect(-34, 38, 68, 78, 16); x.fill(); flat(x); x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 2.5; x.stroke(); x.fillStyle = grad(x, [0, 24, 0, 42], "#ffe2a0", "#a9752a"); x.beginPath(); x.roundRect(-27, 24, 54, 17, 5); x.fill(); x.strokeStyle = "rgba(255,255,255,.8)"; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.moveTo(-23, 58); x.lineTo(-23, 96); x.stroke(); for (let k = 0; k < 5; k += 1) dot(x, -22 + R() * 44, 46 + R() * 54, 3.6, "#f4ffb0"); x.restore(); } }
  if (shine) { x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; }
}

// ---- what holds things up ----
function holder(x: X, kind: string, id: number, top: number, w: number) {
  const c = ["#ff4f5e", "#3aa0ff", "#ffc13a", "#3ecf7a", "#b46aff", "#ff8a3a"][id % 6];
  const at = kind === "tape" ? top + 4 : kind === "pegs" ? top + 6 : top + 20;
  x.save(); x.translate(0, at);
  if (kind === "tape") { for (const s of w > 330 ? [-1, 1] : [0]) { x.save(); x.translate(s * (w / 2 - 34), 0); x.rotate(s ? s * -0.7 : ((id % 5) - 2) * 0.04); x.fillStyle = "rgba(255,244,200,.62)"; x.beginPath(); x.moveTo(-54, -15); for (let k = 0; k < 6; k += 1) x.lineTo(-54 + (k % 2) * 5, -15 + k * 6); x.lineTo(54, 15); for (let k = 0; k < 6; k += 1) x.lineTo(54 - (k % 2) * 5, 15 - k * 6); x.closePath(); x.fill(); x.fillStyle = "rgba(255,255,255,.28)"; x.fillRect(-48, -11, 96, 7); x.restore(); } }
  else if (kind === "pegs") { drop(x, 6, 5, 0.45); x.fillStyle = grad(x, [-13, 0, 13, 0], "#f0cf98", "#d9ab66", "#a8763a"); x.beginPath(); x.roundRect(-13, -42, 26, 76, 6); x.fill(); flat(x); x.fillStyle = "rgba(90,50,14,.6)"; x.fillRect(-1.5, -42, 3, 76); x.fillStyle = grad(x, [0, -8, 0, 6], "#f4f7fa", "#7d8894"); x.fillRect(-17, -8, 34, 10); }
  else if (kind === "nails") { drop(x, 5, 6, 0.6); dot(x, 0, 0, 12, grad(x, [-9, -9, 9, 9], "#fff6cc", "#dca13a", "#6d430c")); }
  else if (kind === "stars") { drop(x, 6, 6, 0.55); x.save(); x.scale(0.23, 0.23); x.fillStyle = grad(x, [-80, -80, 80, 80], "#fffbd8", "#ffc83a", "#b5701a"); x.fill(new Path2D(SHAPES.star.d)); x.restore(); flat(x); }
  else if (kind === "moons") { drop(x, 7, 7, 0.5); dot(x, 0, 0, 21, grad(x, [-16, -16, 16, 16], "#fffdf0", "#ecdcae", "#a4905c")); flat(x); for (const [a, b, r] of [[-7, -4, 4.4], [6, 5, 5.4], [5, -9, 2.8], [-4, 9, 3]]) dot(x, a, b, r, "rgba(140,112,60,.4)"); }
  else if (kind === "wax") { const q = ["#b01a30", "#1f4a8a", "#2c6a44", "#7a2a7a"][id % 4]; drop(x, 6, 5, 0.5); x.fillStyle = grad(x, [-22, -22, 22, 22], mix(q, "#ffffff", 0.35), q, mix(q, "#000000", 0.35)); x.beginPath(); for (let k = 0; k <= 20; k += 1) { const a = (k / 20) * TAU; const r = 23 + Math.sin(k * 2.3 + id) * 3.4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); flat(x); x.strokeStyle = mix(q, "#000000", 0.35); x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 15, 0, TAU); x.stroke(); x.save(); x.scale(0.1, 0.1); x.fillStyle = mix(q, "#ffffff", 0.4); x.fill(new Path2D(SHAPES.moon.d)); x.restore(); }
  else if (kind === "paws") { drop(x, 6, 6, 0.5); x.fillStyle = "#3a2630"; x.beginPath(); x.ellipse(0, 7, 14, 11, 0, 0, TAU); x.fill(); for (const [a, b] of [[-15, -5], [-6, -13], [6, -13], [15, -5]]) dot(x, a, b, 5.8, "#3a2630"); flat(x); x.fillStyle = "rgba(255,255,255,.22)"; x.beginPath(); x.ellipse(-4, 3, 5, 3, 0, 0, TAU); x.fill(); }
  else { drop(x, 6, 9, 0.5, 4); dot(x, 0, 0, 15, grad(x, [-12, -12, 12, 12], mix(c, "#ffffff", 0.6), c, mix(c, "#000000", 0.4))); flat(x); dot(x, 0, 0, 9, mix(c, "#ffffff", 0.14)); x.fillStyle = "rgba(255,255,255,.85)"; x.beginPath(); x.ellipse(-4, -5, 3.6, 2.4, -0.6, 0, TAU); x.fill(); }
  x.restore();
}

// ---- notes ----
const PAPER: Record<string, { w: number; h: number; pad: [top: number, right: number, bottom: number, left: number]; c?: string }> = {
  sticky: { w: 300, h: 300, pad: [44, 24, 26, 24] }, lined: { w: 340, h: 400, pad: [66, 26, 24, 66], c: "#fffdf4" }, torn: { w: 340, h: 260, pad: [42, 28, 40, 28] }, none: { w: 700, h: 0, pad: [0, 0, 0, 0] },
  kraft: { w: 340, h: 240, pad: [42, 28, 28, 28], c: "#c79a66" }, graph: { w: 320, h: 320, pad: [44, 26, 26, 26], c: "#f7fbff" }, ticket: { w: 430, h: 190, pad: [30, 62, 26, 62] }, scroll: { w: 380, h: 330, pad: [66, 44, 56, 44], c: "#f0dcae" },
  leaf: { w: 380, h: 380, pad: [120, 84, 96, 84] }, moon: { w: 330, h: 400, pad: [70, 34, 40, 34], c: "#1b1650" },
};
export const paperHasColour = (k: string) => !PAPER[k]?.c && k !== "none";
export const paperColour = (n: Pick<Note, "paper" | "c">) => PAPER[n.paper]?.c ?? n.c;
let ruler: X | null = null;
const laid = new Map<string, { px: number; lines: string[] }>();
/** The biggest it can be written and still fit, broken into lines where it has to be. */
export function lay(text: string, font: string, w: number, h: number, most: number, least = 17): { px: number; lines: string[] } {
  const key = `${font}|${w}|${h}|${most}|${text}`;
  const had = laid.get(key);
  if (had) return had;
  ruler ??= sheet(8, 8);
  const wide = (l: string) => ruler!.measureText(l).width;
  let out = { px: least, lines: [text] };
  for (let px = most; px >= least; px -= px > 60 ? 6 : 2) {
    ruler.font = css(font, px);
    const lines: string[] = [];
    let split = false;
    for (const para of text.split("\n")) {
      let l = "";
      for (const word of para.split(" ")) {
        const next = l ? `${l} ${word}` : word;
        if (wide(next) <= w) { l = next; continue; }
        if (l) lines.push(l);
        l = word;
        while (wide(l) > w && l.length > 1) { let n = l.length - 1; while (n > 1 && wide(l.slice(0, n)) > w) n -= 1; lines.push(l.slice(0, n)); l = l.slice(n); split = true; }
      }
      lines.push(l);
    }
    out = { px, lines };
    if (lines.length * px * 1.12 <= h && !split) break;
  }
  if (laid.size > 400) laid.clear();
  laid.set(key, out);
  return out;
}
const MAPLE = "M0-98 16-60 36-70 29-20 54-46 62-29 94-36 81-6 97 5 55 38 60 54 7 45 8 97-8 97-7 45-60 54-55 38-97 5-81-6-94-36-62-29-54-46-29-20-36-70-16-60Z";
const NONE_H = 1.12;
const freeSize = (n: Note): [number, number] => { const { px, lines } = lay(n.text || "…", n.font, 760, 1100, 92, 60); ruler!.font = css(n.font, px); return [Math.max(90, ...lines.map((l) => ruler!.measureText(l).width)) + 24, lines.length * px * NONE_H + 20]; };
function paper(x: X, n: Note, w: number, h: number) {
  const R = dice(n.id * 37 + 11);
  const c = paperColour(n);
  const box = () => { x.beginPath(); x.rect(-w / 2, -h / 2, w, h); };
  x.save(); drop(x, 16, 9, 0.36, 3);
  if (n.paper === "torn") { x.beginPath(); x.moveTo(-w / 2, -h / 2); x.lineTo(w / 2, -h / 2); x.lineTo(w / 2, h / 2 - 16); for (let u = w / 2; u > -w / 2; u -= 8 + R() * 9) x.lineTo(u, h / 2 - 6 - R() * 18); x.lineTo(-w / 2, h / 2 - 14); x.closePath(); }
  else if (n.paper === "ticket") { x.beginPath(); x.moveTo(-w / 2, -h / 2); x.lineTo(w / 2, -h / 2); for (let v = -h / 2; v < h / 2 - 4; v += 19) x.arc(w / 2, v + 9.5, 6, -Math.PI / 2, Math.PI / 2, true); x.lineTo(w / 2, h / 2); x.lineTo(-w / 2, h / 2); for (let v = h / 2; v > -h / 2 + 4; v -= 19) x.arc(-w / 2, v - 9.5, 6, Math.PI / 2, -Math.PI / 2, true); x.closePath(); }
  else if (n.paper === "scroll") { x.beginPath(); x.rect(-w / 2 + 16, -h / 2 + 18, w - 32, h - 36); }
  else if (n.paper !== "leaf") box();
  if (n.paper === "leaf") { x.save(); x.scale(w / 196, h / 196); x.fillStyle = grad(x, [-60, -90, 60, 90], mix(c, "#ffffff", 0.24), c, mix(c, "#4a0a10", 0.4)); x.fill(new Path2D(MAPLE)); flat(x); x.strokeStyle = fade(mix(c, "#4a0a10", 0.6), 0.5); x.lineWidth = 1.2; for (const [a, b] of [[0, -88], [74, -30], [-74, -30], [48, 42], [-48, 42]]) { x.beginPath(); x.moveTo(0, 46); x.lineTo(a, b); x.stroke(); } x.restore(); x.restore(); return; }
  x.fillStyle = n.paper === "sticky" ? grad(x, [-w / 2, -h / 2, w / 2, h / 2], mix(c, "#ffffff", 0.16), c, mix(c, "#000000", 0.08)) : n.paper === "moon" ? grad(x, [0, -h / 2, 0, h / 2], "#241c68", "#0d0b34") : c;
  x.fill(); flat(x); x.save(); x.clip();
  if (n.paper === "lined") { x.strokeStyle = "rgba(70,130,210,.42)"; x.lineWidth = 1.6; for (let v = -h / 2 + 62; v < h / 2; v += 30) { x.beginPath(); x.moveTo(-w / 2, v); x.lineTo(w / 2, v); x.stroke(); } x.strokeStyle = "rgba(230,60,80,.5)"; x.beginPath(); x.moveTo(-w / 2 + 54, -h / 2); x.lineTo(-w / 2 + 54, h / 2); x.stroke(); for (const v of [-130, 0, 130]) dot(x, -w / 2 + 24, v, 9, "rgba(40,24,20,.55)"); }
  if (n.paper === "graph") { x.lineWidth = 1; for (let k = 0; k < 20; k += 1) { x.strokeStyle = k % 4 ? "rgba(60,140,220,.22)" : "rgba(60,140,220,.5)"; for (const [a, b, p, q] of [[-w / 2 + k * 16, -h / 2, -w / 2 + k * 16, h / 2], [-w / 2, -h / 2 + k * 16, w / 2, -h / 2 + k * 16]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(p, q); x.stroke(); } } }
  if (n.paper === "kraft") for (let i = 0; i < 380; i += 1) { x.strokeStyle = R() > 0.5 ? "rgba(90,54,20,.2)" : "rgba(255,230,190,.22)"; x.lineWidth = 1; const u = -w / 2 + R() * w; const v = -h / 2 + R() * h; x.beginPath(); x.moveTo(u, v); x.lineTo(u + R() * 16 - 8, v + R() * 8 - 4); x.stroke(); }
  if (n.paper === "ticket") { x.strokeStyle = fade(mix(c, "#000000", 0.5), 0.6); x.lineWidth = 3; x.strokeRect(-w / 2 + 22, -h / 2 + 14, w - 44, h - 28); x.setLineDash([7, 7]); x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2 - 52, -h / 2 + 16); x.lineTo(w / 2 - 52, h / 2 - 16); x.stroke(); x.setLineDash([]); }
  if (n.paper === "moon") { for (let i = 0; i < 90; i += 1) dot(x, -w / 2 + R() * w, -h / 2 + R() * h, 0.6 + R() * 1.4, `rgba(255,255,255,${0.3 + R() * 0.7})`); glow(x, w / 2 - 46, -h / 2 + 50, 60, "#ffe9a8", 0.6); dot(x, w / 2 - 46, -h / 2 + 50, 17, "#fff3cc"); x.strokeStyle = "rgba(255,236,190,.4)"; x.lineWidth = 2; x.strokeRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24); }
  if (n.paper === "scroll") for (let i = 0; i < 16; i += 1) glow(x, -w / 2 + R() * w, -h / 2 + R() * h, 30 + R() * 70, "#b98a3e", 0.2);
  if (n.paper === "sticky") { x.fillStyle = "rgba(0,0,0,.05)"; x.fillRect(-w / 2, -h / 2, w, 40); x.fillStyle = grad(x, [0, h / 2 - 60, 0, h / 2], "rgba(255,255,255,0)", "rgba(255,255,255,.3)"); x.fillRect(-w / 2, h / 2 - 60, w, 60); }
  x.restore();
  if (n.paper === "scroll") for (const s of [-1, 1]) { x.save(); drop(x, 9, 7, 0.45); x.fillStyle = grad(x, [0, s * (h / 2 - 34), 0, s * (h / 2) + 2], "#8a6428", "#fff0c8", "#c79c56", "#7c5820"); x.beginPath(); x.roundRect(-w / 2, s > 0 ? h / 2 - 34 : -h / 2, w, 34, 17); x.fill(); x.restore(); }
  x.restore();
}
function note(x: X, n: Note, say: (s: string) => string) {
  const [w, h] = sizeOf(n);
  const text = say(n.text);
  x.textBaseline = "middle";
  if (n.paper === "none") { const { px, lines } = lay(text || "…", n.font, 760, 1100, 92, 60); x.font = css(n.font, px); x.textAlign = "center"; lines.forEach((l, i) => { x.save(); x.translate(0, (i - (lines.length - 1) / 2) * px * NONE_H); letter(x, l, n.ink, n.ic, px); x.restore(); }); return; }
  paper(x, n, w, h);
  const [t, r, b, l] = PAPER[n.paper].pad;
  const { px, lines } = lay(text, n.font, w - l - r, h - t - b, n.font === "Caveat" ? 76 : 56);
  x.font = css(n.font, px); x.textAlign = n.paper === "lined" ? "left" : "center";
  const mid = -h / 2 + t + (h - t - b) / 2;
  lines.forEach((s, i) => { x.save(); x.translate(n.paper === "lined" ? -w / 2 + l : (l - r) / 2, n.paper === "lined" ? -h / 2 + t + px * (0.5 + i * 1.12) : mid + (i - (lines.length - 1) / 2) * px * 1.12); letter(x, s, n.ink, n.ic, px); x.restore(); });
}

// ---- pictures ----
const PIC = 380;
const picBox = (p: Photo): [number, number] => { const k = PIC / Math.max(p.w, p.h); return [p.w * k, p.h * k]; };
const cover = (x: X, img: CanvasImageSource, u: number, v: number, w: number, h: number) => { const [iw, ih] = [(img as HTMLImageElement).width, (img as HTMLImageElement).height]; const k = Math.max(w / iw, h / ih); x.drawImage(img, (iw - w / k) / 2, (ih - h / k) / 2, w / k, h / k, u, v, w, h); };
const blank = (x: X, u: number, v: number, w: number, h: number) => { x.fillStyle = "rgba(120,128,160,.5)"; x.fillRect(u, v, w, h); };
/** Cut out with a white edge left round it, like a sticker. */
const diecut = (x: X, img: CanvasImageSource, w: number, h: number, key: string) => {
  const k = `die${key}${Math.round(w)}`;
  let c = tiles.get(k);
  if (!c) {
    const m = 14; const y = sheet((w + m * 2) * 1.6, (h + m * 2) * 1.6); y.scale(1.6, 1.6);
    for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU; y.drawImage(img, m + Math.cos(a) * 8, m + Math.sin(a) * 8, w, h); }
    y.globalCompositeOperation = "source-in"; y.fillStyle = "#fffdf6"; y.fillRect(0, 0, w + m * 2, h + m * 2);
    y.globalCompositeOperation = "source-over"; y.drawImage(img, m, m, w, h);
    c = y.canvas; tiles.set(k, c);
  }
  x.save(); drop(x, 12, 8, 0.4); x.drawImage(c, -w / 2 - 14, -h / 2 - 14, w + 28, h + 28); x.restore();
};
function photo(x: X, p: Photo, pics: Pics, say: (s: string) => string) {
  const [w, h] = sizeOf(p);
  const [iw, ih] = picBox(p);
  const img = pics.get(`pic:${p.m}`);
  x.save(); drop(x, 18, 10, 0.4, 3);
  if (p.look === "stamp") { x.fillStyle = "#fffdf6"; x.beginPath(); const r = 9; const nx = Math.round(w / (r * 2.6)); const ny = Math.round(h / (r * 2.6)); x.rect(-w / 2 + r, -h / 2 + r, w - r * 2, h - r * 2); for (let i = 0; i <= nx; i += 1) for (const s of [-1, 1]) { const u = -w / 2 + r + ((w - r * 2) * i) / nx; x.moveTo(u + r, s * (h / 2 - r)); x.arc(u, s * (h / 2 - r), r * 0.72, 0, TAU); } for (let i = 0; i <= ny; i += 1) for (const s of [-1, 1]) { const v = -h / 2 + r + ((h - r * 2) * i) / ny; x.moveTo(s * (w / 2 - r) + r, v); x.arc(s * (w / 2 - r), v, r * 0.72, 0, TAU); } x.fill(); }
  else if (p.look === "print") { x.fillStyle = grad(x, [0, -h / 2, 0, h / 2], "#fffefa", "#f3efe4"); x.fillRect(-w / 2, -h / 2, w, h); }
  else if (p.look === "round") { x.fillStyle = "#fffdf6"; x.beginPath(); x.arc(0, 0, w / 2, 0, TAU); x.fill(); }
  else { x.fillStyle = "#22203a"; x.fillRect(-w / 2, -h / 2, w, h); }
  x.restore();
  const v = p.look === "print" ? -h / 2 + 20 : -ih / 2;
  if (p.look === "round") { x.save(); x.beginPath(); x.arc(0, 0, w / 2 - 10, 0, TAU); x.clip(); if (img) cover(x, img, -w / 2, -w / 2, w, w); else blank(x, -w / 2, -w / 2, w, w); x.restore(); return; }
  if (img) x.drawImage(img, -iw / 2, v, iw, ih); else blank(x, -iw / 2, v, iw, ih);
  x.fillStyle = grad(x, [-iw / 2, v, iw / 2, v + ih], "rgba(255,255,255,.2)", "rgba(255,255,255,0)", "rgba(255,255,255,0)", "rgba(0,0,0,.08)"); x.fillRect(-iw / 2, v, iw, ih);
  if (p.look === "print" && p.cap) { const { px, lines } = lay(say(p.cap), "Caveat", w - 40, 62, 44, 18); x.font = css("Caveat", px); x.textAlign = "center"; x.textBaseline = "middle"; lines.forEach((l, i) => { x.save(); x.translate(0, h / 2 - 44 + (i - (lines.length - 1) / 2) * px); letter(x, l, "pencil", "#2b2230", px); x.restore(); }); }
}

// ---- things Georgie made ----
type Art = { x: X; R: () => number; c: Look3; e: string; pics: Pics; say: (s: string) => string; w: number; h: number };
const wax = (x: X, c: string, w: number, p: number[]) => stroke(x, { ink: "crayon", c, w, p });
const RANSOM = ["YOU ARE MY FAVOURITE", "SEND MORE SNACKS", "I LIVE HERE NOW", "BEST HUMAN SO FAR", "PLEASE BOOP HERE", "MISSED YOU TODAY"];
const MAKE: Record<string, { size: [number, number]; art(a: Art): void }> = {
  crayon: { size: [380, 300], art({ x, R, c, w, h }) {
    const j = (n: number) => (R() - 0.5) * n; const page = (k: string) => { x.save(); drop(x, 15, 9, 0.36, 3); x.fillStyle = k; x.fillRect(-w / 2, -h / 2, w, h); x.restore(); }; page("#fffaf0");
    const sky = ["#5aa8ff", "#ff9a3a", "#b07aff", "#ff7ab0"][Math.floor(R() * 4)]; for (let i = 0; i < 9; i += 1) wax(x, sky, 11, [-180, -138 + i * 9 + j(5), -60, -140 + i * 9 + j(7), 60, -136 + i * 9 + j(7), 180, -139 + i * 9 + j(5)]);
    for (let i = 0; i < 9; i += 1) wax(x, i % 2 ? "#4aa04a" : "#6abf4a", 12, [-182, 92 + i * 6 + j(5), -40, 86 + i * 6 + j(9), 70, 94 + i * 6 + j(9), 182, 88 + i * 6 + j(5)]);
    const moon: number[] = []; for (let i = 0; i <= 26; i += 1) { const a = (i / 26) * TAU * 1.06; moon.push(128 + Math.cos(a) * (25 + j(3)), -92 + Math.sin(a) * (25 + j(3))); } for (let i = 0; i < 5; i += 1) wax(x, "#ffc83a", 9, [108, -108 + i * 8, 148, -106 + i * 8]); wax(x, "#e89a1a", 6, moon);
    // The house, with smoke, because houses have smoke.
    wax(x, "#c0483a", 8, [-164, 92, -164, 16, -92, 16, -92, 92, -164, 92]); wax(x, "#8a4a2a", 9, [-176, 18, -128, -34, -80, 18]); wax(x, "#ffc83a", 9, [-146, 40, -128, 40, -128, 58, -146, 58, -146, 40]); wax(x, "#9a9aa8", 5, [-102, -22, -92, -46, -106, -60, -88, -84]);
    // Him.
    const gx = 6; for (let i = 0; i < 10; i += 1) wax(x, c.paint, 9, [gx - 38, 10 + i * 6 + j(3), gx + 38, 8 + i * 6 + j(3)]); wax(x, mix(c.paint, "#000000", 0.35), 6, [gx - 42, 4, gx + 42, 2, gx + 43, 66, gx - 41, 68, gx - 42, 4]); wax(x, "#2a2436", 6, [gx - 26, 16, gx + 26, 15, gx + 26, 48, gx - 26, 49, gx - 26, 16]); for (let i = 0; i < 4; i += 1) wax(x, "#2a2436", 9, [gx - 22, 22 + i * 8, gx + 22, 22 + i * 8]); wax(x, c.glow, 8, [gx - 11, 30, gx - 11, 33]); wax(x, c.glow, 8, [gx + 11, 30, gx + 11, 33]); wax(x, "#8a8a98", 6, [gx - 14, 2, gx - 18, -24]); wax(x, c.trim, 13, [gx - 18, -30, gx - 17, -29]); wax(x, "#2a2436", 11, [gx - 9, 84, gx + 9, 80, gx + 11, 96, gx - 8, 97, gx - 9, 84]);
    // You. He thinks you're very tall.
    const px = 104; const ink = ["#2456e0", "#c0286a", "#1f8a5a", "#7a3ab0"][Math.floor(R() * 4)]; wax(x, "#e8a878", 6, [px, -58, px + 18, -46, px + 14, -26, px - 6, -22, px - 18, -36, px - 12, -54, px, -58]); wax(x, "#2a2436", 5, [px - 6, -44, px - 6, -42]); wax(x, "#2a2436", 5, [px + 6, -44, px + 6, -42]); wax(x, "#c0283a", 4, [px - 8, -34, px, -29, px + 9, -35]); wax(x, ink, 9, [px, -20, px + 1, 44]); wax(x, ink, 7, [px, -6, px - 40, 22]); wax(x, ink, 7, [px, -6, px + 30, -34]); wax(x, "#2a2436", 7, [px, 44, px - 16, 94]); wax(x, "#2a2436", 7, [px, 44, px + 18, 94]);
    x.save(); x.translate(60, -28); x.scale(0.13, 0.13); x.fillStyle = x.createPattern(tile("crayon", "#ff3a5a"), "repeat")!; x.fill(new Path2D(SHAPES.heart.d)); x.restore();
  } },
  flake: { size: [310, 310], art({ x, R }) {
    const y = sheet(620, 620); y.translate(310, 310); y.scale(2, 2); y.fillStyle = "#fbfdff"; y.beginPath(); for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; const r = i % 2 ? 128 : 148; y.lineTo(Math.cos(a) * r, Math.sin(a) * r); } y.closePath(); y.fill(); y.globalCompositeOperation = "destination-out";
    const cuts = Array.from({ length: 7 }, (_, i) => ({ d: 24 + i * 17 + R() * 8, s: 6 + R() * 12, k: Math.floor(R() * 3), a: R() * 0.24 })); for (let q = 0; q < 6; q += 1) for (const m of [1, -1]) { y.save(); y.rotate((q * TAU) / 6); y.scale(1, m); for (const c of cuts) { y.save(); y.rotate(c.a); y.translate(c.d, 0); y.beginPath(); if (c.k === 0) { y.moveTo(-c.s, 0); y.lineTo(0, c.s * 0.8); y.lineTo(c.s, 0); y.lineTo(0, -c.s * 0.8); } else if (c.k === 1) y.arc(0, 0, c.s * 0.66, 0, TAU); else { y.moveTo(-c.s * 0.7, -c.s * 0.6); y.lineTo(c.s, 0); y.lineTo(-c.s * 0.7, c.s * 0.6); } y.fill(); y.restore(); } y.save(); y.rotate(Math.PI / 6); y.translate(120, 0); y.beginPath(); y.moveTo(28, -15 - R() * 0); y.lineTo(-18, 0); y.lineTo(28, 15); y.fill(); y.restore(); y.restore(); }
    y.globalCompositeOperation = "source-atop"; for (let q = 0; q < 12; q += 1) { y.save(); y.rotate((q * TAU) / 12); y.fillStyle = q % 2 ? "rgba(120,150,200,.17)" : "rgba(255,255,255,.3)"; y.beginPath(); y.moveTo(0, 0); y.lineTo(160, 0); y.lineTo(150, 82); y.fill(); y.restore(); }
    x.save(); drop(x, 12, 8, 0.42, 2); x.drawImage(y.canvas, -155, -155, 310, 310); x.restore();
  } },
  ransom: { size: [390, 280], art({ x, R, say, w, h }) {
    x.save(); drop(x, 15, 9, 0.36, 3); x.fillStyle = "#e9e2d2"; x.fillRect(-w / 2, -h / 2, w, h); x.restore(); const words = say(RANSOM[Math.floor(R() * RANSOM.length)]).toUpperCase().split(" "); const rows: string[] = []; for (const q of words) { const l = rows[rows.length - 1]; if (l && (l + q).length < 9) rows[rows.length - 1] = `${l} ${q}`; else rows.push(q); }
    const s = Math.min(92, (w - 36) / Math.max(...rows.map((r) => r.length)), (h - 40) / rows.length); rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === " ") return; const [bg, fg] = [["#e0283a", "#fff"], ["#1c1826", "#ffd95a"], ["#ffd23f", "#1c1826"], ["#fdfaf2", "#1c1826"], ["#2f8ae0", "#fff"], ["#ff9ac8", "#4a1030"], ["#3aa86a", "#fff"]][Math.floor(R() * 7)]; const f = ["Boldonse", "Playfair Display", "Special Elite", "Bungee", "Righteous", "National Park"][Math.floor(R() * 6)]; x.save(); x.translate((i - (r.length - 1) / 2) * s, (j - (rows.length - 1) / 2) * s * 1.08); x.rotate((R() - 0.5) * 0.36); drop(x, 4, 3, 0.4); x.fillStyle = bg; const q = s * (0.86 + R() * 0.16); x.beginPath(); x.moveTo(-q / 2, -q / 2 + R() * 4); x.lineTo(q / 2 - R() * 5, -q / 2); x.lineTo(q / 2, q / 2 - R() * 4); x.lineTo(-q / 2 + R() * 5, q / 2); x.fill(); flat(x); x.fillStyle = fg; x.font = css(f, s * (f === "Boldonse" ? 0.42 : 0.66)); x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(ch, 0, s * 0.04); x.restore(); }));
  } },
  crane: { size: [320, 380], art({ x, R, c }) {
    x.strokeStyle = "#efe4c8"; x.lineWidth = 3; x.beginPath(); x.moveTo(-6, -190); x.quadraticCurveTo(12, 0, -4, 176); x.stroke(); [c.paint, c.trim, mix(c.glow, "#3a4aff", 0.35)].forEach((k, i) => { x.save(); x.translate(i === 1 ? 14 : -10, -112 + i * 118); x.scale(i % 2 ? -1 : 1, 1); x.rotate((R() - 0.5) * 0.3); const tri = (p: number[], q: string) => { x.fillStyle = q; x.beginPath(); for (let n = 0; n < p.length; n += 2) x.lineTo(p[n], p[n + 1]); x.closePath(); x.fill(); }; x.save(); drop(x, 9, 8, 0.4); tri([-12, 12, -118, 46, -20, 32], mix(k, "#000000", 0.24)); tri([6, 10, 84, -40, 22, 34], mix(k, "#000000", 0.16)); x.restore(); tri([84, -40, 118, -26, 92, -22], mix(k, "#ffffff", 0.24)); tri([-34, 26, 0, 46, 36, 26, 4, 4], mix(k, "#000000", 0.1)); tri([-34, 26, -56, -62, 12, 16], mix(k, "#ffffff", 0.38)); tri([12, 16, -56, -62, 4, -28], mix(k, "#ffffff", 0.12)); tri([36, 26, 22, -72, -6, 14], mix(k, "#ffffff", 0.56)); tri([-6, 14, 22, -72, -14, -20], k); x.save(); x.globalAlpha = 0.5; for (let n = 0; n < 9; n += 1) dot(x, -36 + R() * 56, -30 + R() * 50, 2.6, "#fffaf0"); x.restore(); x.restore(); });
  } },
  rock: { size: [270, 210], art({ x, R, c }) {
    x.save(); drop(x, 16, 12, 0.5, 2); const p = new Path2D(); for (let i = 0; i <= 40; i += 1) { const a = (i / 40) * TAU; p.lineTo(Math.cos(a) * (124 + Math.sin(a * 2 + 1) * 6), Math.sin(a) * (92 + Math.sin(a * 3) * 5)); } const g = x.createRadialGradient(-40, -40, 10, 0, 10, 140); g.addColorStop(0, "#c8ccd6"); g.addColorStop(0.6, "#8f95a6"); g.addColorStop(1, "#555a6c"); x.fillStyle = g; x.fill(p); x.restore(); x.save(); x.clip(p); for (let i = 0; i < 500; i += 1) dot(x, (R() - 0.5) * 260, (R() - 0.5) * 200, 0.6 + R() * 1.6, R() > 0.5 ? "rgba(255,255,255,.22)" : "rgba(20,20,40,.24)"); const what = Math.floor(R() * 4); const main = [c.trim, "#ff6a7a", "#ffd23f", "#8fe0ff"][what]; for (let i = 0; i < 26; i += 1) { const a = (i / 26) * TAU; dot(x, Math.cos(a) * 100, Math.sin(a) * 72, i % 2 ? 5.4 : 3.6, i % 2 ? c.paint : "#fffaf0"); } x.save(); x.scale(0.52, 0.52); x.fillStyle = main; if (what === 3) { for (let i = 0; i < 8; i += 1) { x.rotate(TAU / 8); x.beginPath(); x.ellipse(0, -58, 20, 40, 0, 0, TAU); x.fill(); } dot(x, 0, 0, 27, "#ffc83a"); } else x.fill(new Path2D(SHAPES[["moon", "heart", "star"][what]].d)); x.restore(); if (what < 3) { dot(x, -13, -4, 4.6, "#2a2230"); dot(x, 13, -4, 4.6, "#2a2230"); x.strokeStyle = "#2a2230"; x.lineWidth = 3.4; x.lineCap = "round"; x.beginPath(); x.arc(0, 4, 9, 0.3, 2.84); x.stroke(); } x.fillStyle = "rgba(255,255,255,.3)"; x.beginPath(); x.ellipse(-52, -52, 40, 12, -0.5, 0, TAU); x.fill(); x.restore();
  } },
  pressed: { size: [280, 370], art({ x, R, w, h }) {
    x.save(); drop(x, 15, 9, 0.36, 3); x.fillStyle = "#fbf5e6"; x.fillRect(-w / 2, -h / 2, w, h); x.restore(); x.strokeStyle = "rgba(150,110,60,.5)"; x.lineWidth = 2; x.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28); const C = ["#7a5ad0", "#e0647a", "#f0b03a", "#5a90d8", "#e88ab8", "#d85a3a"]; for (let i = 0; i < 6; i += 1) { const tx = -92 + i * 37 + (R() - 0.5) * 18; const ty = -118 + R() * 96; const bx = -14 + i * 6; const k = C[Math.floor(R() * 6)]; x.strokeStyle = "#6f8a4a"; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, 132); x.quadraticCurveTo(tx * 0.35, 40, tx, ty); x.stroke(); for (let q = 0; q < 3; q += 1) { const u = 0.3 + q * 0.2; const lx = bx + (tx - bx) * u; const ly = 132 + (ty - 132) * u; x.save(); x.translate(lx, ly); x.rotate(q % 2 ? 0.7 : 2.5); x.fillStyle = "rgba(110,140,70,.8)"; x.beginPath(); x.ellipse(15, 0, 15, 5, 0, 0, TAU); x.fill(); x.restore(); } x.save(); x.translate(tx, ty); x.scale(1, 0.86); const n = 5 + Math.floor(R() * 4); const r = 19 + R() * 13; for (let q = 0; q < n; q += 1) { x.rotate(TAU / n); x.fillStyle = fade(k, 0.72); x.beginPath(); x.ellipse(0, -r * 0.7, r * 0.42, r * 0.72, 0, 0, TAU); x.fill(); x.strokeStyle = fade(mix(k, "#3a1030", 0.4), 0.4); x.lineWidth = 1; x.beginPath(); x.moveTo(0, -4); x.lineTo(0, -r * 1.2); x.stroke(); } dot(x, 0, 0, r * 0.28, "#a8782a"); x.restore(); } x.strokeStyle = "#c8a060"; x.lineWidth = 8; x.beginPath(); x.moveTo(-26, 118); x.lineTo(30, 122); x.stroke();
  } },
  medal: { size: [230, 330], art({ x, R, c, say }) {
    x.save(); drop(x, 10, 8, 0.4); for (const s of [-1, 1]) { x.fillStyle = s < 0 ? c.paint : mix(c.paint, "#000000", 0.2); x.beginPath(); x.moveTo(s * 10, -160); x.lineTo(s * 66, -160); x.lineTo(s * 8 + 14, 0); x.lineTo(s * 8 - 40, 0); x.fill(); x.fillStyle = "#fffaf0"; x.beginPath(); x.moveTo(s * 28, -160); x.lineTo(s * 46, -160); x.lineTo(s * 8 - 6, 0); x.lineTo(s * 8 - 22, 0); x.fill(); } x.restore(); x.save(); x.translate(0, 62); drop(x, 13, 9, 0.5); x.fillStyle = "#c79426"; x.beginPath(); for (let i = 0; i <= 84; i += 1) { const a = (i / 84) * TAU; const r = i % 4 < 2 ? 101 : 91; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); flat(x); dot(x, 0, 0, 86, grad(x, [-60, -60, 60, 60], "#fffbe0", "#f0b83a", "#b0741a")); x.save(); x.beginPath(); x.arc(0, 0, 82, 0, TAU); x.clip(); for (let i = 0; i < 40; i += 1) { x.fillStyle = R() > 0.5 ? "rgba(255,255,240,.34)" : "rgba(130,76,10,.18)"; x.beginPath(); const u = (R() - 0.5) * 170; const v = (R() - 0.5) * 170; x.moveTo(u, v); x.lineTo(u + R() * 40 - 20, v + R() * 40 - 20); x.lineTo(u + R() * 40 - 20, v + R() * 40 - 20); x.fill(); } x.restore(); x.fillStyle = "#6a3c08"; x.textAlign = "center"; x.textBaseline = "middle"; const [a, b] = [["No. 1", "Person"], ["Best", "Seat"], ["Kind of", "a big deal"], ["Good", "job"]][Math.floor(R() * 4)]; const q = lay(say(a), "Grandstander", 140, 44, 46); x.font = css("Grandstander", q.px); x.fillText(q.lines[0], 0, -18); const s = lay(say(b), "Grandstander", 140, 40, 38); x.font = css("Grandstander", s.px); x.fillText(s.lines[0], 0, 26); x.restore();
  } },
  wanted: { size: [300, 400], art({ x, R, pics, say, w, h }) {
    x.save(); drop(x, 15, 9, 0.4, 3); x.fillStyle = "#e6cd98"; x.beginPath(); x.moveTo(-w / 2, -h / 2 + 6); for (let u = -w / 2; u < w / 2; u += 13) x.lineTo(u, -h / 2 + R() * 8); for (let v = -h / 2; v < h / 2; v += 15) x.lineTo(w / 2 - R() * 7, v); for (let u = w / 2; u > -w / 2; u -= 13) x.lineTo(u, h / 2 - R() * 9); for (let v = h / 2; v > -h / 2; v -= 15) x.lineTo(-w / 2 + R() * 7, v); x.fill(); x.restore(); for (let i = 0; i < 14; i += 1) glow(x, (R() - 0.5) * w, (R() - 0.5) * h, 30 + R() * 50, "#a87832", 0.18); const mid = (t: string, f: string, y: number, wide: number, most: number) => { const { px, lines } = lay(say(t), f, wide, most * 1.2, most); x.font = css(f, px); x.fillStyle = "#4a2a12"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(lines[0], 0, y); }; mid("WANTED", "Playfair Display", -158, 260, 62); x.fillStyle = "#f2e2b8"; x.fillRect(-98, -122, 196, 176); x.strokeStyle = "#4a2a12"; x.lineWidth = 4; x.strokeRect(-98, -122, 196, 176); const me = pics.get("me"); if (me) { x.save(); x.filter = "sepia(.55) contrast(1.05)"; x.beginPath(); x.rect(-96, -120, 192, 172); x.clip(); const [iw, ih] = [(me as HTMLImageElement).width, (me as HTMLImageElement).height]; const k = 178 / Math.max(iw * 0.9, ih * 0.94); x.drawImage(me, (-iw * k) / 2, -114, iw * k, ih * k); x.restore(); } const why = ["for stealing hearts", "for sock-related crimes", "for loud squeaking", "for being this small"][Math.floor(R() * 4)]; mid(why, "Special Elite", 86, 262, 25); mid("REWARD", "Playfair Display", 122, 200, 30); mid(["one boop", "a warm lap", "half a sandwich", "a nice nap"][Math.floor(R() * 4)], "Special Elite", 158, 250, 31);
  } },
  portrait: { size: [300, 350], art({ x, R, e, pics, w, h }) {
    x.save(); drop(x, 17, 11, 0.48, 3); x.fillStyle = grad(x, [-w / 2, -h / 2, w / 2, h / 2], "#fff0b8", "#c98d2a", "#ffe7a0", "#8a5a14"); x.beginPath(); x.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); x.fill(); x.restore(); for (let i = 0; i < 32; i += 1) { const a = (i / 32) * TAU; dot(x, Math.cos(a) * (w / 2 - 14), Math.sin(a) * (h / 2 - 14), 7, i % 2 ? "#fff3c4" : "#a06a1a"); } x.save(); x.beginPath(); x.ellipse(0, 0, w / 2 - 27, h / 2 - 27, 0, 0, TAU); x.clip(); const [a, b] = [["#2c4a52", "#8ab09a"], ["#5a2a3a", "#d08a6a"], ["#2a2a5a", "#8a7ac0"], ["#4a3a1c", "#c8a45a"]][Math.floor(R() * 4)]; x.fillStyle = grad(x, [0, -150, 0, 160], a, b); x.fillRect(-w / 2, -h / 2, w, h); for (let i = 0; i < 130; i += 1) { x.strokeStyle = fade(mix(a, b, R()), 0.5); x.lineWidth = 7 + R() * 9; x.lineCap = "round"; const u = (R() - 0.5) * w; const v = (R() - 0.5) * h; x.beginPath(); x.moveTo(u, v); x.lineTo(u + 16 + R() * 26, v - 8 + R() * 14); x.stroke(); } const img = pics.get(`critter:${e}`); if (img) { x.save(); drop(x, 22, 0, 0.5); const [iw, ih] = [(img as HTMLImageElement).width, (img as HTMLImageElement).height]; const k = 236 / Math.max(iw, ih); x.drawImage(img, (-iw * k) / 2, 18 - (ih * k) / 2, iw * k, ih * k); x.restore(); } x.globalCompositeOperation = "overlay"; for (let i = 0; i < 260; i += 1) { x.strokeStyle = R() > 0.5 ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.18)"; x.lineWidth = 2 + R() * 3; const u = (R() - 0.5) * w; const v = (R() - 0.5) * h; x.beginPath(); x.moveTo(u, v); x.lineTo(u + 10 + R() * 18, v - 6 + R() * 12); x.stroke(); } x.globalCompositeOperation = "source-over"; const g = x.createRadialGradient(0, 0, 60, 0, 0, 180); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(20,6,10,.55)"); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
  } },
  map: { size: [410, 310], art({ x, R, c, e, pics, w, h }) {
    x.save(); drop(x, 15, 9, 0.38, 3); x.fillStyle = "#efdcae"; x.beginPath(); x.moveTo(-w / 2, -h / 2); x.lineTo(w / 2, -h / 2 + 5); x.lineTo(w / 2 - 6, h / 2); x.lineTo(-w / 2 + 5, h / 2 - 4); x.fill(); x.restore(); x.fillStyle = "rgba(140,96,40,.13)"; x.fillRect(-w / 6, -h / 2, 3, h); x.fillRect(w / 6, -h / 2, 3, h); const been = e.split(",").filter(Boolean); const at = been.map((_, i): [number, number] => { const u = (i + 0.5) / been.length; return [-w / 2 + 52 + u * (w - 104), Math.sin(i * 2.1 + R() * 0.6) * 84 + (R() - 0.5) * 24]; }); if (at.length > 1) { const p: number[] = []; at.forEach(([u, v], i) => { if (i) p.push((at[i - 1][0] + u) / 2 + (R() - 0.5) * 30, (at[i - 1][1] + v) / 2 + (R() - 0.5) * 40); p.push(u, v); }); x.strokeStyle = "#c0402a"; x.lineWidth = 5; x.setLineDash([10, 9]); trace(x, p); x.stroke(); x.setLineDash([]); } const r = Math.min(40, 150 / Math.sqrt(been.length + 1)); at.forEach(([u, v], i) => { x.save(); x.beginPath(); x.arc(u, v, r, 0, TAU); x.clip(); const img = pics.get(`patch:${been[i]}`); if (img) cover(x, img, u - r, v - r, r * 2, r * 2); else blank(x, u - r, v - r, r * 2, r * 2); x.restore(); stroke(x, { ink: "crayon", c: i % 2 ? c.paint : "#5a3a1c", w: 7, p: Array.from({ length: 15 }, (_, k) => [u + Math.cos((k / 14) * TAU * 1.04) * (r + 2 + R() * 3), v + Math.sin((k / 14) * TAU * 1.04) * (r + 2 + R() * 3)]).flat() }); });
  } },
  quilt: { size: [300, 300], art({ x, R, c, w }) {
    x.save(); drop(x, 16, 10, 0.42, 3); x.fillStyle = mix(c.paint, "#1a1030", 0.4); x.beginPath(); x.roundRect(-w / 2, -w / 2, w, w, 16); x.fill(); x.restore(); const C = [c.paint, c.trim, "#fbf2dd", mix(c.glow, "#3a5ab0", 0.4), mix(c.paint, "#ffffff", 0.5)]; const q = 62; const m = Array.from({ length: 4 }, () => [Math.floor(R() * 4), Math.floor(R() * 5), Math.floor(R() * 5)]); for (let j = 0; j < 4; j += 1) for (let i = 0; i < 4; i += 1) { const [t, a, b] = m[Math.min(i, 3 - i) + Math.min(j, 3 - j) * 2]; x.save(); x.translate((i - 1.5) * (q + 2), (j - 1.5) * (q + 2)); x.scale(i > 1 ? -1 : 1, j > 1 ? -1 : 1); x.fillStyle = C[a]; x.fillRect(-q / 2, -q / 2, q, q); x.fillStyle = C[b === a ? (b + 2) % 5 : b]; x.beginPath(); if (t === 0) { x.moveTo(-q / 2, -q / 2); x.lineTo(q / 2, -q / 2); x.lineTo(-q / 2, q / 2); } else if (t === 1) { x.moveTo(0, -q / 2); x.lineTo(q / 2, 0); x.lineTo(0, q / 2); x.lineTo(-q / 2, 0); } else if (t === 2) { x.moveTo(q / 2, q / 2); x.arc(q / 2, q / 2, q * 0.8, Math.PI, Math.PI * 1.5); } else { x.rect(-q / 2, -q / 2, q / 2, q / 2); x.rect(0, 0, q / 2, q / 2); } x.fill(); x.fillStyle = "rgba(255,255,255,.07)"; for (let k = 0; k < 20; k += 1) x.fillRect(-q / 2, -q / 2 + k * 3.2, q, 1.2); x.strokeStyle = "rgba(255,252,240,.8)"; x.lineWidth = 1.8; x.setLineDash([6, 5]); x.strokeRect(-q / 2 + 5, -q / 2 + 5, q - 10, q - 10); x.setLineDash([]); x.restore(); } x.strokeStyle = "rgba(255,250,235,.85)"; x.lineWidth = 2.4; x.setLineDash([10, 7]); x.beginPath(); x.roundRect(-w / 2 + 10, -w / 2 + 10, w - 20, w - 20, 9); x.stroke(); x.setLineDash([]);
  } },
  strings: { size: [330, 330], art({ x, R, c, w }) {
    x.save(); drop(x, 17, 11, 0.48, 3); x.beginPath(); x.roundRect(-w / 2, -w / 2, w, w, 10); x.fillStyle = "#3a2218"; x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(-w / 2, -w / 2, w, w, 10); x.clip(); x.translate(-w / 2, -w / 2); grainy(x, w, w, "#43281c", R, 50); x.translate(w / 2, w / 2); const n = 72; const out = (i: number): [number, number] => { const a = (i / n) * TAU; return [Math.cos(a) * 124, Math.sin(a) * 124]; }; const inn = (i: number): [number, number] => { const a = (i / n) * TAU; return [36 + Math.cos(a) * 92, -18 + Math.sin(a) * 92]; }; const step = 5 + Math.floor(R() * 9); for (const [k, q, o] of [[c.trim, step, 0.85], [mix(c.trim, "#ffffff", 0.55), step + 6, 0.5], [c.glow, step + 13, 0.5]] as const) { x.strokeStyle = fade(k, o); x.lineWidth = 1.3; for (let i = 8; i < 64; i += 1) { const [a, b] = [out(i), inn((i + q) % n)]; const j = (i + q) % n; if (j < 8 || j > 64) continue; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } } const [mul, off] = [2, Math.floor(R() * 12)]; x.strokeStyle = fade(mix(c.glow, "#ffffff", 0.3), 0.34); x.lineWidth = 0.9; for (let i = 0; i < n; i += 1) { const a = inn(i); const b = inn((i * mul + off) % n); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } for (let i = 0; i < n; i += 1) for (const [u, v] of i > 7 && i < 65 ? [out(i), inn(i)] : [inn(i)]) { dot(x, u + 1, v + 2, 3, "rgba(0,0,0,.5)"); dot(x, u, v, 2.6, "#f0cf86"); } x.restore();
  } },
};
export const madeSize = (k: string): [number, number] => MAKE[k]?.size ?? [300, 300];
const arts = new Map<string, HTMLCanvasElement>();
/** Lettering's arrived since these were painted, so they're painted again. */
export const forget = () => { laid.clear(); arts.clear(); grounds.clear(); };
const CRAFT_FONTS: Record<string, string[]> = { ransom: ["Boldonse", "Playfair Display", "Special Elite", "Bungee", "Righteous", "National Park"], medal: ["Grandstander"], wanted: ["Playfair Display", "Special Elite"] };
/** Every kind of lettering that's on it. */
export const fontsOn = (b: Board, all: Made[]) => [...new Set(["National Park", ...(b.base === "chalk" ? ["Caveat"] : b.base === "fridge" ? ["Pacifico"] : []), ...b.all.flatMap((u) => (u.k === "note" ? [u.font] : u.k === "pic" ? ["Caveat"] : u.k === "bit" ? (u.g.startsWith("live:") ? ["Righteous"] : u.g.startsWith("card:") ? ["Pacifico"] : u.g.startsWith("made:") ? CRAFT_FONTS[all.find((m) => m.id === Number(u.g.slice(5)))?.k ?? ""] ?? [] : []) : []))])];
const lookKey = (l: Look3) => l.paint + l.trim + l.glow;
/** Something he made, painted once and kept. It's painted again when his colours change, or a picture it needs turns up. */
function made(m: Pick<Made, "k" | "seed" | "e">, look: Look3, pics: Pics, say: (s: string) => string, fresh: string): HTMLCanvasElement {
  const key = `${m.k}${m.seed}${m.e}${lookKey(look)}${fresh}${Math.round(K * 10)}`;
  const had = arts.get(key);
  if (had) return had;
  if (arts.size > 80) arts.delete(arts.keys().next().value!);
  const [w, h] = madeSize(m.k);
  const big = Math.min(2, Math.max(0.8, K * 1.3));
  const x = sheet((w + 60) * big, (h + 60) * big);
  const was = K; K = big;
  x.scale(big, big); x.translate(w / 2 + 30, h / 2 + 30);
  MAKE[m.k]?.art({ x, R: dice(m.seed), c: look, e: m.e, pics, say, w, h });
  K = was;
  arts.set(key, x.canvas);
  return x.canvas;
}
/** One of his by itself, for the drawer. */
export function paintMade(x: X, m: Pick<Made, "k" | "seed" | "e">, look: Look3, pics: Pics, say: (s: string) => string, w: number, h: number) { const [mw, mh] = madeSize(m.k); const k = Math.min(w / (mw + 30), h / (mh + 30)); const c = made(m, look, pics, say, ready(needs({ k: "bit", g: "", id: 0, x: 0, y: 0, s: 1, r: 0 }, [], m), pics)); x.drawImage(c, w / 2 - ((mw + 60) * k) / 2, h / 2 - ((mh + 60) * k) / 2, (mw + 60) * k, (mh + 60) * k); }
const ready = (l: string[], pics: Pics) => l.map((s) => (pics.has(s) ? 1 : 0)).join("");

// ---- everything else of theirs ----
const BIT: Record<string, [number, number]> = { keep: [230, 230], card: [390, 280], patch: [200, 200], critter: [270, 270], live: [230, 250], me: [330, 350] };
const gave = (g: string, wall: Pick<Wall, "made">) => { const id = Number(g.slice(5)); return wall.made.find((m) => m.id === id); };
let madeOf: (g: string) => Made | undefined = () => undefined;
/** Boards know their own things. Call this before measuring or painting one. */
export const using = (wall: Pick<Wall, "made">) => { madeOf = (g) => gave(g, wall); };
export function sizeOf(p: Pin): [number, number] {
  if (p.k === "note") return p.paper === "none" ? freeSize(p) : [PAPER[p.paper].w, PAPER[p.paper].h];
  if (p.k === "pic") { const [w, h] = picBox(p); return p.look === "print" ? [w + 40, h + 106] : p.look === "round" ? [Math.min(w, h) + 20, Math.min(w, h) + 20] : p.look === "stamp" ? [w + 46, h + 46] : [w, h]; }
  const kind = p.g.split(":")[0];
  return kind === "made" ? madeSize(madeOf(p.g)?.k ?? "") : (BIT[kind] ?? [240, 240]);
}
function bit(x: X, p: Bit, wall: Wall, pics: Pics, say: (s: string) => string) {
  const [kind, id] = p.g.split(":");
  const [w, h] = sizeOf(p);
  const img = pics.get(p.g);
  if (kind === "made") { const m = madeOf(p.g); if (m) { const [mw, mh] = madeSize(m.k); x.drawImage(made(m, wall.mini, pics, say, ready(needs(p, wall.made), pics)), -mw / 2 - 30, -mh / 2 - 30, mw + 60, mh + 60); } return; }
  if (kind === "keep") { x.save(); drop(x, 14, 12, 0.5, 3); if (img) x.drawImage(img, -w / 2, -h / 2, w, h); x.restore(); return; }
  if (kind === "critter" || kind === "me") { if (img) { const [iw, ih] = [(img as HTMLImageElement).width, (img as HTMLImageElement).height]; const k = Math.min(w / iw, h / ih); diecut(x, img, iw * k, ih * k, kind === "me" ? `me${lookKey(wall.mini)}${wall.u}` : p.g); } return; }
  if (kind === "patch") { x.save(); drop(x, 9, 6, 0.45, 2); dot(x, 0, 0, w / 2, "#fff3da"); x.restore(); x.save(); x.beginPath(); x.arc(0, 0, w / 2 - 14, 0, TAU); x.clip(); if (img) cover(x, img, -w / 2, -w / 2, w, w); else blank(x, -w / 2, -w / 2, w, w); x.restore(); x.strokeStyle = "#c8903a"; x.lineWidth = 9; x.lineCap = "round"; x.setLineDash([3, 11]); x.beginPath(); x.arc(0, 0, w / 2 - 9, 0, TAU); x.stroke(); x.setLineDash([]); return; }
  if (kind === "card") { const c = CARDS.find((q) => q.id === id); x.save(); drop(x, 16, 9, 0.38, 3); x.fillStyle = "#fffaf0"; x.fillRect(-w / 2, -h / 2, w, h); x.restore(); if (img) cover(x, img, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24); const { px, lines } = lay(say(placeName(c?.place ?? "")), "Pacifico", w - 60, 70, 50); x.font = css("Pacifico", px); x.textAlign = "left"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 9; x.strokeStyle = "rgba(30,10,40,.75)"; x.strokeText(lines[0], -w / 2 + 30, h / 2 - 50); x.fillStyle = "#ffe9a8"; x.fillText(lines[0], -w / 2 + 30, h / 2 - 50); return; }
  // A counter in an enamel frame. It's always right, because it's counted when somebody looks.
  const n = wall.live[id] ?? 0; const of = LIVE_MOST[id]; x.save(); drop(x, 14, 9, 0.45, 2); x.fillStyle = grad(x, [-w / 2, -h / 2, w / 2, h / 2], mix(wall.mini.paint, "#ffffff", 0.3), wall.mini.paint, mix(wall.mini.paint, "#000000", 0.35)); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 26); x.fill(); x.restore(); x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 4; x.beginPath(); x.roundRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, 19); x.stroke(); x.fillStyle = grad(x, [0, -92, 0, 40], "#2a2438", "#15111f", "#2a2438"); x.beginPath(); x.roundRect(-88, -96, 176, 136, 14); x.fill(); const s = n.toLocaleString("en-CA"); x.textAlign = "center"; x.textBaseline = "middle"; const a = lay(s, "Righteous", 160, 100, 98); x.font = css("Righteous", a.px); x.fillStyle = "#fff6dc"; x.fillText(a.lines[0], 0, -26); x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(-88, -29, 176, 4); const t = lay(say(LIVE_BITS[id]) + (of ? ` (${n}/${of})` : ""), "National Park", w - 34, 54, 27, 13); x.font = css("National Park", t.px); x.fillStyle = isDark(wall.mini.paint) ? "#ffffff" : "#1c1024"; t.lines.forEach((l, i) => x.fillText(l, 0, 78 + (i - (t.lines.length - 1) / 2) * t.px * 1.1));
}
/** The pictures one thing on the board needs, by name. */
export function needs(p: Up, all: Made[], one?: Pick<Made, "k" | "e">): string[] {
  if (p.k === "pic") return [`pic:${p.m}`];
  if (p.k !== "bit") return [];
  const m = one ?? (p.g.startsWith("made:") ? all.find((q) => q.id === Number(p.g.slice(5))) : undefined);
  if (m) return m.k === "portrait" ? [`critter:${m.e}`] : m.k === "wanted" ? ["me"] : m.k === "map" ? m.e.split(",").filter(Boolean).map((q) => `patch:${q}`) : [];
  return p.g.startsWith("live:") || p.g.startsWith("made:") ? [] : [p.g];
}
/** Where each of those comes from. `me` is a picture of him, taken when it's needed. */
export const comesFrom = (n: string): string => { const [k, id] = n.split(":"); return k === "keep" ? `/keeps/${id}.webp` : k === "patch" ? `/far/s/${id}.webp` : k === "critter" ? `/critters/${id}.webp` : k === "card" ? `/places/${CARDS.find((c) => c.id === id)?.place}.webp` : ""; };

// ---- visitors' stickers ----
const STAMP: Record<Stamp, (x: X) => void> = {
  heart: (x) => { x.fillStyle = "#ff3d6a"; x.fill(new Path2D(SHAPES.heart.d)); }, star: (x) => { x.fillStyle = "#ffc42e"; x.fill(new Path2D(SHAPES.star.d)); }, moon: (x) => { x.fillStyle = "#ffe08a"; x.fill(new Path2D(SHAPES.moon.d)); },
  paw: (x) => { x.fillStyle = "#5a3a2a"; x.beginPath(); x.ellipse(0, 34, 52, 42, 0, 0, TAU); x.fill(); for (const [a, b, r] of [[-66, -14, 22], [-27, -52, 25], [27, -52, 25], [66, -14, 22]]) dot(x, a, b, r, "#5a3a2a"); },
  wow: (x) => { x.fillStyle = "#ff4fa0"; x.save(); x.scale(1.04, 1.04); x.fill(new Path2D(SHAPES.burst.d)); x.restore(); x.fillStyle = "#fff"; x.font = css("Bungee", 58); x.textAlign = "center"; x.textBaseline = "middle"; x.rotate(-0.12); x.fillText("WOW", 0, 4); },
  fire: (x) => { x.fillStyle = "#ff5a1e"; x.fill(new Path2D("M4-98C18-58 74-34 66 30 60 76 30 96 0 96-34 96-66 72-66 28-66-4-44-18-40-46-22-36-16-22-14-8 6-28 12-62 4-98Z")); x.fillStyle = "#ffd23f"; x.fill(new Path2D("M6-6C16 18 38 30 34 58 30 82 14 92 0 92-20 92-36 78-34 54-32 34-14 24 6-6Z")); },
  maple: (x) => { x.fillStyle = "#e0282e"; x.fill(new Path2D(MAPLE)); },
  boot: (x) => { x.fillStyle = "#a0562a"; x.fill(new Path2D("M-52-94Q-20-78 18-94L22 14Q30 34 66 42 88 48 86 74H-10L-16 58-24 58V84H-50V40Q-40-20-52-94Z")); x.strokeStyle = "#ffd98a"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(-34, -58); x.quadraticCurveTo(-14, -32, 4, -58); x.moveTo(-34, -28); x.quadraticCurveTo(-14, -2, 6, -28); x.stroke(); },
};
export function paintStamp(x: X, k: Stamp, r: number) {
  const y = sheet(240, 240); y.translate(120, 120); STAMP[k](y); const e = sheet(240, 240);
  for (let i = 0; i < 20; i += 1) e.drawImage(y.canvas, Math.cos((i / 20) * TAU) * 11, Math.sin((i / 20) * TAU) * 11);
  e.globalCompositeOperation = "source-in"; e.fillStyle = "#fffdf6"; e.fillRect(0, 0, 240, 240); e.globalCompositeOperation = "source-over"; e.drawImage(y.canvas, 0, 0);
  x.save(); drop(x, 5, 4, 0.45); x.drawImage(e.canvas, -r * 1.2, -r * 1.2, r * 2.4, r * 2.4); x.restore();
}
/** Along the bottom of the frame first, then up the sides. */
const PERCH: [number, number][] = [...[5, 7, 3, 8, 2, 9, 1, 6, 4].map((i): [number, number] => [(i * FW) / 10, FH - 43]), ...[7, 5, 3, 6, 4, 2].flatMap((i): [number, number][] => [[43, (i * FH) / 9], [FW - 43, (i * FH) / 9]])];

// ---- all of it ----
const grounds = new Map<string, HTMLCanvasElement>();
/** What it's made of and what's round it. It never moves, so it's painted once and kept. */
function ground(b: Board, look: Look3): HTMLCanvasElement {
  const key = `${b.base}|${b.edge}|${b.base === "linen" || b.base === "quilt" ? lookKey(look) : ""}|${K.toFixed(3)}`;
  const had = grounds.get(key);
  if (had) return had;
  if (grounds.size > 5) grounds.delete(grounds.keys().next().value!);
  const x = sheet(FW * K, FH * K);
  x.scale(K, K);
  x.save(); x.beginPath(); x.rect(OFF - 8, OFF - 8, BW + 16, BH + 16); x.clip(); x.translate(OFF, OFF); (BASE[b.base] ?? BASE.cork)(x, dice(41), look);
  // The frame stands proud of it, so it throws a shadow in.
  for (const [a, k] of [[[0, 0, 0, 60], 0.42], [[0, 0, 44, 0], 0.32], [[BW, 0, BW - 26, 0], 0.18], [[0, BH, 0, BH - 26], 0.14]] as const) { x.fillStyle = grad(x, [...a], `rgba(12,4,20,${k})`, "rgba(12,4,20,0)"); x.fillRect(-8, -8, BW + 16, BH + 16); }
  x.restore();
  x.save(); drop(x, 14, 8, 0.5); (EDGE[b.edge] ?? EDGE.pine)(x, dice(77)); x.restore();
  grounds.set(key, x.canvas);
  return x.canvas;
}
export type Painted = { wall: Wall; board: Board; pics: Pics; say: (s: string) => string; /** Left off, because it's in somebody's hand. */ skip?: number; /** Left out of the picture people save, if they'd rather. */ stamps?: boolean; shine?: boolean; spare?: X };
/** The whole board, frame and all, `FW` by `FH`, at whatever size the canvas already is. */
export function paintWall(x: X, o: Painted) {
  K = x.canvas.width / FW;
  using(o.wall);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(ground(o.board, o.wall.mini), 0, 0);
  x.setTransform(K, 0, 0, K, OFF * K, OFF * K);
  x.save(); x.beginPath(); x.rect(0, 0, BW, BH); x.clip();
  const { all, hold } = o.board;
  for (let i = 0; i < all.length; i += 1) {
    const u = all[i];
    if (u.k !== "line") { if (u.id !== o.skip) paintPin(x, u, o, hold); continue; }
    // A run of pen strokes, and anything rubbed out of them, goes through a spare sheet so the eraser never takes the photo under it.
    let j = i;
    while (j + 1 < all.length && all[j + 1].k === "line") j += 1;
    const run = all.slice(i, j + 1) as Stroke[];
    const later = all.slice(j + 1).filter((q): q is Stroke => q.k === "line" && Boolean(q.rub));
    if (run.some((q) => q.rub) || later.length) {
      const y = o.spare ?? sheet(x.canvas.width, x.canvas.height);
      y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, y.canvas.width, y.canvas.height); y.setTransform(K, 0, 0, K, OFF * K, OFF * K);
      for (const s of [...run, ...later]) stroke(y, s);
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(y.canvas, 0, 0); x.restore();
    } else for (const s of run) stroke(x, s);
    i = j;
  }
  x.restore();
  x.setTransform(K, 0, 0, K, 0, 0);
  paintLights(x, o.board.lights, o.wall.mini, false);
  if (o.shine !== false) paintLights(x, o.board.lights, o.wall.mini, true);
  if (o.stamps !== false) o.wall.stuck.slice(0, PERCH.length).forEach((s, i) => { x.save(); x.translate(...PERCH[i]); x.rotate((((s.at / 1000) % 7) - 3) * 0.09); paintStamp(x, s.k, 34); x.restore(); });
}
const LOOSE = new Set(["keep", "patch", "critter", "me"]);
export function paintPin(x: X, p: Pin, o: Pick<Painted, "wall" | "pics" | "say">, hold: string) {
  x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(p.s, p.s);
  const was = K; K *= p.s;
  if (p.k === "note") note(x, p, o.say); else if (p.k === "pic") photo(x, p, o.pics, o.say); else bit(x, p, o.wall, o.pics, o.say);
  const [w, h] = sizeOf(p);
  // Pins are the same size whatever they're holding, near enough.
  if (!(p.k === "note" && p.paper === "none") && !(p.k === "bit" && LOOSE.has(p.g.split(":")[0]))) { const k = Math.min(1.5, Math.max(0.75, 1 / p.s)); x.translate(0, -h / 2); x.scale(k, k); K = was * p.s * k; holder(x, hold, p.id, 0, w / k); }
  K = was;
  x.restore();
}
export const table = hands<Pin>((p) => sizeOf(p), BW, BH);
/** The top thing under a finger. */
export function under(all: Up[], p: [number, number], room = 22): Pin | null {
  for (let i = all.length - 1; i >= 0; i -= 1) { const t = all[i]; if (t.k !== "line" && table.on(t, p, room)) return t; }
  return null;
}
/** Somewhere there's room: the middle of the emptiest patch, near enough. */
export function space(all: Up[], size: [number, number]): [number, number] {
  let best: [number, number] = [BW / 2, BH / 2];
  let most = -Infinity;
  for (let j = 0; j < 7; j += 1) for (let i = 0; i < 6; i += 1) {
    const x = 170 + (i * (BW - 340)) / 5; const y = 200 + (j * (BH - 400)) / 6;
    let room = 0;
    for (const p of all) if (p.k !== "line") { const [w, h] = sizeOf(p); const o = Math.max(0, (w * p.s + size[0]) / 2 - Math.abs(p.x - x)) * Math.max(0, (h * p.s + size[1]) / 2 - Math.abs(p.y - y)); room -= o; }
    room -= Math.hypot(x - BW / 2, y - BH / 2) * 5;
    if (room > most) { most = room; best = [x, y]; }
  }
  return best;
}
