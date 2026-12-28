/**
 * The sketch pad's paper. Everything on it is a layer: a pen line, some words, a picture or a shape. Each one but the pen lines
 * can be moved, turned and made any size, and the page is painted fresh from the list, so nothing's ever lost by moving it.
 */
export const W = 1000;
export const H = 1250;
type Box = { id: number; /** Where its middle is, how big, and how far it's turned. */ x: number; y: number; s: number; r: number };
export type Line = { id: number; k: "line"; c: string; w: number; pts: [number, number][]; rub?: boolean };
export type Words = Box & { k: "words"; text: string; font: string; c: string; look: "plain" | "edge" | "card" };
export type Pic = Box & { k: "pic"; /** A file of theirs (`mine:3`) or one of the site's own pictures. */ src: string; w: number; h: number; look: "plain" | "soft" | "round" | "print" };
export type Shape = Box & { k: "shape"; shape: string; c: string };
export type Thing = Words | Pic | Shape;
export type Layer = Line | Thing;
export type Page = { all: Layer[]; /** A colour, or `place:lake`. */ paper: string };

export const FONTS: [family: string, weight: number][] = [["National Park", 700], ["Boldonse", 400], ["Pacifico", 400], ["Bungee", 400], ["Caveat", 700], ["Righteous", 400], ["Special Elite", 400], ["Kaushan Script", 400], ["Grandstander", 700], ["Playfair Display", 700]];
const css = (font: string, px = 100) => `${FONTS.find((f) => f[0] === font)?.[1] ?? 700} ${px}px "${font}", "National Park", sans-serif`;
export const loadFont = (font: string) => (typeof document === "undefined" ? Promise.resolve() : document.fonts.load(css(font), "Aé").then(() => {}, () => {}));

