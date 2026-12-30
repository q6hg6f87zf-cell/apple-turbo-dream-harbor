import { ballBeats, wheelBeats, type Deal, type Entry, type Result } from "../lib/home/draws";
import { hushed } from "./chirps";
import type { Noise, Play } from "./foley";

/** The three shows. The winner's already been picked on the server; these only ever act it out. */
export type Show = { stop(): void; /** Straight to the end. */ skip(): void };
/** What a line's about, so it can look like it: a name only going past, somebody out, or somebody who's won. */
export type Kind = "" | "pass" | "out" | "win";
/** `clock` is seconds since the show began, the same for everybody watching, so somebody who opens it late or comes back to the tab lands on the same ball. */
type Tell = { clock(): number; onSay(line: string, name?: string, kind?: Kind): void; onDone(): void; /** Which balls are out so far, and of which go. */ onCall?(go: number, nums: number[]): void; /** How many spins have landed. */ onStep?(done: number): void };
/** Catching up is done in silence. */
let quiet = false;
function drive(clock: () => number, step: (dt: number) => void, paint: () => void, over: () => boolean) {
  let spent = 0;
  let raf = 0;
  const go = () => {
    const behind = clock() - spent;
    quiet = behind > 0.4;
    for (let b = behind; b > 0 && !over(); b -= 0.04) step(Math.min(0.04, b));
    quiet = false;
    if (behind > 0) spent += behind;
    if (over()) return;
    paint();
    raf = requestAnimationFrame(go);
  };
  raf = requestAnimationFrame(go);
  return () => cancelAnimationFrame(raf);
}
export const COLOURS = ["#ff4f7a", "#ffb52e", "#2ad0a0", "#3a86ff", "#a04bff", "#ff7a2a", "#ff6ac0", "#18a8c8", "#8fc93a", "#e0383e"];
const TAU = Math.PI * 2;
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const ease = (k: number) => 1 - (1 - k) ** 4;
function fit(c: HTMLCanvasElement) {
  const k = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [Math.round(c.clientWidth * k), Math.round(c.clientHeight * k)];
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return [w, h, k] as const;
}
let ears: AudioContext | null = null;
let play: Play | null = null;
/** Pegs going past, balls dropping, and what happens at the end. Only after a tap has let sound start, and never when they've switched sounds off. */
export function hear(kind: Noise, n?: number, loud = 1) {
  if (quiet || !play || hushed()) return;
  try { play(kind, n, loud); } catch { /* Silent is fine. */ }
}
export const wake = () => { try { ears ??= new AudioContext(); void ears.resume(); if (!play) void import("./foley").then((m) => { if (ears) play ??= m.player(ears, ears.destination); }, () => undefined); } catch { /* No sound here. */ } };

