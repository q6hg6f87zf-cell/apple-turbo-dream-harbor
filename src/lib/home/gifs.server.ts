import { createHash } from "node:crypto";
import { isKlipy, readGif, type Pickable } from "./gifs";
import type { Lang } from "./settings";

/** KLIPY's library, asked from here so the key never leaves the server and nobody's name does either. */
const key = () => process.env.KLIPY_API_KEY?.trim() ?? "";
export const klipyOn = () => Boolean(key());
type Pic = { url: string; w: number; h: number; size: number; moving: boolean };
/** Their answer has every size and format in it, a few levels down. This gathers whatever looks like a picture, wherever it is. */
function pictures(v: unknown, out: Pic[] = [], kind = "", deep = 0): Pic[] {
  if (typeof v !== "object" || !v || deep > 6) return out;
  const o = v as Record<string, unknown>;
  if (typeof o.url === "string" && Number(o.width) > 0) out.push({ url: o.url, w: Number(o.width), h: Number(o.height), size: Number(o.size) || 0, moving: /gif|webp/i.test(kind) || /\.(gif|webp)$/i.test(o.url) });
  else for (const [k, x] of Object.entries(o)) pictures(x, out, k, deep + 1);
  return out;
}
/** Big enough to enjoy, small enough for a phone on one bar. */
const best = (all: Pic[]) => { const ok = all.filter((p) => p.moving && p.size < 1_600_000 && p.w >= 90).sort((a, b) => b.w - a.w || a.size - b.size); return ok.find((p) => p.w <= 340) ?? ok[ok.length - 1]; };
/** For the picker, where there can be a screenful at once: the biggest that's still tiny, or failing that the lightest there is. */
const tiny = (all: Pic[]) => { const ok = all.filter((p) => p.moving && p.w >= 80 && p.size > 0 && isKlipy(p.url)); return ok.filter((p) => p.size <= 160_000 && p.w <= 340).sort((a, b) => b.w - a.w || a.size - b.size)[0] ?? ok.sort((a, b) => a.size - b.size)[0]; };
const held = (all: Pic[]) => all.filter((p) => /\.(jpe?g|png)$/i.test(p.url) && p.w >= 80 && isKlipy(p.url)).sort((a, b) => Number(a.w < 180) - Number(b.w < 180) || a.w - b.w)[0];
export function readKlipy(v: unknown): Pickable[] {
  const d = (v as { data?: { data?: unknown } } | null)?.data?.data;
  return (Array.isArray(d) ? d : []).flatMap((x: Record<string, unknown>) => {
    if (x?.type === "ad") return [];
    const all = pictures(x);
    const p = best(all);
    const g = p && readGif({ src: p.url, w: p.w, h: p.h, title: x.title });
    const [light, still] = [tiny(all)?.url, held(all)?.url];
    return g ? [{ ...g, ...(light && { light }), ...(still && { still }) }] : [];
  });
}
export async function klipy(member: string, q: string, page: number, lang: Lang, send: typeof fetch = fetch): Promise<Pickable[]> {
  if (!klipyOn()) return [];
  const who = createHash("sha256").update(`gif:${member}`).digest("hex").slice(0, 24);
  const ask = new URLSearchParams({ page: String(page), per_page: "24", customer_id: who, rating: "g", locale: { en: "en_US", es: "es_MX", fr: "fr_CA" }[lang], ...(q && { q }) });
  try {
    const r = await send(`https://api.klipy.com/api/v1/${encodeURIComponent(key())}/gifs/${q ? "search" : "trending"}?${ask}`, { signal: AbortSignal.timeout(6000) });
    return r.ok ? readKlipy(await r.json()) : [];
  } catch {
    return [];
  }
}
