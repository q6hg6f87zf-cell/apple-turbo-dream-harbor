import { useEffect, useState, useSyncExternalStore } from "react";
import { BH, BW, MOST_PINS, type Board, type Photo, type Up } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import { getWall, mediaUrl, onBoard } from "./api";
import { snap } from "./bits";
import { loadFont } from "./collage";
import { tr } from "./lang";
import { comesFrom, FH, fontsOn, forget, FW, needs, paintWall, space } from "./wallpaint";

/** Every board looked at this visit, by whose it is, and whoever wants to know when one changes. */
const all = new Map<string, Wall>();
const ears = new Set<() => void>();
let turn = 0;
let me = "";
const tell = () => { turn += 1; ears.forEach((f) => f()); };
export async function fetchWall(who = ""): Promise<Wall | null | undefined> {
  const w = await getWall(who);
  if (w) { all.set(w.u, w); if (w.me) me = w.u; tell(); }
  return w;
}
const known = (who: string) => all.get(who || me);
export const putWall = (w: Wall) => { all.set(w.u, w); tell(); };
/** Somebody's board, fetched when it's asked for. Null if there's nobody there, "stuck" if it wouldn't come. */
export function useWall(who: string, on = true): Wall | null | "stuck" | undefined {
  useSyncExternalStore((f: () => void) => { ears.add(f); return () => ears.delete(f); }, () => turn, () => 0);
  const [miss, setMiss] = useState<null | "stuck" | undefined>(undefined);
  useEffect(() => { if (!on) return; let old = false; setMiss(undefined); void fetchWall(who).then((w) => !old && !w && setMiss(w === null ? null : "stuck")); return () => { old = true; }; }, [who, on]);
  return known(who) ?? miss;
}

// ---- the pictures a board needs ----
const art = new Map<string, Promise<CanvasImageSource | null>>();
const picture = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
/** He's photographed with room round him. A sticker's cut closer than that. */
function trim(i: HTMLImageElement): CanvasImageSource {
  const c = document.createElement("canvas"); const [w, h] = [i.naturalWidth, i.naturalHeight]; c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(i, 0, 0);
  const d = x.getImageData(0, 0, w, h).data; let [l, t, r, b] = [w, h, 0, 0];
  for (let y = 0; y < h; y += 2) for (let u = 0; u < w; u += 2) if (d[(y * w + u) * 4 + 3] > 90) { l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, y); b = Math.max(b, y); }
  if (r <= l || b <= t) return i;
  const o = document.createElement("canvas"); o.width = r - l + 4; o.height = b - t + 4; o.getContext("2d")!.drawImage(c, l - 2, t - 2, o.width, o.height, 0, 0, o.width, o.height); return o;
}
/** A board can have seventy photos on it. Nobody's phone needs all of them at full size at once. */
function lighter(i: HTMLImageElement): CanvasImageSource {
  const k = 900 / Math.max(i.naturalWidth, i.naturalHeight);
  if (k >= 1) return i;
  const c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height); return c;
}
const fetchArt = (w: Wall, n: string): Promise<CanvasImageSource | null> => {
  const key = n === "me" ? `me${JSON.stringify(w.mini)}` : n;
  let p = art.get(key);
  if (!p) { p = n === "me" ? snap(w.mini, "full", 640).then(picture).then((i) => i && trim(i)).catch(() => null) : n.startsWith("pic:") ? picture(mediaUrl(n.slice(4))).then((i) => i && lighter(i)) : picture(comesFrom(n)); art.set(key, p); void p.then((i) => { if (!i) art.delete(key); }); }
  return p;
};
const pools = new Map<string, Map<string, CanvasImageSource>>();
/** One set of pictures for each person, because "him" is somebody different on every board. */
export const poolOf = (w: Wall) => { const k = w.u + JSON.stringify(w.mini); let p = pools.get(k); if (!p) { p = new Map(); pools.set(k, p); } return p; };
const fonts = new Set<string>();
async function letters(b: Board, w: Wall): Promise<boolean> { const want = fontsOn(b, w.made).filter((f) => !fonts.has(f)); if (!want.length) return false; await Promise.race([Promise.all(want.map(loadFont)), new Promise((ok) => setTimeout(ok, 3000))]); want.forEach((f) => fonts.add(f)); forget(); return true; }
const wants = (up: Up[], w: Wall) => [...new Set(up.flatMap((p) => needs(p, w.made)))];
/** Fetches whatever's on it, and counts up each time something arrives so it can be painted again. Zero means don't paint yet. */
export function useArt(w: Wall | null, b: Board | null, more: string[] = []): number {
  const [n, setN] = useState(0);
  const list = w && b ? [...new Set([...wants(b.all, w), ...more])].join("|") : "";
  const type = w && b ? fontsOn(b, w.made).join("|") : "";
  useEffect(() => { if (!w || !b) return; let old = false; void letters(b, w).then(() => !old && setN((x) => x + 1)); return () => { old = true; }; }, [type, w?.u]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!w) return;
    let old = false;
    const pool = poolOf(w);
    for (const k of list.split("|").filter((s) => s && !pool.has(s))) void fetchArt(w, k).then((i) => { if (i) pool.set(k, i); if (!old && i) setN((x) => x + 1); });
    return () => { old = true; };
  }, [list, w?.u, w && JSON.stringify(w.mini)]); // eslint-disable-line react-hooks/exhaustive-deps
  return n;
}
/** The whole board on a canvas of its own, once everything on it has arrived. */
export async function boardPicture(w: Wall, b: Board, px: number, o: { stamps?: boolean } = {}): Promise<HTMLCanvasElement> {
  const pool = poolOf(w);
  await Promise.all([letters(b, w), ...wants(b.all, w).filter((n) => !pool.has(n)).map((n) => fetchArt(w, n).then((i) => i && pool.set(n, i)))]);
  const c = document.createElement("canvas"); c.width = px; c.height = Math.round((px * FH) / FW);
  paintWall(c.getContext("2d")!, { wall: w, board: b, pics: pool, say: tr, ...o });
  return c;
}
export const asBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.92));

