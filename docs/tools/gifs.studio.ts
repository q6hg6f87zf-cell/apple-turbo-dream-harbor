// @ts-nocheck
import { makeMini, light, T, U } from "../../src/scene/mini.js";
import { critter3d, CRITTER_TIME } from "../../src/scene/critters3d.js";
import { EMPTY_MINI } from "../../src/lib/home/shape";
const S = 240, PI = Math.PI, TAU = PI * 2;
const gl = new T.WebGLRenderer({ canvas: document.createElement("canvas"), alpha: true, antialias: true, preserveDrawingBuffer: true });
gl.setClearColor(0, 0); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.setPixelRatio(2); gl.setSize(S, S, false);
const scene = new T.Scene(); light(gl, scene, 1.05);
const cam = new T.PerspectiveCamera(24, 1, .1, 30);
const out = document.createElement("canvas"); out.width = out.height = S; const c = out.getContext("2d");
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// ---- what's behind ----
const BACK = {
  rays(a, b, k) { c.fillStyle = a; c.fillRect(0, 0, S, S); c.save(); c.translate(S / 2, S * .56); c.rotate(k * TAU / 12); c.fillStyle = b; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(S, -S * .14); c.lineTo(S, S * .14); c.fill(); } c.restore(); },
  dots(a, b, k) { c.fillStyle = a; c.fillRect(0, 0, S, S); c.fillStyle = b; const n = 40; for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { c.beginPath(); c.arc((x + (y % 2 ? .5 : 0)) * n + k * n, y * n * .87 + k * n * .87 * 2 - n, 7, 0, TAU); c.fill(); } },
  sky(a, b, k) { const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(255,250,230,${.35 + .6 * Math.abs(Math.sin(k * PI + i))})`; const r = .8 + rnd(i) * 1.7; c.beginPath(); c.arc(rnd(i + 9) * S, rnd(i + 40) * S * .8, r, 0, TAU); c.fill(); } },
  bars(a, b, k) { c.fillStyle = a; c.fillRect(0, 0, S, S); c.fillStyle = b; for (let i = -3; i < 9; i++) { c.beginPath(); const x = (i + k * 2) * 40; c.moveTo(x, 0); c.lineTo(x + 20, 0); c.lineTo(x - 60, S); c.lineTo(x - 80, S); c.fill(); } },
  glow(a, b) { const g = c.createRadialGradient(S / 2, S * .5, 10, S / 2, S * .5, S * .75); g.addColorStop(0, b); g.addColorStop(1, a); c.fillStyle = g; c.fillRect(0, 0, S, S); },
};
// ---- what's in front ----
const heart = (x, y, r, col) => { c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.fillStyle = col; c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-16, -4, -7, -14, 0, -6); c.bezierCurveTo(7, -14, 16, -4, 0, 8); c.fill(); c.restore(); };
const say = (t, x, y, px, col = "#fff", rot = 0) => { c.save(); c.translate(x, y); c.rotate(rot); c.font = `900 ${px}px Knewave, Arial Black, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = px * .22; c.strokeStyle = "#140c28"; c.strokeText(t, 0, 0); c.fillStyle = col; c.fillText(t, 0, 0); c.restore(); };
const fall = (n, k, draw, turns = 1) => { for (let i = 0; i < n; i++) { const q = (rnd(i) + k * turns) % 1; draw(rnd(i + 60) * S, q * (S + 40) - 20, i, q); } };
const FX = {
  confetti: (k) => fall(34, k, (x, y, i) => { c.save(); c.translate(x + Math.sin(k * TAU + i) * 8, y); c.rotate(k * TAU * (i % 2 ? 1 : -1) + i); c.fillStyle = ["#ffc13a", "#ff5a78", "#5ce0ff", "#7dffb0", "#c79aff"][i % 5]; c.fillRect(-5, -3, 10, 6); c.restore(); }),
  hearts: (k) => { for (let i = 0; i < 9; i++) { const q = (rnd(i) + k) % 1; c.globalAlpha = Math.min(1, (1 - q) * 3); heart(24 + rnd(i + 5) * 192 + Math.sin(q * 6 + i) * 8, S - q * 230, 7 + rnd(i + 8) * 9, i % 3 ? "#ff4a78" : "#ffb0c8"); } c.globalAlpha = 1; },
  tears: (k) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (k * 2 + i / 3) % 1; c.fillStyle = "#7ad8ff"; c.beginPath(); c.ellipse(S / 2 + s * (24 + q * 34), S * .5 + q * q * 90, 4, 7, s * -.4, 0, TAU); c.fill(); } },
  coins: (k) => fall(18, k, (x, y, i) => { const w = Math.abs(Math.cos(k * TAU + i)); c.fillStyle = "#c98414"; c.beginPath(); c.ellipse(x, y + 1.5, 9 * w + 2, 10, 0, 0, TAU); c.fill(); c.fillStyle = "#ffd34a"; c.beginPath(); c.ellipse(x, y, 8 * w + 1, 9, 0, 0, TAU); c.fill(); }),
  snow: (k) => fall(40, k, (x, y, i) => { c.fillStyle = "#fff"; c.beginPath(); c.arc(x + Math.sin(k * TAU + i) * 6, y, 1.5 + rnd(i + 3) * 3, 0, TAU); c.fill(); }),
  zs: (k) => { for (let i = 0; i < 3; i++) { const q = (k + i / 3) % 1; c.globalAlpha = Math.min(1, q * 5, (1 - q) * 4); say("Z", 158 + q * 48 + Math.sin(q * 7) * 6, 92 - q * 74, 18 + q * 20, "#cfe0ff", .2); } c.globalAlpha = 1; },
  what: (k) => { for (let i = 0; i < 3; i++) { const q = Math.abs(Math.sin(k * PI + i * 1.1)); say("?", [46, 120, 196][i], [70, 34, 66][i] - q * 8, 34 + q * 14, "#ffd66e", (i - 1) * .3); } },
  wow: (k) => { const q = Math.min(1, k * 5); for (let i = 0; i < 2; i++) say("!", 40 + i * 160, 74, 20 + q * 44 + Math.sin(k * TAU * 3) * 3, "#ffd66e", i ? .2 : -.2); },
  dizzy: (k) => { for (let i = 0; i < 5; i++) { const a = k * TAU + i * TAU / 5, z = Math.sin(a); c.save(); c.translate(120 + Math.cos(a) * 62, 62 + z * 15); c.rotate(a); c.fillStyle = z > 0 ? "#ffd66e" : "#b98a3a"; c.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 4 : 10; c.lineTo(Math.cos(j * PI / 5) * r, Math.sin(j * PI / 5) * r); } c.fill(); c.restore(); } },
  ha: (k) => { for (let i = 0; i < 4; i++) { const q = (k * 2 + i / 4) % 1; c.globalAlpha = Math.min(1, (1 - q) * 3); say("HA", [40, 196, 60, 180][i], 110 - q * 90, 18 + q * 16, i % 2 ? "#fff" : "#ffd66e", (i % 2 ? .2 : -.2)); } c.globalAlpha = 1; },
  speed: (k) => { c.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 16; i++) { const q = (rnd(i) + k * 2) % 1; c.fillRect(S - q * (S + 80), 20 + rnd(i + 7) * 200, 30 + rnd(i) * 34, 2.5); } },
  rain: (k) => fall(40, k, (x, y) => { c.strokeStyle = "rgba(170,210,255,.75)"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 13); c.stroke(); }, 2),
  sun: (k) => { const y = 88 - 40 * Math.min(1, k * 1.6); c.save(); c.translate(178, y); c.rotate(k); c.fillStyle = "#ffd34a"; for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.fillRect(-3, -42, 6, 14); } c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill(); c.restore(); },
  fire: (k) => { for (let i = 0; i < 16; i++) { const q = (rnd(i) + k * 2) % 1; c.fillStyle = q < .35 ? "#fff0a8" : q < .7 ? "#ffa52e" : "#ff4a2a"; c.globalAlpha = 1 - q * .7; c.beginPath(); c.arc(rnd(i + 3) * S, S - q * 90, (1 - q) * 20 + 4, 0, TAU); c.fill(); } c.globalAlpha = 1; },
  notes: (k) => { for (let i = 0; i < 6; i++) { const q = (rnd(i) + k) % 1; c.save(); c.globalAlpha = Math.min(1, (1 - q) * 3); c.translate([26, 210, 44, 192, 16, 224][i] + Math.sin(q * 8) * 6, 190 - q * 180); c.rotate(Math.sin(q * 8) * .3); c.fillStyle = ["#fff", "#ffd66e", "#8fe8ff"][i % 3]; c.beginPath(); c.ellipse(0, 0, 7, 5, -.4, 0, TAU); c.fill(); c.fillRect(4.5, -24, 3, 24); c.fillRect(4.5, -24, 11, 5); c.restore(); } c.globalAlpha = 1; },
  spot: () => { const g = c.createRadialGradient(120, 210, 5, 120, 210, 120); g.addColorStop(0, "rgba(255,240,190,.18)"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(0, 0, S, S); },
};
Object.assign(window, { async film(d, fps) {
  const N = Math.round(d.secs * fps), frames = [], up = d.up ?? .57, tall = d.tall ?? 1.28; let m = null, o = null;
  cam.position.set(0, up + .1, tall / (2 * Math.tan(12 * PI / 180))); cam.lookAt(0, up, 0); cam.updateProjectionMatrix();
  if (d.crit) { o = critter3d(d.crit); const g = new T.Group(); g.add(o.root); const s = (d.big ?? .92) / Math.max(o.h, o.r * 2.4); o.root.scale.setScalar(s); m = { root: g, o }; if (d.air) o.root.position.y = .45; }
  else { m = await makeMini({ ...EMPTY_MINI, ...d.mini }); }
  scene.add(m.root); m.root.rotation.y = d.yaw ?? -.2; const base = 4;
  for (let i = -2; i < N; i++) {
    const k = Math.max(0, i) / N, t = base + (i / fps);
    U.t.value = t; CRITTER_TIME.t.value = t;
    if (i === 0 && d.act) m.act(d.act); if (d.act2 && i === Math.round(N / 2)) m.act(d.act2);
    if (o) o.step(t, 1 / fps, d.go ?? 0); else { const sub = 3; for (let q = 0; q < sub; q++) { d.move?.(m, k, t); m.step(t + (q - sub + 1) / fps / sub); } }
    d.move?.(m, k, t, o);
    BACK[d.back[0]](d.back[1], d.back[2], k); gl.render(scene, cam);
    if (!d.noshade) { c.fillStyle = "rgba(8,4,30,.28)"; c.beginPath(); c.ellipse(120, d.floor ?? 224, 62, 9, 0, 0, TAU); c.fill(); }
    for (const f of d.under ?? []) FX[f](k); c.drawImage(gl.domElement, 0, 0, S, S); for (const f of d.over ?? []) FX[f](k); d.say && d.say(say, k);
    if (i >= 0) frames.push(out.toDataURL("image/png"));
  }
  scene.remove(m.root); return frames;
}, PI, TAU });
