/**
 * The portrait engine, brought over from Tyrone's Studio: frame a photo, lift the person off the background, put them
 * behind glass inside a Moon Squad ring. All of it happens on the member's own device. Only the finished picture is sent.
 */
export type Ring = { id: string; name: string; /** Clear circle in the middle, as a percent of the side. */ open: number; /** How far out the lettering goes, same units. */ reach: number };
export const RINGS: Ring[] = [
  { id: "northern-lights", name: "Northern Lights", open: 31.2, reach: 43.5 },
  { id: "old-brass", name: "Old Brass", open: 31.2, reach: 43.5 },
  { id: "campfire", name: "Campfire", open: 31.2, reach: 43.5 },
  { id: "moonrise", name: "Moonrise", open: 31.2, reach: 43.5 },
  { id: "first-snow", name: "First Snow", open: 31.2, reach: 43.5 },
  { id: "harvest-moon", name: "Harvest Moon", open: 31, reach: 47 },
  { id: "ravens-midnight", name: "Raven's Midnight", open: 31, reach: 44.5 },
];
export const BACKDROPS: Record<string, { name: string; a: string; b: string; c: string; dot: string }> = {
  void: { name: "Night", a: "#05070d", b: "#0c1220", c: "#1a2740", dot: "#5ce1ff" },
  ember: { name: "Ember", a: "#140804", b: "#4a1a0c", c: "#c2571c", dot: "#ffd08a" },
  aurora: { name: "Aurora", a: "#04121e", b: "#07443f", c: "#19b57e", dot: "#c8ffe6" },
  violet: { name: "Violet", a: "#0d0526", b: "#38148a", c: "#8a4bf0", dot: "#e6d6ff" },
  rose: { name: "Rose", a: "#1f0418", b: "#8a1650", c: "#ff5a8a", dot: "#ffd9e6" },
  snow: { name: "Snow", a: "#33506e", b: "#86aecb", c: "#e9f5ff", dot: "#ffffff" },
};
export type Frame = { zoom: number; x: number; y: number; turn: number };
export type Shot = { photo: CanvasImageSource & { width: number; height: number }; cut: HTMLCanvasElement | null; frame: Frame; ring: Ring | null; art: HTMLImageElement | null; back: string; glass: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
export const START: Frame = { zoom: 1, x: 0, y: 0, turn: 0 };
/** Zoom 1 fills the opening. You can go out until the whole photo floats inside it, and in to four times. */
export const tame = (f: Frame, w: number, h: number): Frame => ({
  zoom: clamp(f.zoom, (0.6 * Math.min(w, h)) / Math.max(w, h), 4), x: clamp(f.x, -1.2, 1.2), y: clamp(f.y, -1.2, 1.2), turn: ((((f.turn + 180) % 360) + 360) % 360) - 180,
});
/** Snaps to straight when it's nearly straight. */
export const settle = (deg: number) => { const q = Math.round(deg / 90) * 90; return Math.abs(deg - q) < 4 ? q : deg; };

/** Radius of the opening, as a share of the side. Shrunk a little so TikTok's round crop never cuts the lettering. */
export const opening = (ring: Ring | null) => (ring ? ((ring.open + 0.6) / 100) * safe(ring) : 0.5);
const safe = (ring: Ring) => Math.min(1, 46 / Math.max(ring.open + 0.6, ring.reach));

export function draw(c: CanvasRenderingContext2D, size: number, s: Shot | { photo: null; ring: Ring | null; art: HTMLImageElement | null; back: string; glass: number }) {
  const mid = size / 2;
  const r = opening(s.ring) * size;
  const bg = BACKDROPS[s.back] ?? BACKDROPS.void;
  c.clearRect(0, 0, size, size);
  c.imageSmoothingQuality = "high";
  const g = c.createRadialGradient(mid, mid * 0.9, size * 0.04, mid, mid, size * (s.ring ? 0.56 : 0.72));
  g.addColorStop(0, bg.c);
  g.addColorStop(0.5, bg.b);
  g.addColorStop(1, bg.a);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  c.save();
  c.globalAlpha = 0.5;
  c.fillStyle = bg.dot;
  for (let i = 0; i < 60; i += 1) {
    const a = i * 2.39996;
    const d = Math.sqrt((i + 0.5) / 60) * 0.66 * size;
    c.beginPath();
    c.arc(mid + Math.cos(a) * d, mid + Math.sin(a) * d, (i % 5 ? 0.0011 : 0.0024) * size, 0, 7);
    c.fill();
  }
  c.restore();
  if (s.photo) {
    const k = Math.max((2 * r) / s.photo.width, (2 * r) / s.photo.height) * s.frame.zoom;
    const w = s.photo.width * k;
    const h = s.photo.height * k;
    c.save();
    c.beginPath();
    c.arc(mid, mid, r, 0, 7);
    c.clip();
    c.translate(mid + s.frame.x * r, mid + s.frame.y * r);
    c.rotate((s.frame.turn * Math.PI) / 180);
    c.drawImage(s.cut ?? s.photo, -w / 2, -h / 2, w, h);
    c.restore();
  }
  dome(c, mid, r, s.glass);
  if (s.ring && s.art) {
    const side = size * safe(s.ring);
    c.drawImage(s.art, mid - side / 2, mid - side / 2, side, side);
  }
}
/** The glass: a bright rim, a soft light up left, a warm bounce below. */
function dome(c: CanvasRenderingContext2D, m: number, r: number, k: number) {
  if (k < 0.02) return;
  const fill = (g: CanvasGradient) => { c.fillStyle = g; c.fillRect(m - r, m - r, r * 2, r * 2); };
  c.save();
  c.beginPath();
  c.arc(m, m, r, 0, 7);
  c.clip();
  let g = c.createRadialGradient(m, m, r * 0.62, m, m, r);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${0.5 * k})`);
  fill(g);
  g = c.createRadialGradient(m - r * 0.3, m - r * 0.36, 0, m - r * 0.1, m - r * 0.1, r * 0.85);
  g.addColorStop(0, `rgba(255,255,255,${0.34 * k})`);
  g.addColorStop(0.35, `rgba(255,255,255,${0.09 * k})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  fill(g);
  g = c.createLinearGradient(0, m + r * 0.45, 0, m + r);
  g.addColorStop(0, "rgba(255,226,180,0)");
  g.addColorStop(1, `rgba(255,226,180,${0.24 * k})`);
  fill(g);
  c.globalCompositeOperation = "screen";
  c.lineCap = "round";
  for (const [w, a, from, to] of [[0.035, 0.46, 1.08, 1.42], [0.012, 0.32, 1.5, 1.56]]) {
    c.lineWidth = r * w;
    c.strokeStyle = `rgba(255,255,255,${a * k})`;
    c.beginPath();
    c.arc(m, m, r * 0.86, Math.PI * from, Math.PI * to);
    c.stroke();
  }
  c.restore();
}

