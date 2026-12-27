/** The picture on a squad card: a real moon, lit to match the card's phase, over a star pattern that belongs to one person. */
import type { Phase } from "./rank";

const W = 480;
const H = 672;
const SKY: Record<Phase, [string, string, string, string]> = {
  uncharted: ["#39406e", "#1a1d40", "#0c0d22", "#8f9ad8"],
  crescent: ["#0f8f8a", "#0d3f66", "#08132f", "#8ffbe0"],
  half: ["#8a3dff", "#3a1c96", "#100a34", "#e3b8ff"],
  full: ["#ffb03a", "#c0347a", "#2a0f4e", "#fff0c2"],
  eclipse: ["#ff5a1f", "#7a0f3a", "#07040f", "#ffd9a0"],
};
/** Where the sunlight comes from. Zero is straight on, half a turn is from behind. */
const TURN: Record<Phase, number> = { uncharted: Math.PI, crescent: 2.2, half: 1.52, full: 0.3, eclipse: Math.PI };

let texture: Promise<ImageData | null> | null = null;
const moonPixels = () =>
  (texture ??= new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 512;
      const x = c.getContext("2d", { willReadFrequently: true });
      x?.drawImage(img, 0, 0, 1024, 512);
      ok(x?.getImageData(0, 0, 1024, 512) ?? null);
    };
    img.onerror = () => ok(null);
    img.src = "/world/moon-a2.jpg";
  }));

function dice(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export async function drawMoonCard(canvas: HTMLCanvasElement, phase: Phase, seed: string) {
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext("2d");
  if (!x) return;
  const [hot, mid, deep, star] = SKY[phase];
  const rnd = dice(seed);
  const cx = W * 0.5;
  const cy = H * 0.355;
  const R = W * 0.315;

  const sky = x.createRadialGradient(cx, cy, R * 0.6, cx, cy, H * 0.78);
  sky.addColorStop(0, hot);
  sky.addColorStop(0.42, mid);
  sky.addColorStop(1, deep);
  x.fillStyle = sky;
  x.fillRect(0, 0, W, H);
  // Rays, so the light has a direction.
  x.save();
  x.translate(cx, cy);
  x.globalCompositeOperation = "screen";
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2 + rnd() * 0.1;
    const w = 0.012 + rnd() * 0.035;
    const g = x.createRadialGradient(0, 0, R, 0, 0, H * 0.8);
    g.addColorStop(0, `${star}${phase === "eclipse" ? "66" : "2e"}`);
    g.addColorStop(1, `${star}00`);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.cos(a - w) * H, Math.sin(a - w) * H);
    x.lineTo(Math.cos(a + w) * H, Math.sin(a + w) * H);
    x.fill();
  }
  x.restore();
  for (let i = 0; i < 150; i += 1) {
    x.globalAlpha = 0.25 + rnd() * 0.65;
    x.fillStyle = i % 5 ? "#fff" : star;
    x.beginPath();
    x.arc(rnd() * W, rnd() * H, 0.6 + rnd() ** 4 * 2.2, 0, 7);
    x.fill();
  }
  x.globalAlpha = 1;

  // Seven stars joined in order: nobody else gets this shape.
  const pts = Array.from({ length: 7 }, (_, i) => [W * (0.1 + (0.8 * (i + 0.15 + rnd() * 0.7)) / 7), H * (0.655 + rnd() * 0.115)] as const);
  x.strokeStyle = star;
  x.globalAlpha = 0.6;
  x.lineWidth = 1.8;
  x.beginPath();
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.stroke();
  x.globalAlpha = 1;
  for (const [a, b] of pts) {
    const r = 5 + rnd() * 6;
    const g = x.createRadialGradient(a, b, 0, a, b, r * 2.2);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.25, star);
    g.addColorStop(1, `${star}00`);
    x.fillStyle = g;
    x.fillRect(a - 26, b - 26, 52, 52);
  }

  if (phase === "eclipse") {
    x.globalCompositeOperation = "screen";
    for (const [k, c] of [[2.15, "#ff4a1c55"], [1.6, "#ff9a3caa"], [1.22, "#fff2cfee"]] as const) {
      const g = x.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * k);
      g.addColorStop(0, c);
      g.addColorStop(1, `${c.slice(0, 7)}00`);
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
    }
    x.globalCompositeOperation = "source-over";
  }

  const px = await moonPixels();
  const D = Math.ceil(R * 2);
  const ball = document.createElement("canvas");
  ball.width = ball.height = D;
  const b = ball.getContext("2d");
  if (!b) return;
  const out = b.createImageData(D, D);
  const turn = TURN[phase];
  const L = [Math.sin(turn) * 0.94, -0.28 * Math.sin(turn), Math.cos(turn)];
  const glow = [1, 3, 5].map((i) => parseInt(star.slice(i, i + 2), 16));
  for (let j = 0; j < D; j += 1)
    for (let i = 0; i < D; i += 1) {
      const nx = (i + 0.5) / R - 1;
      const ny = (j + 0.5) / R - 1;
      const rr = nx * nx + ny * ny;
      if (rr > 1) continue;
      const nz = Math.sqrt(1 - rr);
      const o = (j * D + i) * 4;
      const u = Math.floor(((Math.atan2(nx, nz) / 6.2832 + 0.52 + 1) % 1) * 1024);
      const v = Math.min(511, Math.floor((Math.asin(ny) / Math.PI + 0.5) * 512));
      const t = px ? (px.data[(v * 1024 + u) * 4] / 255) ** 1.25 * 1.7 : 0.9;
      const lit = Math.max(0, Math.min(1, (nx * L[0] + ny * L[1] + nz * L[2]) * 1.6 + 0.06));
      const edge = (1 - nz) ** 3;
      for (let c = 0; c < 3; c += 1) {
        const base = phase === "eclipse" ? 6 + edge * 60 : t * (lit * (c === 2 ? 226 : c ? 240 : 252) + (phase === "uncharted" ? 34 : 13));
        out.data[o + c] = base + glow[c] * edge * (phase === "eclipse" ? 0.25 : 0.28);
      }
      out.data[o + 3] = Math.min(255, (1 - Math.sqrt(rr)) * R * 255);
    }
  b.putImageData(out, 0, 0);
  x.save();
  x.shadowColor = phase === "eclipse" ? "#0000" : `${star}aa`;
  x.shadowBlur = phase === "uncharted" ? 8 : 46;
  x.drawImage(ball, cx - R, cy - R);
  x.restore();
  if (phase === "uncharted") {
    x.strokeStyle = star;
    x.lineWidth = 2;
    x.setLineDash([3, 9]);
    for (const k of [1.09, 1.24]) {
      x.beginPath();
      x.arc(cx, cy, R * k, 0, 7);
      x.stroke();
    }
  }
  if (phase === "eclipse") {
    // The last bead of sunlight.
    const a = -0.78;
    const bx = cx + Math.cos(a) * R;
    const by = cy + Math.sin(a) * R;
    x.globalCompositeOperation = "screen";
    const g = x.createRadialGradient(bx, by, 0, bx, by, R * 0.8);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.08, "#fff4d6");
    g.addColorStop(0.3, "#ff9a3c55");
    g.addColorStop(1, "#ff9a3c00");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = "source-over";
  }
  const foot = x.createLinearGradient(0, H * 0.7, 0, H);
  foot.addColorStop(0, `${deep}00`);
  foot.addColorStop(0.5, `${deep}e6`);
  foot.addColorStop(1, deep);
  x.fillStyle = foot;
  x.fillRect(0, H * 0.7, W, H * 0.3);
}