// ---- putting something up from somewhere else on the site ----
export const nextId = (b: Board) => Math.max(0, ...b.all.map((u) => u.id)) + 1;
export async function saveBoard(w: Wall, b: Board): Promise<"ok" | "old" | "stuck"> {
  const r = await onBoard({ do: "save", board: b, rev: w.rev });
  if (!r.ok) return r.error === "old" ? "old" : "stuck";
  const now = all.get(w.u) ?? w;
  putWall({ ...now, board: b, rev: Number(r.rev), fresh: false });
  return "ok";
}
/** Pins one of their pictures up where there's room, from a chat, the Nightkiln or the sketch pad. */
export async function pinUp(p: { m: string; w: number; h: number; look?: Photo["look"]; cap?: string }): Promise<"ok" | "full" | "stuck"> {
  for (let i = 0; i < 2; i += 1) {
    const w = await fetchWall();
    if (!w) return "stuck";
    if (w.board.all.filter((u) => u.k !== "line").length >= MOST_PINS) return "full";
    const [x, y] = space(w.board.all, [400, 420]);
    const pin: Photo = { id: nextId(w.board), k: "pic", m: p.m, w: Math.min(1600, Math.max(40, Math.round(p.w))), h: Math.min(1600, Math.max(40, Math.round(p.h))), look: p.look ?? "print", cap: p.cap ?? "", x: Math.min(BW - 200, x), y: Math.min(BH - 200, y), s: 0.95, r: ((nextId(w.board) % 7) - 3) * 0.022 };
    const r = await saveBoard(w, { ...w.board, all: [...w.board.all, pin] });
    if (r !== "old") return r;
  }
  return "stuck";
}
/** Something on its way to Tyrone from another screen. He looks at it as soon as his chat opens. */
export const forTyrone: { pic: { blob: Blob; words: string } | null } = { pic: null };
/** Set when somebody asked for their board, or bought something for the house, from another screen, so the playground goes straight to it. */
export const door: { open: boolean; fit?: string; /** A path to draw with. */ land?: string } = { open: false };