/** Reads a photo the right way up, and no bigger than we need. */
export async function openPhoto(file: File) {
  if (file.size > 40e6) throw new Error("big");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function openArt(id: string) {
  const img = new Image();
  img.src = `/rings/${id}.webp`;
  await img.decode();
  return img;
}

// ---- lifting somebody off the background ----
const VISION = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0";
const MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite";
type Mask = { width: number; height: number; getAsFloat32Array(): Float32Array };
type Cutter = { segment(i: HTMLCanvasElement): { confidenceMasks?: Mask[]; close?(): void } };
let cutter: Promise<Cutter> | null = null;
const soon = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("slow")), ms))]);
async function loadCutter(): Promise<Cutter> {
  const v = await import(/* @vite-ignore */ `${VISION}/vision_bundle.mjs`);
  const files = await v.FilesetResolver.forVisionTasks(`${VISION}/wasm`);
  const make = (delegate: string) => v.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "IMAGE", outputCategoryMask: false, outputConfidenceMasks: true });
  return make("GPU").catch(() => make("CPU"));
}
/** The photo never leaves the device for this: a small free Google model is downloaded and runs here. Null if it can't find a person. */
export async function cutOut(photo: HTMLCanvasElement): Promise<HTMLCanvasElement | null> {
  cutter ??= loadCutter();
  cutter.catch(() => { cutter = null; });
  const tool = await soon(cutter, 25_000);
  const k = Math.min(1, 1024 / Math.max(photo.width, photo.height));
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(photo.width * k));
  small.height = Math.max(1, Math.round(photo.height * k));
  small.getContext("2d")!.drawImage(photo, 0, 0, small.width, small.height);
  const got = tool.segment(small);
  const mask = got.confidenceMasks?.[got.confidenceMasks.length > 1 ? 1 : 0];
  if (!mask) return null;
  const v = Float32Array.from(mask.getAsFloat32Array());
  const { width, height } = mask;
  got.close?.();
  let on = 0;
  let sure = 0;
  for (const x of v) { if (x >= 0.5) on += 1; if (x < 0.15 || x > 0.85) sure += 1; }
  if (on / v.length < 0.05 || on / v.length > 0.97 || sure / v.length < 0.6) return null;
  const m = document.createElement("canvas");
  m.width = width;
  m.height = height;
  const mc = m.getContext("2d")!;
  const px = mc.createImageData(width, height);
  v.forEach((x, i) => { px.data[i * 4 + 3] = Math.round(clamp((x - 0.38) / 0.5, 0, 1) * 255); });
  mc.putImageData(px, 0, 0);
  const out = document.createElement("canvas");
  out.width = photo.width;
  out.height = photo.height;
  const c = out.getContext("2d")!;
  c.filter = `blur(${Math.max(1.5, Math.min(photo.width, photo.height) / 360).toFixed(1)}px)`;
  c.drawImage(m, 0, 0, out.width, out.height);
  c.filter = "none";
  c.globalCompositeOperation = "source-in";
  c.drawImage(photo, 0, 0);
  return out;
}

/** The finished picture, ready to keep. Safari can't write WebP, so it may come back as a JPEG. */
export function finish(s: Shot, size: number, type = "image/webp", q = 0.86) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size, s);
  if (type === "image/png") return c.toDataURL(type);
  const url = c.toDataURL(type, q);
  return url.startsWith(`data:${type}`) ? url : c.toDataURL("image/jpeg", q);
}