/** Drawn in a box 200 across. */
export const SHAPES: Record<string, { name: string; d: string }> = {
  heart: { name: "Heart", d: "M0 82C-120 10-92-84-44-84-18-84-4-66 0-50 4-66 18-84 44-84 92-84 120 10 0 82Z" },
  star: { name: "Star", d: "M0-98 28-34 97-28 45 18 61 86 0 50-61 86-45 18-97-28-28-34Z" },
  moon: { name: "Moon", d: "M34-92A96 96 0 1 0 92 40 80 80 0 0 1 34-92Z" },
  burst: { name: "Burst", d: "M0-100 20-58 58-82 54-36 98-28 64 4 94 42 48 44 46 92 8 64-22 98-34 54-80 66-66 22-100 0-62-24-76-68-32-58Z" },
  bubble: { name: "Speech bubble", d: "M-70-76H70Q98-76 98-48V14Q98 42 70 42H-14L-58 88-50 42H-70Q-98 42-98 14V-48Q-98-76-70-76Z" },
  arrow: { name: "Arrow", d: "M-94-20H22V-62L96 0 22 62V20H-94Z" },
  tape: { name: "Tape", d: "M-98-24-90-16-98-8-90 0-98 8-90 16-98 24H98L90 16 98 8 90 0 98-8 90-16 98-24Z" },
  dot: { name: "Circle", d: "M0-94A94 94 0 1 1 0 94 94 94 0 1 1 0-94Z" },
  block: { name: "Square", d: "M-88-88H88V88H-88Z" },
};
let ruler: CanvasRenderingContext2D | null = null;
const measure = (font: string, line: string) => {
  ruler ??= typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!ruler) return line.length * 52;
  ruler.font = css(font);
  return ruler.measureText(line).width;
};
/** How big a thing is before it's scaled. */
export function sizeOf(t: Thing): [w: number, h: number] {
  if (t.k === "shape") return t.shape === "tape" ? [200, 50] : [200, 200];
  if (t.k === "pic") return t.look === "print" ? [t.w + 36, t.h + 96] : t.look === "round" ? [Math.min(t.w, t.h), Math.min(t.w, t.h)] : [t.w, t.h];
  const lines = t.text.split("\n");
  return [Math.max(60, ...lines.map((l) => measure(t.font, l))) + 44, lines.length * 118 + 26];
}
/** A finger's place on the page, as this thing sees it: its own middle is 0,0 and it's never turned or scaled. */
export function inside(t: Thing, [x, y]: [number, number]): [number, number] {
  const [dx, dy] = [x - t.x, y - t.y];
  const [c, s] = [Math.cos(-t.r), Math.sin(-t.r)];
  return [(dx * c - dy * s) / t.s, (dx * s + dy * c) / t.s];
}
/** The top thing under a finger. Little things get a bit of room round them, so they can still be caught. */
export function under(all: Layer[], p: [number, number], room = 26): Thing | null {
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const t = all[i];
    if (t.k === "line") continue;
    const [w, h] = sizeOf(t);
    const [x, y] = inside(t, p);
    const pad = room / t.s;
    if (Math.abs(x) <= w / 2 + pad && Math.abs(y) <= h / 2 + pad) return t;
  }
  return null;
}
/** Where the corner handle is: bottom right, wherever that's got to. */
export function corner(t: Thing): [number, number] {
  const [w, h] = sizeOf(t);
  const [x, y] = [(w / 2) * t.s, (h / 2) * t.s];
  return [t.x + x * Math.cos(t.r) - y * Math.sin(t.r), t.y + x * Math.sin(t.r) + y * Math.cos(t.r)];
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Straight is easy to find: close enough counts. */
export const straighten = (r: number) => { const q = Math.round(r / (Math.PI / 2)) * (Math.PI / 2); return Math.abs(r - q) < 0.07 ? q : r; };
/** From how it was when the fingers landed, to where they are now. One finger moves it. Two move, turn and size it. */
export function pinch(t: Thing, from: [number, number][], to: [number, number][]): Thing {
  if (from.length < 2 || to.length < 2) return { ...t, x: clamp(t.x + to[0][0] - from[0][0], 0, W), y: clamp(t.y + to[0][1] - from[0][1], 0, H) };
  const mid = (p: [number, number][]) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
  const far = (p: [number, number][]) => Math.max(1, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]));
  const lean = (p: [number, number][]) => Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);
  const [a, b] = [mid(from), mid(to)];
  return { ...t, x: clamp(t.x + b[0] - a[0], 0, W), y: clamp(t.y + b[1] - a[1], 0, H), s: big(t, t.s * (far(to) / far(from))), r: straighten(t.r + lean(to) - lean(from)) };
}
/** Never so small it's lost, never so big it's all there is by a mile. */
export const big = (t: Thing, s: number) => { const [w, h] = sizeOf(t); const m = Math.max(w, h); return clamp(s, 40 / m, 2600 / m); };
/** Dragging the corner: it follows the finger, so it turns and grows about its middle. */
export function pull(t: Thing, p: [number, number]): Thing {
  const [w, h] = sizeOf(t);
  return { ...t, s: big(t, (Math.hypot(p[0] - t.x, p[1] - t.y) * 2) / Math.hypot(w, h)), r: straighten(Math.atan2(p[1] - t.y, p[0] - t.x) - Math.atan2(h, w)) };
}
export type Way = "up" | "down" | "top" | "bottom";
/** Up or down one step past whatever's next to it, or all the way. */
export function shift(all: Layer[], id: number, way: Way): Layer[] {
  const i = all.findIndex((l) => l.id === id);
  if (i < 0) return all;
  const rest = all.filter((l) => l.id !== id);
  const at = way === "top" ? rest.length : way === "bottom" ? 0 : clamp(i + (way === "up" ? 1 : -1), 0, rest.length);
  return [...rest.slice(0, at), all[i], ...rest.slice(at)];
}
const dark = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 140; };
export function ink(x: CanvasRenderingContext2D, s: Line) {
  x.strokeStyle = x.fillStyle = s.rub ? "#000" : s.c; x.lineWidth = s.rub ? s.w * 2.4 : s.w; x.lineCap = x.lineJoin = "round";
  const [a] = s.pts;
  if (s.pts.length < 3) { x.beginPath(); x.arc(a[0], a[1], x.lineWidth / 2, 0, Math.PI * 2); x.fill(); return; }
  x.beginPath(); x.moveTo(a[0], a[1]);
  for (let i = 1; i < s.pts.length - 1; i += 1) { const [p, q] = [s.pts[i], s.pts[i + 1]]; x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  x.stroke();
}
function thing(x: CanvasRenderingContext2D, t: Thing, pics: Map<string, CanvasImageSource>) {
  const [w, h] = sizeOf(t);
  x.save(); x.translate(t.x, t.y); x.rotate(t.r); x.scale(t.s, t.s);
  if (t.k === "shape") {
    const p = new Path2D(SHAPES[t.shape]?.d ?? SHAPES.dot.d);
    if (t.shape === "tape") x.globalAlpha = 0.78;
    x.fillStyle = t.c; x.fill(p);
  } else if (t.k === "words") {
    if (t.look === "card") { x.fillStyle = t.c; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 26); x.fill(); }
    x.font = css(t.font); x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
    t.text.split("\n").forEach((l, i, all) => {
      const y = (i - (all.length - 1) / 2) * 118 + 4;
      if (t.look === "edge") { x.lineWidth = 22; x.strokeStyle = dark(t.c) ? "#fffaf0" : "#1c0f1e"; x.strokeText(l, 0, y); }
      x.fillStyle = t.look === "card" ? (dark(t.c) ? "#fffaf0" : "#1c0f1e") : t.c; x.fillText(l, 0, y);
    });
  } else {
    const img = pics.get(t.src);
    if (t.look === "print") { x.fillStyle = "#fffdf6"; x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 24; x.shadowOffsetY = 8; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = "transparent"; }
    const y = t.look === "print" ? -30 : 0;
    if (t.look === "soft" || t.look === "round") { x.beginPath(); if (t.look === "round") x.arc(0, 0, w / 2, 0, Math.PI * 2); else x.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.12); x.clip(); }
    if (img) x.drawImage(img, -t.w / 2, y - t.h / 2, t.w, t.h);
    else { x.fillStyle = "rgba(120,130,170,.4)"; x.fillRect(-t.w / 2, y - t.h / 2, t.w, t.h); }
  }
  x.restore();
}
/** The whole page. Pen lines with rubbing-out over them go through a spare sheet, so the eraser takes ink off and never the photo under it. */
export function paintPage(x: CanvasRenderingContext2D, page: Page, pics: Map<string, CanvasImageSource>, spare: () => CanvasRenderingContext2D) {
  const far = page.paper.startsWith("place:") ? pics.get(page.paper) : null;
  x.fillStyle = page.paper.startsWith("#") ? page.paper : "#101a3c"; x.fillRect(0, 0, W, H);
  if (far) { const [w, h] = [(far as HTMLImageElement).width, (far as HTMLImageElement).height]; const k = Math.max(W / w, H / h); x.drawImage(far, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); }
  const rubs = page.all.some((l) => l.k === "line" && l.rub);
  for (let i = 0; i < page.all.length; i += 1) {
    const l = page.all[i];
    if (l.k !== "line") { thing(x, l, pics); continue; }
    if (!rubs) { ink(x, l); continue; }
    // This run of lines, and every rub that came after any of them.
    const y = spare();
    y.save(); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, y.canvas.width, y.canvas.height); y.restore();
    let run = true;
    let last = i;
    for (let j = i; j < page.all.length; j += 1) {
      const m = page.all[j];
      if (m.k !== "line") { run = false; continue; }
      if (run) last = j;
      if (!run && !m.rub) continue;
      y.globalCompositeOperation = m.rub ? "destination-out" : "source-over";
      ink(y, m);
    }
    y.globalCompositeOperation = "source-over";
    x.drawImage(y.canvas, 0, 0, W, H);
    i = last;
  }
}
/** What's on it, in words, so Tyrone knows what he's reading before he looks. */
export function told(page: Page): string {
  const words = page.all.flatMap((l) => (l.k === "words" && l.text.trim() ? [l.text.replace(/\s+/g, " ").trim()] : []));
  return words.length ? words.join(" / ").slice(0, 300) : "";
}

// ---- kept on this device, so closing it never costs anybody an hour's work ----
type Kept = { page: Page; files: [string, Blob][] };
const box = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("moon-sketch", 1); r.onupgradeneeded = () => r.result.createObjectStore("pad"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function keepPage(k: Kept): Promise<void> {
  try { const db = await box(); const t = db.transaction("pad", "readwrite"); t.objectStore("pad").put(k, "now"); t.oncomplete = () => db.close(); } catch { /* Private browsing: it lasts as long as the tab. */ }
}
export async function keptPage(): Promise<Kept | null> {
  try { const db = await box(); return await new Promise((ok) => { const r = db.transaction("pad").objectStore("pad").get("now"); r.onsuccess = () => { ok((r.result as Kept) ?? null); db.close(); }; r.onerror = () => ok(null); }); } catch { return null; }
}
