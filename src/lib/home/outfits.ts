import { inSlot, item, MINI_SLOTS, owns, type MiniSlot, type Stats } from "./goods";
import { MOST_SUITS, ROAD, SUITS } from "./journey";
import type { Kit, Mini } from "./shape";

/**
 * Whole looks for Georgie, kept by name: everything he's got on, his colours, and his pack the way it was painted.
 * They're private, so they live with somebody's settings and never on their page. Putting one on goes through the same check as
 * any other change of clothes, so an outfit can't hold anything that isn't theirs to wear.
 */
export type Fit = { id: string; name: string; mini: Record<Tint | MiniSlot, string>; kit: Omit<Kit, "lv"> };
/** The same four as TINTS in shape.ts, which can't be brought in here: it reads settings, and settings read this. */
const COLOURED = ["paint", "trim", "metal", "glow"] as const;
type Tint = (typeof COLOURED)[number];
export const MOST_FITS = 8;
export const FIT_NAME = 20;

const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "");
export const fitName = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, FIT_NAME).trim(); // eslint-disable-line no-control-regex
export function readFits(v: unknown): Fit[] {
  const out: Fit[] = [];
  for (const raw of Array.isArray(v) ? v : []) {
    const f = obj(raw);
    const m = obj(f.mini);
    const k = obj(f.kit);
    const id = String(f.id ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 12);
    const mini = Object.fromEntries([...COLOURED.map((t) => [t, hex(m[t])]), ...MINI_SLOTS.map((s) => [s, inSlot(s).some((g) => g.id === `${s}:${m[s]}`) ? String(m[s]) : ""])]) as Fit["mini"];
    const kit = { pack: inSlot("pack").some((g) => g.id === `pack:${k.pack}`) ? String(k.pack) : "", main: hex(k.main), flap: hex(k.flap), patch: ROAD.includes(String(k.patch)) ? String(k.patch) : "", home: k.home === true };
    // Half an outfit isn't one. Better to lose it than to have him go out in somebody's guess.
    if (!id || out.some((x) => x.id === id) || Object.values(mini).some((x) => !x) || !kit.pack || !kit.main || !kit.flap) continue;
    out.push({ id, name: fitName(f.name) || "Outfit", mini, kit });
    if (out.length === MOST_FITS) break;
  }
  return out;
}
/** Everything about him that belongs to an outfit, and nothing that doesn't. */
export const fitOf = (mini: Mini, kit: Kit): Pick<Fit, "mini" | "kit"> => ({ mini: Object.fromEntries([...COLOURED, ...MINI_SLOTS].map((k) => [k, mini[k]])) as Fit["mini"], kit: { pack: kit.pack, main: kit.main, flap: kit.flap, patch: kit.patch, home: kit.home } });
/** Is that what he's wearing? */
export const wears = (f: Pick<Fit, "mini" | "kit">, mini: Mini, kit: Kit) => { const now = fitOf(mini, kit); return Object.entries(f.mini).every(([k, v]) => now.mini[k as MiniSlot] === v) && f.kit.pack === now.kit.pack && f.kit.main === now.kit.main && f.kit.flap === now.kit.flap && f.kit.patch === now.kit.patch && f.kit.home === now.kit.home; };

/**
 * Dressed for wherever he's going, out of what's already his. Anything he's got on that suits it stays on, and the rest is added one
 * to a slot until there's as much as can help. Nothing else about him changes.
 */
export function dressFor(place: string, mini: Mini, stats: Stats): { mini: Mini; on: string[]; added: string[] } {
  const part = (id: string) => id.split(":") as [MiniSlot, string];
  const all = SUITS[place] ?? [];
  const on = all.filter((id) => { const [s, k] = part(id); return mini[s] === k; }).slice(0, MOST_SUITS);
  const taken = new Set(all.filter((id) => { const [s, k] = part(id); return mini[s] === k; }).map((id) => part(id)[0]));
  const added: string[] = [];
  const next = { ...mini };
  for (const id of all) {
    const [s, k] = part(id);
    if (on.length + added.length >= MOST_SUITS) break;
    if (taken.has(s) || !item(id) || !owns(id, stats)) continue;
    taken.add(s);
    next[s] = k;
    added.push(id);
  }
  return { mini: next, on, added };
}
