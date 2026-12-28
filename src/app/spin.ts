import { BEAT, wheelBeat, type Deal, type Entry, type Result } from "../lib/home/draws";

/** The three shows. The winner's already been picked on the server; these only ever act it out. */
export type Show = { stop(): void; /** Straight to the end. */ skip(): void };
/** `clock` is seconds since the show began, the same for everybody watching, so somebody who opens it late or comes back to the tab lands on the same ball. */
type Tell = { clock(): number; onSay(line: string, name?: string): void; onDone(): void; /** Which balls are out so far, and of which go. */ onCall?(go: number, nums: number[]): void };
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
/** A wooden tick, or a pop. Quiet, and only after a tap has let sound start. */
export function tick(f = 1200, loud = 0.05, long = 0.03) {
  if (quiet) return;
  try {
    ears ??= new AudioContext();
    const o = ears.createOscillator();
    const g = ears.createGain();
    const t = ears.currentTime;
    o.type = "triangle";
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.5, t + long);
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(ears.destination);
    o.start(t);
    o.stop(t + long + 0.01);
  } catch { /* Silent is fine. */ }
}
export const wake = () => { try { ears ??= new AudioContext(); void ears.resume(); } catch { /* No sound here. */ } };

type Slice = { name: string; tickets: number; c: string };
const dark = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 150; };
export function drawWheel(c: HTMLCanvasElement, list: Slice[], turn: number) {
  const [w, h, k] = fit(c);
  const x = c.getContext("2d")!;
  const r = Math.min(w, h) / 2 - 16 * k;
  const total = list.reduce((n, e) => n + e.tickets, 0) || 1;
  x.clearRect(0, 0, w, h);
  x.save();
  x.translate(w / 2, h / 2 + 5 * k);
  x.shadowColor = "rgba(5,3,24,.6)"; x.shadowBlur = 22 * k; x.shadowOffsetY = 10 * k;
  const rim = x.createLinearGradient(0, -r, 0, r);
  rim.addColorStop(0, "#fff0c4"); rim.addColorStop(0.3, "#e9a94a"); rim.addColorStop(0.6, "#8a4a1c"); rim.addColorStop(1, "#ffd98a");
  x.fillStyle = rim; x.beginPath(); x.arc(0, 0, r + 11 * k, 0, TAU); x.fill();
  x.shadowColor = "transparent";
  x.save();
  x.rotate(turn - Math.PI / 2);
  let a = 0;
  list.forEach((e) => {
    const b = a + (e.tickets / total) * TAU;
    x.fillStyle = e.c; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, a, b); x.closePath(); x.fill();
    if (list.length < 90) { x.strokeStyle = "rgba(255,243,218,.55)"; x.lineWidth = k; x.stroke(); }
    const size = Math.min(19 * k, (b - a) * r * 0.62);
    if (size > 8 * k) {
      x.save();
      x.rotate((a + b) / 2);
      x.fillStyle = dark(e.c) ? "#fff" : "#2a0c08";
      x.font = `700 ${size}px "National Park",sans-serif`;
      x.textAlign = "right"; x.textBaseline = "middle";
      let t = e.name;
      while (t.length > 3 && x.measureText(t).width > r * 0.66) t = `${t.slice(0, -2)}…`;
      x.fillText(t, r - 12 * k, 0);
      x.restore();
    }
    a = b;
  });
  x.restore();
  const shine = x.createRadialGradient(-r * 0.3, -r * 0.45, 0, 0, 0, r);
  shine.addColorStop(0, "rgba(255,255,255,.26)"); shine.addColorStop(0.55, "rgba(255,255,255,0)"); shine.addColorStop(1, "rgba(10,0,30,.28)");
  x.fillStyle = shine; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
  const hub = x.createRadialGradient(-5 * k, -7 * k, 0, 0, 0, 25 * k);
  hub.addColorStop(0, "#fffbe6"); hub.addColorStop(0.6, "#ffc13a"); hub.addColorStop(1, "#8a4a1c");
  x.fillStyle = hub; x.beginPath(); x.arc(0, 0, 24 * k, 0, TAU); x.fill();
  // The pointer, at the top.
  x.fillStyle = "#e0182f"; x.strokeStyle = "#fff3da"; x.lineWidth = 3 * k; x.lineJoin = "round";
  x.beginPath(); x.moveTo(-15 * k, -r - 16 * k); x.lineTo(15 * k, -r - 16 * k); x.lineTo(0, -r + 17 * k); x.closePath(); x.fill(); x.stroke();
  x.restore();
}
export const slices = (r: Entry[]): Slice[] => { const n = r.length; return r.map((e, i) => ({ ...e, c: COLOURS[i === n - 1 && n > 1 && i % COLOURS.length === 0 ? 4 : i % COLOURS.length] })); };