type Slice = { name: string; tickets: number; c: string; /** How wide it's drawn, when that isn't its tickets: on its way out. */ w?: number };
type Extra = { /** How far the pointer's been knocked. */ flap?: number; /** Which bulb's lit. */ bulbs?: number; /** Whose slice is lit up. */ lit?: string; glow?: number; /** How many are left, on the hub. */ left?: number; /** Slices that have come off. */ off?: { s: Slice; a: number; t: number }[] };
const dark = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 150; };
const wide = (e: Slice) => e.w ?? e.tickets;
const letter = (x: CanvasRenderingContext2D, name: string, size: number, room: number) => { x.font = `700 ${size}px "National Park",sans-serif`; let t = name; while (t.length > 3 && x.measureText(t).width > room) t = `${t.slice(0, -2)}…`; return t; };
/** One slice, pointing along x, `a` wide. */
function wedge(x: CanvasRenderingContext2D, e: Slice, a: number, b: number, r: number, k: number, lines: boolean) {
  x.fillStyle = e.c; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, a, b); x.closePath(); x.fill();
  if (lines && b - a < 6.2) { x.strokeStyle = "rgba(255,243,218,.6)"; x.lineWidth = 1.4 * k; x.stroke(); }
  if (b - a > 6.2) { // Nobody else on it, so the name goes straight across.
    x.save(); x.fillStyle = dark(e.c) ? "#fff" : "#2a0c08"; x.textAlign = "center"; x.textBaseline = "middle"; const size = Math.min(40 * k, (r * 2.6) / Math.max(4, e.name.length)); x.rotate(-a); const t = letter(x, e.name, size, r * 1.5); x.rotate(Math.PI / 2); x.fillText(t, 0, -r * 0.52); x.restore(); return;
  }
  const size = Math.min(21 * k, (b - a) * r * 0.62);
  if (size > 8 * k) { x.save(); x.rotate((a + b) / 2); x.fillStyle = dark(e.c) ? "#fff" : "#2a0c08"; x.textAlign = "right"; x.textBaseline = "middle"; const t = letter(x, e.name, size, r * 0.6); x.fillText(t, r - 20 * k, 0); x.restore(); }
}
/** The face is only painted again when the slices change. Turning it is just turning a picture. */
const faces = new WeakMap<HTMLCanvasElement, { key: string; c: HTMLCanvasElement }>();
export function drawWheel(c: HTMLCanvasElement, list: Slice[], turn: number, more: Extra = {}) {
  const [w, h, k] = fit(c);
  if (!w || !h) return;
  const x = c.getContext("2d")!;
  const r = Math.min(w, h) / 2 - 22 * k;
  const total = list.reduce((n, e) => n + wide(e), 0) || 1;
  const key = `${w} ${list.map((e) => `${e.name}${e.c}${wide(e).toFixed(3)}`).join()}`;
  let had = faces.get(c);
  if (!had || had.key !== key) {
    const q = had?.c ?? document.createElement("canvas");
    q.width = q.height = Math.ceil(r * 2);
    const y = q.getContext("2d")!;
    y.translate(r, r);
    let a = 0;
    list.forEach((e) => { const b = a + (wide(e) / total) * TAU; if (b > a) wedge(y, e, a, b, r, k, list.length < 90); a = b; });
    // Darker to the middle and the edge, so it looks turned.
    const g = y.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, "rgba(20,0,30,.42)"); g.addColorStop(0.32, "rgba(20,0,30,0)"); g.addColorStop(0.86, "rgba(20,0,30,0)"); g.addColorStop(1, "rgba(20,0,30,.32)");
    y.fillStyle = g; y.beginPath(); y.arc(0, 0, r, 0, TAU); y.fill();
    had = { key, c: q };
    faces.set(c, had);
  }
  x.clearRect(0, 0, w, h);
  x.save();
  x.translate(w / 2, h / 2 + 6 * k);
  x.shadowColor = "rgba(5,3,24,.65)"; x.shadowBlur = 24 * k; x.shadowOffsetY = 12 * k;
  const rim = x.createLinearGradient(0, -r, 0, r);
  rim.addColorStop(0, "#fff0c4"); rim.addColorStop(0.3, "#e9a94a"); rim.addColorStop(0.6, "#8a4a1c"); rim.addColorStop(1, "#ffd98a");
  x.fillStyle = rim; x.beginPath(); x.arc(0, 0, r + 17 * k, 0, TAU); x.fill();
  x.shadowColor = "transparent";
  x.strokeStyle = "#4a1c10"; x.lineWidth = 11 * k; x.beginPath(); x.arc(0, 0, r + 8.5 * k, 0, TAU); x.stroke();
  x.save(); x.rotate(turn - Math.PI / 2); x.drawImage(had.c, -r, -r);
  if (more.lit !== undefined && more.glow) {
    let a = 0;
    for (const e of list) { const b = a + (wide(e) / total) * TAU; if (e.name === more.lit) { x.globalCompositeOperation = "lighter"; x.fillStyle = `rgba(255,236,170,${0.34 * more.glow})`; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, a, b); x.closePath(); x.fill(); x.globalCompositeOperation = "source-over"; x.strokeStyle = `rgba(255,250,220,${more.glow})`; x.lineWidth = 4 * k; if (b - a < 6.2) x.stroke(); } a = b; }
  }
  // The pegs go round with it.
  x.fillStyle = "#fff3da"; for (let i = 0; i < 36; i += 1) { const a = (i / 36) * TAU; x.beginPath(); x.arc(Math.cos(a) * (r - 5 * k), Math.sin(a) * (r - 5 * k), 2.2 * k, 0, TAU); x.fill(); }
  x.restore();
  const shine = x.createRadialGradient(-r * 0.3, -r * 0.45, 0, 0, 0, r);
  shine.addColorStop(0, "rgba(255,255,255,.26)"); shine.addColorStop(0.55, "rgba(255,255,255,0)"); shine.addColorStop(1, "rgba(10,0,30,.2)");
  x.fillStyle = shine; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
  // Bulbs in the rim.
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * TAU + 0.11, on = 0.3 + 0.7 * Math.max(0, Math.cos((i / 28) * TAU * 4 - (more.bulbs ?? 0))) ** 2, [bx, by] = [Math.cos(a) * (r + 8.5 * k), Math.sin(a) * (r + 8.5 * k)];
    x.globalAlpha = on * 0.5; x.fillStyle = "#ffb52e"; x.beginPath(); x.arc(bx, by, 6.5 * k, 0, TAU); x.fill(); x.globalAlpha = 1;
    x.fillStyle = on > 0.7 ? "#fffbe6" : "#ffd98a"; x.beginPath(); x.arc(bx, by, 3 * k, 0, TAU); x.fill();
  }
  // Whoever's out goes over the edge and down.
  for (const o of more.off ?? []) {
    const u = o.t, p = Math.min(1, u * 5);
    x.save(); if (u > 1.1) { x.restore(); continue; } x.globalAlpha = Math.max(0, Math.min(1, 3.6 - u * 3.6)); x.translate(u * 46 * k, -r * 0.12 * p * (2 - p) - 40 * k * u + r * 0.9 * u * u); x.rotate(-Math.PI / 2 + u * 2.2); x.scale(1 - u * 0.62, 1 - u * 0.62);
    const half = Math.min(1.1, Math.max(0.05, o.a / 2)); x.shadowColor = "rgba(5,3,24,.6)"; x.shadowBlur = 16 * k; wedge(x, { ...o.s, c: o.s.c }, -half, half, r, k, true);
    x.shadowColor = "transparent"; x.globalAlpha *= 0.42 * Math.min(1, u * 4); x.fillStyle = "#170512"; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, -half, half); x.closePath(); x.fill(); x.restore();
  }
  const R2 = more.left === undefined ? 25 * k : 33 * k;
  const hub = x.createRadialGradient(-5 * k, -7 * k, 0, 0, 0, R2);
  hub.addColorStop(0, "#fffbe6"); hub.addColorStop(0.6, "#ffc13a"); hub.addColorStop(1, "#8a4a1c");
  x.fillStyle = hub; x.shadowColor = "rgba(5,3,24,.5)"; x.shadowBlur = 10 * k; x.shadowOffsetY = 4 * k; x.beginPath(); x.arc(0, 0, R2, 0, TAU); x.fill(); x.shadowColor = "transparent"; x.shadowOffsetY = 0;
  if (more.left !== undefined) { x.fillStyle = "#2a0c08"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `400 ${(more.left > 999 ? 15 : more.left > 99 ? 19 : 25) * k}px Boldonse,"National Park",sans-serif`; x.fillText(String(more.left), 0, 2 * k); }
  // The pointer, at the top, and it gives when a peg goes by.
  x.translate(0, -r - 14 * k); x.rotate(-(more.flap ?? 0) * 0.42);
  x.fillStyle = "#e0182f"; x.strokeStyle = "#fff3da"; x.lineWidth = 3 * k; x.lineJoin = "round"; x.shadowColor = "rgba(5,3,24,.5)"; x.shadowBlur = 6 * k; x.shadowOffsetY = 3 * k;
  x.beginPath(); x.moveTo(-15 * k, -4 * k); x.quadraticCurveTo(0, -13 * k, 15 * k, -4 * k); x.lineTo(0, 32 * k); x.closePath(); x.fill(); x.shadowColor = "transparent"; x.stroke();
  x.restore();
}
export const slices = (r: Entry[]): Slice[] => { const n = r.length; return r.map((e, i) => ({ ...e, c: COLOURS[i === n - 1 && n > 1 && i % COLOURS.length === 0 ? 4 : i % COLOURS.length] })); };

