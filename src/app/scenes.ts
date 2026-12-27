/** Painted backdrops for squad cards, each different for every member. The first one, "moon", is in moonart.ts. */
const W = 480;
const H = 672;
type X = CanvasRenderingContext2D;
function dice(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const sky = (x: X, stops: string[]) => { const g = x.createLinearGradient(0, 0, 0, H); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, W, H); };
const glow = (x: X, cx: number, cy: number, r: number, c: string, a = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, `${c.slice(0, 7)}00`); x.globalAlpha = a; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.globalAlpha = 1; };
const stars = (x: X, r: () => number, n: number, low = 0.6) => { for (let i = 0; i < n; i += 1) { x.globalAlpha = 0.3 + r() * 0.7; x.fillStyle = r() > 0.8 ? "#ffe6b0" : "#fff"; x.beginPath(); x.arc(r() * W, r() * H * low, 0.6 + r() ** 4 * 2.4, 0, 7); x.fill(); } x.globalAlpha = 1; };
/** A ridge line that never repeats: big shapes with smaller ones on top. */
const ridge = (x: X, r: () => number, y: number, tall: number, c: string, snow?: string) => {
  const p = [r() * 9, r() * 9, r() * 9];
  const at = (i: number) => y - tall * (0.55 + 0.45 * Math.sin(i * 0.011 + p[0]) + 0.3 * Math.abs(((i * 0.021 + p[1]) % 2) - 1) + 0.09 * Math.sin(i * 0.11 + p[2]) + 0.05 * Math.sin(i * 0.37));
  x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i <= W; i += 3) x.lineTo(i, at(i));
  x.lineTo(W, H); x.closePath();
  const g = x.createLinearGradient(0, y - tall * 1.5, 0, y + 60);
  if (snow) { g.addColorStop(0, snow); g.addColorStop(0.38, snow); g.addColorStop(0.52, c); }
  g.addColorStop(snow ? 1 : 0, c); g.addColorStop(1, c);
  x.fillStyle = g; x.fill();
};
const pines = (x: X, r: () => number, y: number, c: string, n = 34, size = 60) => { x.fillStyle = c; for (let i = 0; i < n; i += 1) { const a = (i + r()) * (W / n); const h = size * (0.55 + r() * 0.7); const b = y + r() * 14; for (let k = 0; k < 4; k += 1) { x.beginPath(); x.moveTo(a, b - h * (1 - k * 0.17)); x.lineTo(a - h * (0.11 + k * 0.05), b - h * (0.62 - k * 0.2)); x.lineTo(a + h * (0.11 + k * 0.05), b - h * (0.62 - k * 0.2)); x.fill(); } x.fillRect(a - 2, b - h * 0.1, 4, h * 0.2); } };
const curtain = (x: X, r: () => number, y: number, c1: string, c2: string, a: number) => { const p = [r() * 7, r() * 7]; x.globalCompositeOperation = "screen"; for (let i = -10; i < W + 10; i += 3) { const b = y + Math.sin(i * 0.013 + p[0]) * 46 + Math.sin(i * 0.031 + p[1]) * 20; const h = 150 + 90 * Math.abs(Math.sin(i * 0.05 + p[1]) * Math.sin(i * 0.017)); const g = x.createLinearGradient(0, b, 0, b - h); g.addColorStop(0, `${c1}00`); g.addColorStop(0.08, c1); g.addColorStop(0.5, c2); g.addColorStop(1, `${c2}00`); x.globalAlpha = a * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.21 + p[0]))); x.fillStyle = g; x.fillRect(i, b - h, 4, h); } x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; };