export function wheel(c: HTMLCanvasElement, deal: Deal, res: Result, knockout: boolean, { clock, onSay, onDone }: Tell): Show {
  let pot = slices(deal.entries.map((e) => ({ ...e })));
  const { steps } = res;
  const beat = wheelBeat(steps.length, knockout);
  const { quick, each } = beat;
  let i = 0;
  let turn = 0;
  let from = 0;
  let to = 0;
  let t = 0;
  let long = 1;
  let hold = 0;
  let was = "";
  let line: [string, string?] | null = null;
  let over = false;
  let stop: () => void = () => undefined;
  const drop = (name: string) => { const e = pot.find((p) => p.name === name); if (!e) return; if (knockout) e.tickets -= 1; if (!knockout || e.tickets < 1) pot = pot.filter((p) => p !== e); };
  const aim = () => {
    const name = steps[i];
    const total = pot.reduce((n, e) => n + e.tickets, 0);
    let a = 0;
    for (const e of pot) { const b = (e.tickets / total) * TAU; if (e.name === name) { a += b * (0.2 + Math.random() * 0.6); break; } a += b; }
    const spins = i < quick ? (each > 0.3 ? 1 : 0) : 5 + Math.random() * 2;
    from = turn % TAU;
    to = -a + TAU * (Math.ceil((from + a) / TAU) + Math.floor(spins));
    if (to < from) to += TAU;
    long = i < quick ? each : beat.spin;
    t = 0;
  };
  const end = () => {
    if (over) return;
    over = true;
    stop();
    for (; i < steps.length; i += 1) if (knockout || i < steps.length - 1) drop(steps[i]);
    drawWheel(c, pot, turn);
    onDone();
  };
  const under = () => { const total = pot.reduce((n, e) => n + e.tickets, 0); let a = ((-turn % TAU) + TAU) % TAU; for (const e of pot) { a -= (e.tickets / total) * TAU; if (a <= 0) return e.name; } return pot[0]?.name ?? ""; };
  const next = () => { if (knockout || i < steps.length - 1) drop(steps[i]); i += 1; if (i >= steps.length) end(); else aim(); };
  const step = (dt: number) => {
    for (let left = dt; left > 1e-9 && !over;) {
      if (hold > 0) { const d = Math.min(hold, left); hold -= d; left -= d; if (hold < 1e-9) { hold = 0; next(); } continue; }
      const d = Math.min((1 - t) * long, left);
      t += d / long;
      left -= d;
      turn = from + (to - from) * ease(Math.min(1, t));
      if (i >= quick || each > 0.05) { const name = under(); if (name !== was) { was = name; tick(900 + Math.random() * 300, 0.035); if (i >= quick) line = [name]; } }
      if (t < 1 - 1e-9) continue;
      const name = steps[i];
      line = [knockout ? (pot.find((p) => p.name === name)!.tickets > 1 ? "Loses one entry" : "Out") : "Winner", name];
      tick(knockout ? 300 : 700, 0.09, 0.16);
      if (i < quick) next();
      else hold = i === steps.length - 1 ? beat.last : beat.hold;
    }
  };
  const paint = () => { drawWheel(c, pot, turn); if (line) onSay(...line); line = null; };
  if (!steps.length || calm()) { const w = setTimeout(end, Math.max(0, -clock() * 1000)); paint(); return { stop: () => clearTimeout(w), skip: end }; }
  aim();
  stop = drive(clock, step, paint, () => over);
  return { stop, skip: end };
}

type Ball = { n: number; x: number; y: number; vx: number; vy: number; r: number; a: number; out: number };
export function balls(c: HTMLCanvasElement, deal: Deal, res: Result, { clock, onSay, onDone, onCall }: Tell): Show {
  const { n, k: take } = deal;
  const { draws } = res.balls!;
  let set: Ball[] = [];
  let d = 0;
  let got = 0;
  let wait = 0;
  let t = 0;
  let told = false;
  let over = false;
  let stop: () => void = () => undefined;
  const fresh = () => { set = Array.from({ length: n }, (_, i) => { const a = Math.random() * TAU; const q = Math.sqrt(Math.random()) * 0.7; return { n: i + 1, x: Math.cos(a) * q, y: Math.sin(a) * q, vx: 0, vy: 0, r: 0.125, a: Math.random() * TAU, out: 0 }; }); got = 0; };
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
  const end = () => {
    if (over) return;
    over = true;
    stop();
    d = draws.length - 1;
    fresh();
    for (const b of set) if (draws[d].nums.includes(b.n)) b.out = 1;
    // Everybody else settles at the bottom of the glass.
    for (let i = 0; i < 240; i += 1) move(1 / 60, 0);
    paint();
    onDone();
  };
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
  const step = (real: number) => {
    // A miss goes by quicker than a win.
    const { name } = draws[d];
    const dt = real * (name ? 1 : BEAT.miss);
    move(real / 2, wait > 0 ? 0.35 : 1);
    move(real / 2, wait > 0 ? 0.35 : 1);
    for (const b of set) if (b.out && b.out < 1) b.out = Math.min(1, b.out + dt * 1.3);
    if (wait > 0) {
      wait -= dt;
      if (!told && wait < BEAT.hold - 0.8) { told = true; onSay(name ? "Winner" : "Nobody left holds those. The balls go back in.", name ?? undefined); if (name) tick(1100, 0.1, 0.3); }
      if (wait > 0) return;
      if (d >= draws.length - 1) return end();
      d += 1;
      t = BEAT.first - BEAT.again - wait;
      wait = 0;
      fresh();
      onCall?.(d, []);
      return;
    }
    t += dt;
    const due = got ? BEAT.gap : BEAT.first;
    if (t < due) return;
    t -= due;
    const b = set.find((q) => q.n === draws[d].nums[got])!;
    b.out = 0.001;
    got += 1;
    tick(500 + got * 160, 0.09, 0.12);
    const so = draws[d].nums.slice(0, got);
    onSay(so.join("  "));
    onCall?.(d, so);
    if (got === take) { wait = BEAT.hold; told = false; }
  };
  fresh();
  if (calm()) { paint(); const w = setTimeout(end, Math.max(0, -clock() * 1000)); return { stop: () => clearTimeout(w), skip: end }; }
  // Before it starts, the balls are already tumbling.
  const idle = setInterval(() => { if (clock() >= 0) return clearInterval(idle); move(1 / 60, 0.7); move(1 / 60, 0.7); paint(); }, 33);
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
