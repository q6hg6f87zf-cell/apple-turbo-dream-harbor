/**
 * The glass, when he's up against it: your fingerprints on this side, his breath on the other, the clean bit where he's rubbed it, and
 * the rings when somebody knocks. It's a clear canvas over the top of him, and it only draws when there's something new on it.
 */
const spare = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Smooth random hills, for anything that shouldn't look drawn with a ruler. */
function hills(seed: number) {
  const at = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
  const soft = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
}
/** One fingerprint: a whorl, worked out ridge by ridge, heavier where the finger pressed and gone where it was dry. */
function whorl(w: number, h: number, seed: number): HTMLCanvasElement {
  const c = spare(w, h);
  const x = c.getContext("2d")!;
  const img = x.createImageData(c.width, c.height);
  const n = hills(seed);
  const [W, H] = [c.width, c.height];
  const ridge = W / 11.5;
  const [cx, cy] = [W * rnd(0.46, 0.54), H * rnd(0.4, 0.46)];
  const twist = rnd(-0.5, 0.5);
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    const [u, v] = [(i / W - 0.5) * 2, (j / H - 0.5) * 2];
    const rim = u * u * 1.06 + v * v * (v > 0 ? 0.98 : 1.1);
    if (rim > 1.08) continue;
    // Rings round the middle, that open out into arches across the bottom.
    const [dx, dy] = [i - cx, j - cy];
    const a = Math.atan2(dy, dx);
    const wob = (n(i / W * 5, j / H * 5) - 0.5) * ridge * 1.7;
    const round = Math.hypot(dx * 1.22, dy * (dy > 0 ? 0.86 : 1)) + (a / Math.PI) * ridge * twist;
    const arch = (j - H * 0.7) * 1.02 + (dx * dx) / (W * 0.92);
    const low = Math.min(1, Math.max(0, (j - H * 0.66 + (dx * dx) / (W * 1.3)) / (H * 0.12)));
    const line = Math.sin(((round * (1 - low) + arch * low + wob) / ridge) * Math.PI * 2);
    // Pores along the ridges, and patches it never quite touched.
    const patch = Math.min(1, Math.max(0, (n(i / W * 4 + 9, j / H * 5 + 3) - 0.16) * 2.6));
    const pore = n(i / ridge * 2.4 + 40, j / ridge * 2.4) > 0.8 ? 0.35 : 1;
    const press = Math.min(1, Math.max(0, (1.04 - rim) * 3.2)) * (0.62 + 0.38 * (1 - rim)) * patch;
    const on = Math.min(1, Math.max(0, line * 1.7 + 0.35)) * pore;
    const k = (j * W + i) * 4;
    // White on the ridges with a hair of shadow between, so it shows whatever's behind it.
    const light = on > 0.25;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = light ? 255 : 10;
    img.data[k + 3] = press * (light ? 46 + 142 * on : 34);
  }
  x.putImageData(img, 0, 0);
  return c;
}
/** A breath on cold glass, thick in the middle, with beads where it's run together round the edge. */
function breath(size: number, seed: number): HTMLCanvasElement {
  const c = spare(size, size);
  const x = c.getContext("2d")!;
  const img = x.createImageData(c.width, c.height);
  const n = hills(seed);
  for (let j = 0; j < c.height; j += 1) for (let i = 0; i < c.width; i += 1) {
    const [u, v] = [(i / c.width - 0.5) * 2, (j / c.height - 0.5) * 2];
    const r = Math.hypot(u, v * 1.12) + (n(i / c.width * 6, j / c.height * 6) - 0.5) * 0.34;
    const a = Math.max(0, 1 - r) ** 0.62 * (0.82 + 0.18 * n(i / 3, j / 3));
    const k = (j * c.width + i) * 4;
    img.data[k] = 226; img.data[k + 1] = 236; img.data[k + 2] = 250;
    img.data[k + 3] = 255 * Math.min(1, a);
  }
  x.putImageData(img, 0, 0);
  return c;
}