const PAINT: Record<string, (x: X, r: () => number) => void> = {
  peaks(x, r) { sky(x, ["#0b1c4a", "#2a5a9c", "#f0a878"]); stars(x, r, 60, 0.3); glow(x, W * (0.25 + r() * 0.5), 300, 260, "#ffd6a0", 0.8); ridge(x, r, 420, 150, "#5b7fb8", "#f4f8ff"); ridge(x, r, 480, 100, "#2f4d84", "#cfe0f6"); pines(x, r, 520, "#122a4c", 30, 74); x.fillStyle = "#0b1a34"; x.fillRect(0, 520, W, H); pines(x, r, 590, "#081428", 20, 110); },
  campfire(x, r) { sky(x, ["#0a0a24", "#1c1440", "#3a1a2a"]); stars(x, r, 130, 0.5); pines(x, r, 420, "#140f28", 26, 150); glow(x, W / 2, 500, 330, "#ff8a2a", 0.85); pines(x, r, 470, "#0c0818", 12, 210); x.fillStyle = "#1a0d14"; x.beginPath(); x.ellipse(W / 2, 660, 420, 170, 0, 0, 7); x.fill(); glow(x, W / 2, 540, 170, "#ffd070", 0.8); for (let i = 0; i < 60; i += 1) { x.globalAlpha = r(); x.fillStyle = r() > 0.4 ? "#ffb347" : "#fff0b0"; x.beginPath(); x.arc(W / 2 + (r() - 0.5) * 260, 540 - r() ** 0.7 * 460, 0.8 + r() * 2.2, 0, 7); x.fill(); } x.globalAlpha = 1; },
  aurora(x, r) { sky(x, ["#03081f", "#06263c", "#0a3f44"]); stars(x, r, 140, 0.6); curtain(x, r, 250, "#2dffa0", "#7a4bff", 0.5); curtain(x, r, 350, "#5cffb0", "#19a0c8", 0.6); ridge(x, r, 500, 70, "#04202c"); pines(x, r, 540, "#03141e", 30, 80); x.fillStyle = "#020d15"; x.fillRect(0, 540, W, H); },
  creek(x, r) { sky(x, ["#0f3a5a", "#1c7a86", "#bfe8c0"]); glow(x, 340, 130, 200, "#fff2c0", 0.7); ridge(x, r, 330, 90, "#2f7a76"); pines(x, r, 350, "#1a5652", 30, 90); const g = x.createLinearGradient(0, 340, 0, H); g.addColorStop(0, "#7fd8d0"); g.addColorStop(0.4, "#1f8a9a"); g.addColorStop(1, "#0a3a54"); x.fillStyle = g; x.beginPath(); x.moveTo(250, 340); x.bezierCurveTo(330, 430, 60, 470, -20, H); x.lineTo(W + 20, H); x.bezierCurveTo(420, 540, 420, 420, 290, 340); x.fill(); x.lineCap = "round"; for (let i = 0; i < 46; i += 1) { const y = 380 + r() ** 0.8 * 280; x.globalAlpha = 0.25 + r() * 0.45; x.strokeStyle = "#e6fffb"; x.lineWidth = 1 + r() * 2.4; const a = 120 + r() * 280; x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + 14, y - 5, a + 18 + r() * 40, y); x.stroke(); } x.globalAlpha = 1; for (let i = 0; i < 9; i += 1) { x.fillStyle = "#23474f"; x.beginPath(); x.ellipse(r() * W, 430 + r() * 220, 14 + r() * 24, 9 + r() * 10, 0, 0, 7); x.fill(); } },
  sunrise(x, r) { sky(x, ["#3a2a7a", "#c04a7a", "#ff9a4a", "#ffe6a0"]); const cx = W * (0.35 + r() * 0.3); x.save(); x.translate(cx, 380); x.globalCompositeOperation = "screen"; for (let i = 0; i < 26; i += 1) { const a = -Math.PI * r(); x.fillStyle = "#ffd98022"; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a - 0.05) * 800, Math.sin(a - 0.05) * 800); x.lineTo(Math.cos(a + 0.05) * 800, Math.sin(a + 0.05) * 800); x.fill(); } x.restore(); glow(x, cx, 380, 230, "#fff6d0"); x.fillStyle = "#fffbe8"; x.beginPath(); x.arc(cx, 380, 62, 0, 7); x.fill(); ridge(x, r, 440, 70, "#a83a6a"); ridge(x, r, 500, 70, "#6a2460"); ridge(x, r, 570, 60, "#2e1040"); },
  storm(x, r) { sky(x, ["#0a0d1e", "#242c4e", "#4a5480"]); for (let i = 0; i < 90; i += 1) { const y = r() * 260; glow(x, r() * W, y, 60 + r() * 90, r() > 0.5 ? "#1a2040" : "#5b668f", 0.35); } x.shadowColor = "#c8d8ff"; x.shadowBlur = 30; x.strokeStyle = "#f2f6ff"; const bolt = (a: number, b: number, w: number, n: number) => { x.lineWidth = w; x.beginPath(); x.moveTo(a, b); for (let i = 0; i < n; i += 1) { a += (r() - 0.48) * 54; b += 22 + r() * 24; x.lineTo(a, b); if (w > 2 && r() > 0.72) { x.stroke(); bolt(a, b, w * 0.45, 5); x.lineWidth = w; x.beginPath(); x.moveTo(a, b); } } x.stroke(); }; bolt(120 + r() * 60, 130, 4.5, 11); bolt(330 + r() * 60, 110, 3, 9); x.shadowBlur = 0; ridge(x, r, 500, 90, "#141a34"); x.strokeStyle = "#c8d8ff"; x.lineWidth = 1.2; for (let i = 0; i < 160; i += 1) { x.globalAlpha = 0.12 + r() * 0.3; const [a, b] = [r() * W, r() * H]; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 7, b + 26); x.stroke(); } x.globalAlpha = 1; },
  nebula(x, r) { sky(x, ["#0a0420", "#1a0a40", "#08061e"]); x.globalCompositeOperation = "screen"; const cs = ["#ff3f9a", "#7a3dff", "#1f9aff", "#ff8a3a"]; for (let i = 0; i < 110; i += 1) { const t = i / 110; const a = t * 5 + 1; const d = 40 + t * 260; glow(x, W / 2 + Math.cos(a) * d * 0.7 + (r() - 0.5) * 90, 270 + Math.sin(a) * d + (r() - 0.5) * 90, 50 + r() * 110, cs[Math.floor(r() * 4)], 0.13 + r() * 0.12); } x.globalCompositeOperation = "source-over"; stars(x, r, 260, 1); for (let i = 0; i < 6; i += 1) { const [a, b, k] = [r() * W, r() * 420, 14 + r() * 22]; glow(x, a, b, k, "#ffffff"); x.strokeStyle = "#ffffffaa"; x.lineWidth = 1.4; x.beginPath(); x.moveTo(a - k * 1.4, b); x.lineTo(a + k * 1.4, b); x.moveTo(a, b - k * 1.4); x.lineTo(a, b + k * 1.4); x.stroke(); } },
};
export function drawScene(c: HTMLCanvasElement, scene: string, seed: string) {
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  if (!x) return;
  (PAINT[scene] ?? PAINT.peaks)(x, dice(`${scene}${seed}`));
  const g = x.createLinearGradient(0, H * 0.66, 0, H);
  g.addColorStop(0, "#07051600");
  g.addColorStop(1, "#070516ee");
  x.fillStyle = g;
  x.fillRect(0, H * 0.66, W, H * 0.34);
}
