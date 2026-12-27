/** Weather for a porch: a small canvas over the scene. It rests when nobody can see it, and holds still for people who've asked for less motion. */
type P = { x: number; y: number; vx: number; vy: number; s: number; a: number; t: number; c: string };
const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const KIND: Record<string, { n: number; c: readonly string[] }> = {
  snow: { n: 70, c: ["#ffffff", "#e4f0ff"] }, rain: { n: 90, c: ["#a8d0ff"] }, fireflies: { n: 22, c: ["#e8ff7a", "#ffe07a"] }, leaves: { n: 18, c: ["#e8702a", "#d8a02a", "#b8402a"] },
  petals: { n: 24, c: ["#ffb8d4", "#ff9ac0", "#ffe0ee"] }, embers: { n: 34, c: ["#ff9a3a", "#ffd06a", "#ff5a2a"] }, confetti: { n: 40, c: ["#ff4f7a", "#ffd23f", "#3ad8ff", "#5cff9a", "#a06bff"] }, meteors: { n: 3, c: ["#fff6d8"] }, mist: { n: 9, c: ["#dfe8ff"] },
};
export function weather(canvas: HTMLCanvasElement, kind: string): () => void {
  const k = KIND[kind];
  const x = canvas.getContext("2d");
  if (!k || !x) return () => undefined;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let [w, h, raf, last, seen] = [0, 0, 0, 0, true];
  const all: P[] = [];
  const born = (p: Partial<P> = {}, first = false): P => ({
    x: Math.random() * w, y: first || kind === "fireflies" ? Math.random() * h * 0.85 : kind === "embers" ? h : -10, vx: 0, vy: 0, s: Math.random(), a: Math.random() * 6.3, t: first ? Math.random() * 6 : 0, c: any(k.c), ...p,
  });
  const fit = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    [w, h] = [canvas.clientWidth, canvas.clientHeight];
    [canvas.width, canvas.height] = [Math.round(w * d), Math.round(h * d)];
    x.setTransform(d, 0, 0, d, 0, 0);
  };
  const draw = (dt: number) => {
    x.clearRect(0, 0, w, h);
    all.forEach((p, i) => {
      p.t += dt;
      x.globalAlpha = 1;
      x.fillStyle = p.c;
      if (kind === "snow") { p.y += (14 + p.s * 26) * dt; p.x += Math.sin(p.t * 0.9 + p.a) * 9 * dt; x.globalAlpha = 0.5 + p.s * 0.5; x.beginPath(); x.arc(p.x, p.y, 0.8 + p.s * 1.9, 0, 7); x.fill(); }
      else if (kind === "rain") { p.y += (300 + p.s * 180) * dt; p.x -= 46 * dt; x.globalAlpha = 0.25 + p.s * 0.35; x.strokeStyle = p.c; x.lineWidth = 1.1; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + 2, p.y - 11 - p.s * 7); x.stroke(); }
      else if (kind === "fireflies") { p.x += Math.cos(p.t * 0.5 + p.a * 3) * 9 * dt; p.y += Math.sin(p.t * 0.7 + p.a * 5) * 8 * dt; const g = Math.max(0, Math.sin(p.t * 1.7 + p.a * 9)) ** 2; x.globalAlpha = g * 0.32; x.beginPath(); x.arc(p.x, p.y, 7, 0, 7); x.fill(); x.globalAlpha = g; x.beginPath(); x.arc(p.x, p.y, 1.7, 0, 7); x.fill(); }
      else if (kind === "embers") { p.y -= (18 + p.s * 34) * dt; p.x += Math.sin(p.t * 1.6 + p.a) * 12 * dt; x.globalAlpha = Math.max(0, Math.min(1, p.y / h)) * (0.6 + 0.4 * Math.sin(p.t * 9 + p.a)); x.beginPath(); x.arc(p.x, p.y, 0.8 + p.s * 1.5, 0, 7); x.fill(); }
      else if (kind === "leaves" || kind === "petals" || kind === "confetti") {
        p.y += (20 + p.s * 24) * dt; p.x += Math.sin(p.t * 1.1 + p.a) * 24 * dt;
        x.save(); x.translate(p.x, p.y); x.rotate(p.a + p.t * (p.s - 0.4) * 2.4); x.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.t * 1.9 + p.a)));
        if (kind === "confetti") x.fillRect(-3.4, -2, 6.8, 4); else { const r = kind === "leaves" ? 5.5 : 4.2; x.beginPath(); x.moveTo(-r, 0); x.quadraticCurveTo(0, -r * 0.95, r, 0); x.quadraticCurveTo(0, r * 0.95, -r, 0); x.fill(); }
        x.restore();
      } else if (kind === "mist") { p.x += (4 + p.s * 7) * dt; const [cx, cy, r] = [((p.x + 160) % (w + 320)) - 160, h * (0.5 + 0.34 * p.s), 70 + 60 * p.s]; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(225,234,255,.26)"); g.addColorStop(1, "rgba(225,234,255,0)"); x.fillStyle = g; x.save(); x.translate(cx, cy); x.scale(2.1, 0.55); x.translate(-cx, -cy); x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); return; }
      else if (kind === "meteors") {
        // Mostly an empty sky, then one goes over.
        const at = (p.t + i * 2.3) % 7;
        if (at > 1) { p.x = w * (0.3 + Math.random() * 0.8); p.y = Math.random() * h * 0.28; return; }
        const [tx, ty] = [p.x - at * w * 0.55, p.y + at * h * 0.3];
        const g = x.createLinearGradient(tx, ty, tx + 60, ty - 27); g.addColorStop(0, "rgba(255,250,225,1)"); g.addColorStop(1, "rgba(255,240,190,0)");
        x.globalAlpha = Math.sin(at * Math.PI); x.strokeStyle = g; x.lineWidth = 2; x.lineCap = "round"; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + 60, ty - 27); x.stroke();
        return;
      }
      if (p.y > h + 14 || p.y < -30 || p.x < -30 || p.x > w + 30) all[i] = born();
    });
    x.globalAlpha = 1;
  };
  fit();
  for (let i = 0; i < k.n; i += 1) all.push(born({}, true));
  if (calm) { if (kind !== "meteors") draw(0); return () => undefined; }
  const go = (now: number) => { raf = requestAnimationFrame(go); if (!seen || document.hidden) { last = now; return; } const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; draw(dt); };
  const size = new ResizeObserver(fit);
  size.observe(canvas);
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
  eye.observe(canvas);
  raf = requestAnimationFrame(go);
  return () => { cancelAnimationFrame(raf); size.disconnect(); eye.disconnect(); };
}