export function wheel(c: HTMLCanvasElement, deal: Deal, res: Result, knockout: boolean, { clock, onSay, onDone, onStep }: Tell): Show {
  let pot: Slice[] = slices(deal.entries.map((e) => ({ ...e })));
  const { steps, winners } = res;
  const { spins, last } = wheelBeats(steps.length, knockout);
  const still = calm();
  /** Which spin, and what it's doing: turning, resting on a name, or finished. */
  let i = 0;
  let mode: "spin" | "rest" | "end" = steps.length ? "spin" : "end";
  let t = 0;
  let turn = 0;
  let from = 0;
  let to = 0;
  /** How far along the slice the pointer comes down. */
  let part = 0.5;
  let was = "";
  let flap = 0;
  let bulbs = 0;
  let glow = 0;
  let going: { e: Slice; from: number; to: number } | null = null;
  let off: { s: Slice; a: number; t: number }[] = [];
  let line: [string, string | undefined, Kind] | null = null;
  let over = false;
  let stop: () => void = () => undefined;
  const sum = () => pot.reduce((n, e) => n + wide(e), 0) || 1;
  const long = () => (mode === "spin" ? spins[i].spin : mode === "rest" ? spins[i].hold : last);
  /** Where the wheel has to be for the pointer to be on somebody. */
  const facing = (name: string) => { const all = sum(); let a = 0; for (const e of pot) { const b = (wide(e) / all) * TAU; if (e.name === name) return -(a + b * part); a += b; } return 0; };
  const aim = () => {
    part = 0.2 + Math.random() * 0.6;
    const { spin } = spins[i];
    const rounds = spin > 5.5 ? 7 : spin > 2 ? Math.round(spin) : spin > 0.8 ? 1 : 0;
    from = turn % TAU;
    const want = facing(steps[i]);
    to = want + TAU * (Math.ceil((from - want) / TAU) + rounds);
  };
  const end = () => { if (over) return; over = true; stop(); onDone(); };
  const under = () => { const all = sum(); let a = ((-turn % TAU) + TAU) % TAU; for (const e of pot) { a -= (wide(e) / all) * TAU; if (a <= 0) return e.name; } return pot[0]?.name ?? ""; };
  /** The pointer's come down on somebody. On a knockout that's never good news. */
  const land = () => {
    const name = steps[i];
    const e = pot.find((p) => p.name === name)!;
    turn = to;
    if (!knockout) { glow = 1; onStep?.(i + 1); line = ["Winner", name, "win"]; hear("win"); return; }
    e.tickets -= 1;
    const gone = e.tickets < 1;
    going = { e, from: e.tickets + 1, to: e.tickets };
    if (gone) off.push({ s: { ...e }, a: ((e.tickets + 1) / sum()) * TAU, t: 0 });
    if (off.length > 6) off.shift();
    onStep?.(i + 1);
    line = gone ? ["Out", name, "out"] : [`Loses an entry, ${e.tickets} left`, name, "out"];
    if (spins[i].spin > 0.5) hear("out"); else hear("knock", 0.7, 0.6);
  };
  /** Nobody left to knock out. This is the first and only time a knockout says who won. */
  const finish = () => {
    mode = "end";
    glow = 1;
    off = off.filter((o) => o.t < 1);
    if (knockout) { line = winners.length > 1 ? ["Still standing", winners.join(", "), "win"] : ["Last one standing", winners[0], "win"]; hear("win"); hear("claps", 2.6); }
  };
  const settle = () => { if (!going) return; const { e } = going; delete e.w; if (e.tickets < 1) pot = pot.filter((p) => p !== e); going = null; };
  const step = (dt: number) => {
    for (let left = dt; left > 1e-9 && !over;) {
      const all = long();
      const d = Math.min(all - t, left);
      t += d; left -= d; bulbs += d * (mode === "spin" ? 9 : 4); flap *= Math.exp(-d * 16); for (const o of off) o.t += d;
      if (mode === "spin") {
        turn = still ? from : from + (to - from) * ease(Math.min(1, t / all));
        const name = under();
        if (!still && name !== was) { was = name; flap = 1; if (all > 0.5) { hear("peg", Math.random(), 0.8); if (all > 1.6) line = [knockout ? `${pot.length} left` : "", name, "pass"]; } }
      } else if (mode === "rest") {
        if (going) { const u = Math.min(1, t / Math.min(all * 0.8, 0.7)); going.e.w = going.from + (going.to - going.from) * ease(u); turn = facing(going.e.name); }
        else glow = 0.6 + 0.4 * Math.cos(t * 9);
      } else glow = 0.6 + 0.4 * Math.cos(t * 7);
      if (t < all - 1e-9) continue;
      t = 0;
      if (mode === "spin") { mode = "rest"; land(); }
      else if (mode === "rest") { settle(); if (!knockout) pot = pot.filter((p) => p.name !== steps[i] || i === steps.length - 1); glow = 0; i += 1; if (i >= steps.length) finish(); else { mode = "spin"; aim(); } }
      else end();
    }
  };
  const paint = () => {
    drawWheel(c, pot, turn, { flap, bulbs, off, glow, ...(mode === "end" ? { lit: winners.length === 1 ? winners[0] : undefined } : mode === "rest" && !knockout ? { lit: steps[i] } : {}), ...(knockout && { left: pot.length - (going && going.e.tickets < 1 ? 1 : 0) }) });
    if (line) onSay(...line);
    line = null;
  };
  if (mode === "spin") aim(); else finish();
  // Something to look at while it counts down.
  const idle = setInterval(() => { if (clock() >= 0) return clearInterval(idle); bulbs += 0.12; paint(); }, 33);
  const halt = drive(clock, step, paint, () => over);
  stop = () => { clearInterval(idle); halt(); };
  return { stop: () => { over = true; stop(); }, skip: end };
}