export type Pane = { /** A finger's been here. */ print(x: number, y: number, k?: number): void; smudge(x: number, y: number): void; huff(x: number, y: number): void; wipe(x: number, y: number): void; clean(x: number, y: number): void; ring(x: number, y: number, k?: number): void; glint(): void; draw(dt: number): void; on(up: boolean): void; /** For anybody on a keyboard. */ focus(): void; dispose(): void };

/** `box` is what he's drawn in. The pane goes over him, and a bit of dark goes behind him. */
export function makePane(box: HTMLElement, out: { down(x: number, y: number): void; move(x: number, y: number): void; up(x: number, y: number): void; leave(): void; words: { leave: string; pane: string } }): Pane {
  const veil = document.createElement("i");
  veil.className = "knockveil";
  box.before(veil);
  const el = document.createElement("div");
  el.className = "knockpane";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", out.words.pane);
  const c = document.createElement("canvas");
  const shine = document.createElement("i");
  shine.className = "knockshine";
  const shut = document.createElement("button");
  shut.type = "button";
  shut.className = "knockx";
  shut.setAttribute("aria-label", out.words.leave);
  shut.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  el.append(c, shine, shut);
  box.after(el);
  const D = Math.min(2, devicePixelRatio || 1);
  const x = c.getContext("2d")!;
  const size = () => { if (c.width === Math.round(innerWidth * D) && c.height === Math.round(innerHeight * D)) return; c.width = Math.round(innerWidth * D); c.height = Math.round(innerHeight * D); };
  size();
  // Worked out once, a few different ones, so two knocks aren't the same finger pressed the same way.
  const prints = [1, 2, 3].map((n) => whorl(54 * D, 72 * D, n * 7.3 + Math.random()));
  let fogs: HTMLCanvasElement[] = [];
  const brush = spare(110 * D, 110 * D);
  { const b = brush.getContext("2d")!; const r = brush.width / 2; const g = b.createRadialGradient(r, r, r * 0.3, r, r, r); g.addColorStop(0, "rgba(0,0,0,.72)"); g.addColorStop(0.7, "rgba(0,0,0,.4)"); g.addColorStop(1, "rgba(0,0,0,0)"); b.fillStyle = g; b.fillRect(0, 0, r * 2, r * 2); }
  const haze = spare(46 * D, 46 * D);
  { const b = haze.getContext("2d")!; const r = haze.width / 2; const g = b.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, "rgba(255,255,255,.12)"); g.addColorStop(0.7, "rgba(240,246,255,.07)"); g.addColorStop(1, "rgba(255,255,255,0)"); b.fillStyle = g; b.fillRect(0, 0, r * 2, r * 2); }
  type Puff = { x: number; y: number; t: number; pic: HTMLCanvasElement };
  let puffs: Puff[] = [];
  let last: [number, number] | null = null;
  let cleaned = 0;
  const off = new AbortController();
  const sig = { signal: off.signal };
  let held: number | null = null;
  el.addEventListener("pointerdown", (e) => { if ((e.target as Element).closest(".knockx") || held !== null) return; held = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch { /* A test's finger. */ } out.down(e.clientX, e.clientY); }, sig);
  el.addEventListener("pointermove", (e) => { if (e.pointerId === held) out.move(e.clientX, e.clientY); }, sig);
  for (const n of ["pointerup", "pointercancel"] as const) el.addEventListener(n, (e) => { if (e.pointerId !== held) return; held = null; out.up(e.clientX, e.clientY); }, sig);
  shut.addEventListener("click", out.leave, sig);
  addEventListener("keydown", (e) => { if (e.key === "Escape") out.leave(); }, sig);
  addEventListener("resize", size, sig);
  const bit = (cls: string, px: number, py: number, k = 1) => { const i = document.createElement("i"); i.className = cls; i.style.cssText = `left:${px}px;top:${py}px;--k:${k}`; i.addEventListener("animationend", () => i.remove()); el.append(i); };
  return {
    print(px, py, k = 1) {
      const p = prints[Math.floor(Math.random() * prints.length)];
      // Thumbs come in from the side they're on.
      const tilt = ((px / innerWidth) * 2 - 1) * -0.45 + rnd(-0.12, 0.12);
      x.save();
      x.translate(px * D, py * D);
      x.rotate(tilt);
      x.scale(rnd(0.94, 1.06), rnd(0.94, 1.06));
      x.globalAlpha = k;
      x.drawImage(haze, -34 * D, -44 * D, 68 * D, 88 * D);
      x.drawImage(p, -p.width / 2, -p.height / 2);
      x.restore();
    },
    smudge(px, py) { x.globalAlpha = 0.5; x.drawImage(haze, (px - 23) * D, (py - 23) * D); x.globalAlpha = 1; },
    huff(px, py) { if (!fogs.length) fogs = [2, 5].map((n) => breath(120, n)); puffs.push({ x: px, y: py, t: 0, pic: fogs[puffs.length % 2] }); last = null; },
    wipe(px, py) {
      const [ax, ay] = last ?? [px, py];
      last = [px, py];
      const far = Math.hypot(px - ax, py - ay);
      if (far > 160) return;
      x.globalCompositeOperation = "destination-out";
      const r = Math.min(innerWidth, innerHeight) * 0.13;
      for (let d = 0; d <= far; d += 8) { const k = far ? d / far : 0; x.drawImage(brush, (ax + (px - ax) * k - r) * D, (ay + (py - ay) * k - r) * D, r * 2 * D, r * 2 * D); }
      x.globalCompositeOperation = "source-over";
      // The faint lines a cloth leaves till it's dry.
      if (far > 2) { const [nx, ny] = [-(py - ay) / far, (px - ax) / far]; x.lineWidth = 1.1 * D; for (const o of [-0.62, -0.2, 0.34, 0.7]) { x.strokeStyle = `rgba(236,244,255,${0.05 + 0.05 * Math.abs(o)})`; x.beginPath(); x.moveTo((ax + nx * r * o) * D, (ay + ny * r * o) * D); x.lineTo((px + nx * r * o) * D, (py + ny * r * o) * D); x.stroke(); } }
    },
    clean(px, py) { cleaned = 0.5; last = null; for (const [dx, dy, k] of [[0, 0, 1], [26, -30, 0.55], [-24, 22, 0.42]]) bit("knockstar", px + dx, py + dy, k); },
    ring(px, py, k = 1) { bit("knockring", px, py, k); },
    glint() { shine.classList.remove("go"); void shine.offsetWidth; shine.classList.add("go"); },
    draw(dt) {
      // Breath builds up a layer at a time, spreading as it goes.
      for (const p of puffs) { const was = p.t; p.t += dt; const n = Math.floor(p.t * 30) - Math.floor(was * 30); for (let i = 0; i < n; i += 1) { const k = Math.min(1, p.t / 0.45); const s = Math.min(innerWidth, innerHeight) * (0.26 + 0.36 * k); x.globalAlpha = 0.17 * (1.1 - k * 0.45); x.drawImage(p.pic, (p.x - s / 2) * D, (p.y - s / 2) * D, s * D, s * D); } }
      puffs = puffs.filter((p) => p.t < 0.45);
      x.globalAlpha = 1;
      // And whatever's left dries off.
      if (cleaned > 0) { cleaned -= dt; x.globalCompositeOperation = "destination-out"; x.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 9)})`; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "source-over"; if (cleaned <= 0) x.clearRect(0, 0, c.width, c.height); }
    },
    on(up) { veil.classList.toggle("up", up); el.classList.toggle("up", up); if (!up) c.style.opacity = "0"; },
    focus: () => shut.focus({ preventScroll: true }),
    dispose() { off.abort(); el.remove(); veil.classList.remove("up"); setTimeout(() => veil.remove(), 420); },
  };
}
