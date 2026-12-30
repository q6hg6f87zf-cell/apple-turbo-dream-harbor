/**
 * Moon Dust in the air on the Home Screen: trails, bursts, landings, and the little signs over Georgie's head. One clear
 * canvas over the page that only draws while there's something to draw, and only where it is.
 */
type Mote = { x: number; y: number; vx: number; vy: number; t: number; long: number; r: number; kind: "dust" | "puff" | "star" | "glyph" | "pull" | "snow"; glyph?: string; to?: () => [number, number]; x0?: number; y0?: number; g: number };
const spot = (r: number, stops: [number, string][]) => { const c = document.createElement("canvas"); c.width = c.height = r * 2; const x = c.getContext("2d")!; const g = x.createRadialGradient(r, r, 0, r, r, r); for (const [k, v] of stops) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); return c; };

export function motes(canvas: HTMLCanvasElement) {
  const x = canvas.getContext("2d")!;
  const gold = spot(32, [[0, "rgba(255,250,226,1)"], [0.16, "rgba(255,232,168,.95)"], [0.4, "rgba(255,196,92,.34)"], [1, "rgba(255,160,60,0)"]]);
  const mist = spot(32, [[0, "rgba(214,224,255,.5)"], [0.5, "rgba(190,204,250,.22)"], [1, "rgba(180,196,250,0)"]]);
  /** Which way it all settles. */
  const down = { x: 0, y: 1 };
  let all: Mote[] = [];
  let D = 1;
  let dirty = false;
  const size = () => { D = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(innerWidth * D); canvas.height = Math.round(innerHeight * D); };
  size();
  const add = (m: Partial<Mote> & Pick<Mote, "x" | "y" | "kind" | "long">) => { if (all.length < 260) all.push({ vx: 0, vy: 0, t: 0, r: 4, g: 0, ...m }); };
  const r = (a: number, b: number) => a + Math.random() * (b - a);
  return {
    size, down,
    busy: () => all.length > 0,
    clear() { all = []; x.clearRect(0, 0, canvas.width, canvas.height); },
    /** One grain, left hanging where he's just been. */
    dust(px: number, py: number, wide: number) { add({ kind: "dust", x: px + r(-wide, wide), y: py + r(-wide, wide), vx: r(-7, 7), vy: r(-6, 8), g: 26, long: r(0.6, 1.4), r: r(1.6, 4.6) }); },
    burst(px: number, py: number, n: number, v: number) { for (let i = 0; i < n; i += 1) { const a = r(0, Math.PI * 2); const k = r(0.35, 1) * v; add({ kind: "dust", x: px, y: py, vx: Math.cos(a) * k, vy: Math.sin(a) * k - v * 0.35, g: 90, long: r(0.5, 1.1), r: r(2, 6) }); } },
    /** What he kicks up coming down. */
    puff(px: number, py: number, k: number, rot = 0) { const [c, n] = [Math.cos(rot), Math.sin(rot)]; for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) { const [a, b] = [side * r(16, 52) * k, r(-14, -2)]; add({ kind: "puff", x: px + side * 6 * c + 2 * n, y: py + side * 6 * n - 2 * c, vx: a * c - b * n, vy: a * n + b * c, long: r(0.3, 0.55), r: r(5, 11) * k }); } },
    twinkle(px: number, py: number, k = 1) { add({ kind: "star", x: px, y: py, long: 0.5, r: r(5, 10) * k }); },
    /** Shaken up, all over the screen, and then it comes down whichever way down is. */
    snow(n: number) { for (let i = 0; i < n; i += 1) add({ kind: "snow", x: r(0, innerWidth), y: r(0, innerHeight), vx: r(-260, 260), vy: r(-260, 260), long: r(2.4, 6.5), r: r(1.3, 3.4) * (Math.random() < 0.2 ? 1.9 : 1), g: r(0, 6.28) }); },
    glyph(glyph: string, px: number, py: number, tall: number) { add({ kind: "glyph", glyph, x: px, y: py, vx: glyph === "z" ? r(7, 13) : r(-5, 5), vy: glyph === "z" ? -15 : -30, long: glyph === "z" ? 2.4 : 1.3, r: tall * (glyph === "z" ? r(0.2, 0.3) : 0.42) }); },
    /** A caught speck, going down his antenna. */
    pull(px: number, py: number, to: () => [number, number]) { for (let i = 0; i < 16; i += 1) add({ kind: "pull", x: px, y: py, x0: px + r(-16, 16), y0: py + r(-16, 16), to, long: r(0.25, 0.6), r: r(3, 8) }); },
    draw(dt: number) {
      if (dirty) x.clearRect(0, 0, canvas.width, canvas.height);
      dirty = all.length > 0;
      if (!dirty) return;
      x.setTransform(D, 0, 0, D, 0, 0);
      all = all.filter((m) => (m.t += dt) < m.long);
      for (const m of all) {
        const k = m.t / m.long;
        if (m.kind === "snow") { const w = m.t * 1.7 + m.g; m.vx += (down.x * 46 + Math.sin(w) * 26 - m.vx * 1.5) * dt; m.vy += (down.y * 46 + Math.cos(w * 0.8) * 18 - m.vy * 1.5) * dt; } else m.vy += m.g * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        x.globalCompositeOperation = m.kind === "puff" || m.kind === "glyph" ? "source-over" : "lighter";
        if (m.kind === "pull") { const [a, b] = m.to!(); const e = k * k; m.x = m.x0! + (a - m.x0!) * e; m.y = m.y0! + (b - m.y0!) * e; }
        if (m.kind === "snow") { x.globalAlpha = Math.min(1, m.t * 6) * Math.min(1, (1 - k) * 4) * (0.55 + 0.45 * Math.sin(m.t * 5 + m.g * 3)); const s = m.r * 2.6; x.drawImage(gold, m.x - s, m.y - s, s * 2, s * 2); }
        else if (m.kind === "dust" || m.kind === "pull") { x.globalAlpha = Math.min(1, k * 8) * (1 - k) ** 1.2; const s = m.r * 2.6; x.drawImage(gold, m.x - s, m.y - s, s * 2, s * 2); }
        else if (m.kind === "puff") { x.globalAlpha = (1 - k) ** 1.5 * 0.8; const s = m.r * (0.6 + k * 1.1); x.drawImage(mist, m.x - s, m.y - s * 0.7, s * 2, s * 1.4); m.vx *= 1 - dt * 5; }
        else if (m.kind === "star") { const s = m.r * Math.sin(k * Math.PI); x.globalAlpha = 1; x.fillStyle = "#fff6d8"; x.beginPath(); for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4; const q = i % 2 ? s * 0.18 : s; x.lineTo(m.x + Math.cos(a) * q, m.y + Math.sin(a) * q); } x.closePath(); x.fill(); }
        else { x.globalAlpha = Math.min(1, k * 7) * Math.min(1, (1 - k) * 3); m.vy *= 1 - dt * 1.5; const s = m.r * (k < 0.16 ? 0.5 + 0.6 * (k / 0.16) : 1.1 - Math.min(0.1, (k - 0.16) * 0.6)); x.font = `700 ${s}px "National Park", system-ui`; x.textAlign = "center"; x.lineWidth = s * 0.2; x.lineJoin = "round"; x.strokeStyle = "rgba(8,10,34,.75)"; x.fillStyle = m.glyph === "♥" ? "#ff7a9c" : m.glyph === "z" ? "#cfe0ff" : "#ffe08a"; x.strokeText(m.glyph!, m.x, m.y); x.fillText(m.glyph!, m.x, m.y); }
      }
      x.globalAlpha = 1;
      x.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
