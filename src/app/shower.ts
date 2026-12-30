/**
 * Moon Dust coming down over the whole screen at once, piling up along the bottom, and then going up into the jar all together.
 * It draws itself, clears itself away, and nothing underneath stops working.
 */
type Grain = { x: number; y: number; vx: number; vy: number; r: number; at: number; low: number; sat: boolean; up: number; x0: number; y0: number; bend: number; hue: number };
export function shower(jar: () => HTMLElement | null, long = 5.4) {
  const c = document.createElement("canvas");
  c.className = "grrain";
  c.setAttribute("aria-hidden", "true");
  const D = Math.min(2, devicePixelRatio || 1);
  const [W, H] = [innerWidth, innerHeight];
  c.width = Math.round(W * D); c.height = Math.round(H * D);
  document.body.append(c);
  const x = c.getContext("2d")!;
  const spot = (a: string, b: string) => { const s = document.createElement("canvas"); s.width = s.height = 64; const g2 = s.getContext("2d")!; const g = g2.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,253,240,1)"); g.addColorStop(0.17, a); g.addColorStop(0.42, b); g.addColorStop(1, "rgba(255,160,60,0)"); g2.fillStyle = g; g2.fillRect(0, 0, 64, 64); return s; };
  const inks = [spot("rgba(255,232,168,.95)", "rgba(255,196,92,.34)"), spot("rgba(255,244,214,.95)", "rgba(255,220,150,.3)"), spot("rgba(196,226,255,.95)", "rgba(130,170,255,.3)")];
  const n = Math.round(Math.min(420, 150 + (W * H) / 1900));
  const r = (a: number, b: number) => a + Math.random() * (b - a);
  // How high it's lain, a bit at a time, so it heaps instead of going flat.
  const heap = new Float32Array(Math.ceil(W / 6) + 2);
  const all: Grain[] = Array.from({ length: n }, () => ({ x: r(-10, W + 10), y: r(-90, -10), vx: r(-14, 14), vy: r(120, 260), r: r(1.5, 4.4) * (Math.random() < 0.12 ? 1.7 : 1), at: Math.random() ** 0.8 * 2.3, low: 0, sat: false, up: 3 + Math.random() * 0.9, x0: 0, y0: 0, bend: r(-130, 130), hue: Math.random() < 0.13 ? 2 : Math.random() < 0.4 ? 1 : 0 }));
  let t = 0;
  let last = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    x.setTransform(D, 0, 0, D, 0, 0);
    x.clearRect(0, 0, W, H);
    // The light it throws up off the bottom while it's lying there.
    const lit = Math.min(1, Math.max(0, (t - 0.8) / 1.4)) * Math.min(1, Math.max(0, (4 - t) / 0.9));
    if (lit > 0) { const g = x.createLinearGradient(0, H, 0, H - 190); g.addColorStop(0, `rgba(255,196,92,${0.34 * lit})`); g.addColorStop(1, "rgba(255,196,92,0)"); x.fillStyle = g; x.fillRect(0, H - 190, W, 190); }
    x.globalCompositeOperation = "lighter";
    const box = jar()?.getBoundingClientRect();
    const [jx, jy] = box ? [box.left + box.width / 2, box.top + box.height * 0.3] : [W / 2, H * 0.36];
    let left = false;
    for (const p of all) {
      if (t < p.at) { left = true; continue; }
      const age = t - p.at;
      let glow = 1;
      if (t < p.up) {
        left = true;
        if (!p.sat) {
          p.vy += 300 * dt; p.vx += Math.sin(t * 3 + p.bend) * 26 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          const col = Math.min(heap.length - 1, Math.max(0, Math.round(p.x / 6)));
          const floor = H - 3 - heap[col];
          if (p.y > floor) {
            if (p.vy > 210 && p.low < 1) { p.low += 1; p.vy *= -r(0.16, 0.3); p.vx += r(-40, 40); p.y = floor; }
            else { p.sat = true; p.y = floor; for (let k = -2; k <= 2; k += 1) if (heap[col + k] !== undefined) heap[col + k] += p.r * (k ? 0.22 : 0.5); }
          }
        }
        glow = p.sat ? 0.72 + 0.28 * Math.sin(t * 7 + p.bend) : Math.min(1, age * 6);
        [p.x0, p.y0] = [p.x, p.y];
      } else {
        const k = Math.min(1, (t - p.up) / 0.85);
        if (k >= 1) continue;
        left = true;
        const e = k * k * (3 - 2 * k);
        p.x = p.x0 + (jx - p.x0) * e + Math.sin(Math.PI * k) * p.bend;
        p.y = p.y0 + (jy - p.y0) * e ** 1.25;
        glow = 1 - k ** 6;
      }
      const s = p.r * 3;
      x.globalAlpha = glow;
      // A bit of a tail on anything that's moving.
      const v = p.sat && t < p.up ? 0 : Math.min(3, Math.abs(p.vy) / 130);
      if (v > 0.8 && t < p.up) { x.globalAlpha = glow * 0.35; x.drawImage(inks[p.hue], p.x - s * 0.5, p.y - s * (1 + v), s, s * (2 + v)); x.globalAlpha = glow; }
      x.drawImage(inks[p.hue], p.x - s, p.y - s, s * 2, s * 2);
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = "source-over";
    if (left && t < long + 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}