type Ball = { n: number; x: number; y: number; vx: number; vy: number; r: number; a: number; out: number };
/** The balls without the machine, for a phone that can't draw it or somebody who'd rather things kept still. Same balls, same moments. */
export function balls(c: HTMLCanvasElement, deal: Deal, res: Result, { clock, onSay, onDone, onCall }: Tell): Show {
  const { n, k: take } = deal;
  const { draws } = res.balls!;
  const beats = ballBeats(draws, take);
  const still = calm();
  let set: Ball[] = [];
  let d = 0;
  let at = 0;
  let next = 0;
  let over = false;
  let stop: () => void = () => undefined;
  const fresh = () => { set = Array.from({ length: n }, (_, i) => { const a = Math.random() * TAU; const q = Math.sqrt(Math.random()) * 0.7; return { n: i + 1, x: Math.cos(a) * q, y: Math.sin(a) * q, vx: 0, vy: 0, r: 0.125, a: Math.random() * TAU, out: 0 }; }); };
  const plan: [number, () => void][] = beats.flatMap((b, g) => {
    const { nums, name } = draws[g];
    return [
      [b.start, () => { d = g; if (g) fresh(); onCall?.(g, []); onSay(""); }] as [number, () => void],
      ...nums.flatMap((x, j) => [
        ...(j === take - 1 && j > 0 ? [[b.picks[j] - b.ride, () => { onSay("One ball to go"); hear("heartbeat", 2.4); }] as [number, () => void]] : []),
        [b.picks[j] + (still ? b.ride : 0), () => { set.find((q) => q.n === x)!.out = still ? 1 : 0.001; if (!still) hear("suck"); }] as [number, () => void],
        [b.picks[j] + b.ride, () => { const so = nums.slice(0, j + 1); hear("cup", j); onSay(so.join("  ")); onCall?.(g, so); }] as [number, () => void],
      ]),
      [b.named, () => { onSay(name ? "Winner" : "Nobody left holds those", name ?? undefined, name ? "win" : ""); hear(name ? "win" : "thud"); }] as [number, () => void],
    ];
  }).sort((a, b) => a[0] - b[0]);
  const paint = () => {
    const [w, h, u] = fit(c);
    const x = c.getContext("2d")!;
    const R = Math.min(w * 0.44, h * 0.37);
    const [cx, cy] = [w / 2, R + 16 * u];
    x.clearRect(0, 0, w, h);
    // The stand, the glass, then the balls.
    x.fillStyle = "#5a2412"; x.beginPath(); x.moveTo(cx - R * 0.55, cy + R * 0.82); x.lineTo(cx + R * 0.55, cy + R * 0.82); x.lineTo(cx + R * 0.8, cy + R * 1.2); x.lineTo(cx - R * 0.8, cy + R * 1.2); x.closePath(); x.fill();
    const g = x.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 0, cx, cy, R);
    g.addColorStop(0, "rgba(180,220,255,.22)"); g.addColorStop(0.7, "rgba(60,100,200,.16)"); g.addColorStop(1, "rgba(180,210,255,.42)");
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
    const slot = Math.min(w / (take + 0.6), 62 * u);
    const trayY = Math.min(h - slot * 0.62, cy + R * 1.2 + slot * 0.75);
    x.fillStyle = "rgba(8,6,30,.65)"; x.beginPath(); x.roundRect(w / 2 - (slot * take) / 2 - 8 * u, trayY - slot * 0.55, slot * take + 16 * u, slot * 1.1, slot * 0.55); x.fill();
    const one = (px: number, py: number, r: number, ball: Ball, a: number) => {
      const col = COLOURS[(ball.n - 1) % COLOURS.length];
      x.save(); x.translate(px, py);
      const s = x.createRadialGradient(-r * 0.35, -r * 0.4, 0, 0, 0, r);
      s.addColorStop(0, "#fff"); s.addColorStop(0.35, col); s.addColorStop(1, col);
      x.fillStyle = s; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
      x.rotate(a); x.fillStyle = "#fffdf4"; x.beginPath(); x.arc(0, 0, r * 0.62, 0, TAU); x.fill();
      x.fillStyle = "#1c0f1e"; x.font = `700 ${r * 0.86}px "National Park",sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(ball.n), 0, r * 0.05);
      x.restore();
    };
    for (const b of set) if (!b.out) one(cx + b.x * R, cy + b.y * R, b.r * R, b, b.a);
    x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 3 * u; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();
    x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 7 * u; x.lineCap = "round"; x.beginPath(); x.arc(cx, cy, R * 0.86, Math.PI * 1.12, Math.PI * 1.36); x.stroke();
    const nums = draws[Math.min(d, draws.length - 1)].nums;
    set.filter((b) => b.out).forEach((b) => {
      const i = nums.indexOf(b.n);
      const m = ease(Math.min(1, b.out));
      const [tx, ty] = [w / 2 + (i - (take - 1) / 2) * slot, trayY];
      one(cx + b.x * R + (tx - cx - b.x * R) * m, cy + b.y * R + (ty - cy - b.y * R) * m - Math.sin(m * Math.PI) * R * 0.25, b.r * R + (slot * 0.44 - b.r * R) * m, b, b.a * (1 - m));
    });
  };
  const end = () => { if (over) return; over = true; stop(); onDone(); };
  const move = (dt: number, air: number) => {
    const live = set.filter((b) => !b.out);
    for (const b of live) {
      b.vy += 3.4 * dt;
      if (air) { b.vy -= air * dt * (b.y > 0.1 ? 26 : 3) * (0.5 + Math.random()); b.vx += (Math.random() - 0.5) * air * 26 * dt; }
      b.vx *= 1 - 0.5 * dt; b.vy *= 1 - 0.5 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt * 6;
      const q = Math.hypot(b.x, b.y);
      if (q > 1 - b.r) { const [nx, ny] = [b.x / q, b.y / q]; b.x = nx * (1 - b.r); b.y = ny * (1 - b.r); const v = b.vx * nx + b.vy * ny; if (v > 0) { b.vx -= 1.7 * v * nx; b.vy -= 1.7 * v * ny; } }
    }
    for (let i = 0; i < live.length; i += 1) for (let j = i + 1; j < live.length; j += 1) {
      const [a, b] = [live[i], live[j]];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const q = Math.hypot(dx, dy) || 0.001;
      const o = a.r + b.r - q;
      if (o <= 0) continue;
      const [nx, ny] = [dx / q, dy / q];
      a.x -= nx * o * 0.5; a.y -= ny * o * 0.5; b.x += nx * o * 0.5; b.y += ny * o * 0.5;
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (v < 0) { a.vx += nx * v * 0.9; a.vy += ny * v * 0.9; b.vx -= nx * v * 0.9; b.vy -= ny * v * 0.9; }
    }
  };
  const step = (dt: number) => {
    at += dt;
    while (next < plan.length && plan[next][0] <= at) plan[next++][1]();
    if (!still) { move(dt / 2, 1); move(dt / 2, 1); }
    for (const b of set) if (b.out && b.out < 1) b.out = Math.min(1, b.out + dt / beats[d].ride);
    if (at >= beats[beats.length - 1].end) end();
  };
  fresh();
  if (still) for (let i = 0; i < 240; i += 1) move(1 / 60, 0);
  // Before it starts, the balls are already tumbling.
  const idle = setInterval(() => { if (clock() >= 0) return clearInterval(idle); if (!still) { move(1 / 60, 0.7); move(1 / 60, 0.7); } paint(); }, 33);
  const halt = drive(clock, step, paint, () => over);
  stop = () => { clearInterval(idle); halt(); };
  return { stop: () => { over = true; stop(); }, skip: end };
}
/** Paper stars, for whoever won. */
export function confetti(c: HTMLCanvasElement): () => void {
  if (calm()) return () => undefined;
  const [w, h, k] = fit(c);
  const x = c.getContext("2d")!;
  const bits = Array.from({ length: 130 }, (_, i) => ({ x: w / 2, y: h * 0.62, vx: (Math.random() - 0.5) * w * 2.1, vy: -(0.5 + Math.random()) * h * 1.7, a: Math.random() * TAU, s: (4 + Math.random() * 7) * k, v: (Math.random() - 0.5) * 12, c: COLOURS[i % COLOURS.length] }));
  let last = performance.now();
  let t = 0;
  let raf = 0;
  const go = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    x.clearRect(0, 0, w, h);
    x.globalAlpha = Math.max(0, Math.min(1, 3.4 - t));
    for (const b of bits) {
      b.vy += h * 2.1 * dt; b.vx *= 1 - 1.4 * dt; b.vy *= 1 - 0.7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.v * dt;
      x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.scale(1, Math.cos(b.a * 1.7)); x.fillStyle = b.c; x.beginPath();
      for (let i = 0; i < 10; i += 1) { const r = i % 2 ? b.s * 0.45 : b.s; x.lineTo(Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r); }
      x.fill(); x.restore();
    }
    if (t < 3.4) raf = requestAnimationFrame(go); else x.clearRect(0, 0, w, h);
  };
  raf = requestAnimationFrame(go);
  return () => cancelAnimationFrame(raf);
}
