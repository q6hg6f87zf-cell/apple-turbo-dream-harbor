import type { Ring } from "../lib/home/rings";
import { ringFile } from "./api";

/**
 * The portrait engine, brought over from Tyrone's Studio: frame a photo, lift the person off the background, put them
 * behind glass inside a Moon Squad ring. All of it happens on the member's own device. Only the finished picture is sent.
 */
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
/** Everything that sits around the photo, before there is one. */
type Empty = Omit<Shot, "photo" | "cut" | "frame"> & { photo: null };

/** A backdrop out of one colour, such as Georgie's paint: deep at the edges, bright behind the head. */
export function backdropOf(back: string): { a: string; b: string; c: string; dot: string } {
  if (!/^#[0-9a-f]{6}$/i.test(back)) return BACKDROPS[back] ?? BACKDROPS.void;
  const n = parseInt(back.slice(1), 16);
  const mix = (k: number, w: number) => `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k + 255 * w)).join(" ")})`;
  return { a: mix(0.1, 0), b: mix(0.42, 0), c: mix(0.9, 0.08), dot: mix(0.4, 0.6) };
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
export const START: Frame = { zoom: 1, x: 0, y: 0, turn: 0 };
/** Zoom 1 fills the opening. You can go out until the whole photo floats inside it, and in to four times. */
export const tame = (f: Frame, w: number, h: number): Frame => ({
  zoom: clamp(f.zoom, (0.6 * Math.min(w, h)) / Math.max(w, h), 4), x: clamp(f.x, -1.2, 1.2), y: clamp(f.y, -1.2, 1.2), turn: ((((f.turn + 180) % 360) + 360) % 360) - 180,
});
/** Snaps to straight when it's nearly straight. */
export const settle = (deg: number) => { const q = Math.round(deg / 90) * 90; return Math.abs(deg - q) < 4 ? q : deg; };

/** Radius of the opening, as a share of the side. There's a little air around the ring so TikTok's round crop never cuts the lettering. */
export const opening = (ring: Ring | null) => (ring ? ((ring.open + 0.6) / 100) * safe(ring) : 0.5);
const safe = (ring: Ring) => Math.min(1, 46 / Math.max(ring.open + 0.6, ring.reach));

/** `side` is how many pixels wide the ring is drawn. Left out, it fits the picture. */
export function draw(c: CanvasRenderingContext2D, size: number, s: Shot | Empty, side = s.ring ? size * safe(s.ring) : size) {
  const mid = size / 2;
  const r = s.ring ? ((s.ring.open + 0.6) / 100) * side : size / 2;
  const bg = backdropOf(s.back);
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
    // At its own size it's copied dot for dot, with no smoothing to soften it.
    c.imageSmoothingEnabled = side !== s.art.naturalWidth;
    c.drawImage(s.art, mid - side / 2, mid - side / 2, side, side);
    c.imageSmoothingEnabled = true;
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
export async function openArt(ring: Ring) {
  const url = URL.createObjectURL(await ringFile(ring));
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
/** How big to make the picture so the ring is never resized: its own width, plus room for TikTok's round crop where a phone can hold it. */
export function fullSize(ring: Ring | null) {
  if (!ring) return 1440;
  const roomy = Math.ceil(ring.side / safe(ring));
  const n = roomy <= 4096 ? roomy : ring.side;
  return n + ((n - ring.side) % 2); // Even gaps, so the ring lands exactly on the grid.
}
/** The finished picture at full quality, as a PNG. The ring in it is the ring Brent uploaded, untouched. */
export function finishFull(s: Shot): Promise<Blob> {
  const c = document.createElement("canvas");
  const size = fullSize(s.ring);
  c.width = c.height = size;
  draw(c.getContext("2d")!, size, s, s.ring ? s.ring.side : undefined);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("blank"))), "image/png"));
}
/** Hands somebody a file. On a phone that's the share sheet, which has Save Image in it. */
export async function giveFile(blob: Blob, name: string): Promise<"shared" | "saved" | ""> {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "";
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return "saved";
}
/** Reads a ring Brent picked: is it square, is the middle see-through, and how big is the hole? */
export async function measure(file: File): Promise<{ side: number; open: number; reach: number; thumb: string; img: HTMLImageElement } | "type" | "square" | "small" | "large" | "solid"> {
  if (!["image/png", "image/webp"].includes(file.type)) return "type";
  if (file.size > 40 * 1024 * 1024) return "large";
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try { await img.decode(); } catch { return "type"; }
  const side = img.naturalWidth;
  if (side !== img.naturalHeight) return "square";
  if (side < 512) return "small";
  if (side > 4096) return "large";
  const N = 512;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, N, N);
  const px = x.getImageData(0, 0, N, N).data;
  const solid = (a: number, r: number) => px[(Math.min(N - 1, Math.max(0, Math.round(N / 2 + Math.sin(a) * r))) * N + Math.min(N - 1, Math.max(0, Math.round(N / 2 + Math.cos(a) * r)))) * 4 + 3] > 127;
  const [hole, edge]: number[][] = [[], []];
  for (let i = 0; i < 360; i += 1) {
    const a = (i * Math.PI) / 180;
    let r = 0;
    while (r < N / 2 && !solid(a, r)) r += 0.5;
    hole.push(r);
    let e = N / 2;
    while (e > r && !solid(a, e - 1)) e -= 0.5;
    edge.push(e);
  }
  hole.sort((a, b) => a - b);
  // The nearest art to the middle, ignoring a stray sparkle or two.
  const open = (hole[11] / N) * 100;
  if (open < 8 || open > 49) return "solid";
  const t = document.createElement("canvas");
  t.width = t.height = 256;
  const tx = t.getContext("2d")!;
  tx.imageSmoothingQuality = "high";
  tx.drawImage(c, 0, 0, 256, 256);
  const webp = t.toDataURL("image/webp", 0.86);
  const thumb = webp.startsWith("data:image/webp") ? webp : t.toDataURL("image/png");
  return { side, open: Math.round(open * 100) / 100, reach: Math.round((Math.max(...edge) / N) * 10000) / 100, thumb, img };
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

/** The small copy the site shows next to your name. Safari can't write WebP, so it may come back as a JPEG. */
export function finish(s: Shot, size = 720) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size, s);
  for (const q of [0.92, 0.84, 0.74]) {
    const webp = c.toDataURL("image/webp", q);
    const url = webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/jpeg", q);
    if (url.length < 520_000) return url;
  }
  return c.toDataURL("image/jpeg", 0.6);
}
