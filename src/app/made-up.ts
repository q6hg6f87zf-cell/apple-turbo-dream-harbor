import { HABIT_IDS, type Quirk } from "../lib/home/habits";
import { FLOWERS, TREES, type Shown } from "../lib/home/garden";
import { EMPTY_MINI, type Between, type Dot, type Flair, type Ink, type Mini, type Tie } from "../lib/home/shape";

/** People who don't exist, for the practice copy only, so the map can show what it does. The real site never loads them. */
const one = (u: string, name: string, lat: number, lon: number, where: string, ink: Ink, mini: Partial<Mini>, w: number, ties: [number, number][] = [], owner = false) => ({ dot: { u, name, lat, lon, where, area: where.split(", ").at(-2) ?? where, pinned: u === "juniper" || u === "wren", ink, mini: { ...EMPTY_MINI, ...mini }, owner, me: false } satisfies Dot, w, with: ties });
export const MADE_UP: { dot: Dot; w: number; with: [number, number][] }[] = [
  one("practice_brent", "Brent (practice)", 53.9, -118.6, "Alberta, Canada", "gold", { paint: "#3a2a20", trim: "#ffb52e", glow: "#5cff9a", finish: "obsidian", hat: "cowboy", back: "guitar" }, 0.8, [], true),
  one("juniper", "Juniper", 35.1, -92.4, "Arkansas, United States", "rose", { paint: "#ff7ab8", trim: "#ffffff", glow: "#ffd23f", hat: "party", eyes: "happy" }, 0.7, [[0, 0.9], [2, 0.5], [5, 0.3]]),
  one("tuck", "Tuck", 31.4, -98.9, "Texas, United States", "ivory", { paint: "#c98a4a", trim: "#2a6a8a", glow: "#ffb03a", hat: "cowboy", eyes: "sleepy" }, 0.35, [[0, 0.6], [6, 0.4]]),
  one("maple_jo", "Maple Jo", 44.1, -79.3, "Ontario, Canada", "lava", { paint: "#e03a2a", trim: "#ffffff", glow: "#ffffff", hat: "toque", finish: "stripes" }, 0.55, [[0, 0.8], [1, 0.4]]),
  one("sol", "Sol", 34.2, -111.7, "Arizona, United States", "gold", { paint: "#ffb52e", trim: "#e8541c", glow: "#ffe08a", top: "flame", finish: "pearl" }, 0, [[2, 0.5], [0, 0.3]]),
  one("wren", "Wren", 52.8, -1.6, "England, United Kingdom", "mint", { paint: "#2ad0a0", trim: "#ffe08a", glow: "#7dffd0", back: "moth", eyes: "stars" }, 0.45, [[0, 0.7], [7, 0.6]]),
  one("bayou", "Bayou", 30.7, -91.9, "Louisiana, United States", "ice", { paint: "#3a86ff", trim: "#ffd23f", glow: "#7fdcff", hat: "propeller" }, 0.2, [[1, 0.5]]),
  one("heather", "Heather", 56.9, -4.4, "Scotland, United Kingdom", "rose", { paint: "#8a4bf0", trim: "#5cffb0", glow: "#e0b0ff", hat: "wizard", finish: "stars" }, 0.1, [[0, 0.4]]),
  one("luz", "Luz", -22.4, -47.1, "Brazil", "mint", { paint: "#1fbf5a", trim: "#ffe03a", glow: "#ffe03a", back: "cape", eyes: "wink" }, 0.3, [[0, 0.5], [5, 0.2]]),
  one("kiri", "Kiri", -40.1, 175.8, "New Zealand", "ice", { paint: "#bfefff", trim: "#3a86ff", glow: "#7fdcff", finish: "ice", hat: "halo" }, 0, [[0, 0.35]]),
  one("dusty", "Dusty", -26.4, 146.1, "Queensland, Australia", "lava", { paint: "#b04a1c", trim: "#ffd23f", glow: "#ff8a2a", finish: "camo", hat: "fox" }, 0.25, [[9, 0.6]]),
  one("prairie", "Prairie", 52.3, -106.4, "Saskatchewan, Canada", "ivory", { paint: "#5f8a3a", trim: "#f0d8a0", glow: "#c8ff5a", hat: "antlers", finish: "matte" }, 0.6, [[0, 0.75], [3, 0.35]]),
  one("mags", "Mags", 53.3, -7.6, "Ireland", "gold", { paint: "#0f9a58", trim: "#ffb52e", glow: "#8dffcf", hat: "tophat", top: "heart" }, 0.15, [[5, 0.5]]),
  one("cove", "Cove", 45.1, -63.2, "Nova Scotia, Canada", "mint", { paint: "#2352e0", trim: "#ff5a70", glow: "#ff8ab4", hat: "phones", finish: "carbon" }, 0.3, [[3, 0.45], [0, 0.25]]),
];
/** Pages dressed with things from the shop, so there's something to look at. */
export const DRESSED: Record<string, Partial<Flair>> = { practice_brent: { panel: "brass", fx: "aurora", plate: "gold", perch: "antlers" }, juniper: { panel: "opal", fx: "jellies", plate: "opal", perch: "moons" }, tuck: { panel: "cedar", fx: "fireflies", plate: "pines", perch: "c-porch-cat" }, maple_jo: { panel: "plaid", fx: "leaves", plate: "plaid", perch: "toque" }, wren: { panel: "deep", fx: "moths", plate: "aurora", perch: "c-aurora-moth" }, bayou: { panel: "wires", fx: "rain", plate: "river", perch: "dish" }, prairie: { panel: "birch", fx: "snow", plate: "birch", perch: "c-snowy-owl" }, kiri: { panel: "ice", fx: "snow", plate: "stars" }, dusty: { panel: "quilt", fx: "embers", plate: "ember", perch: "flies" } };
for (const m of MADE_UP) { const f = DRESSED[m.dot.u]; if (f?.perch) m.dot.mini.perch = f.perch; if (f?.plate) m.dot.mini.plate = f.plate; }
const some = (w: number): Between | null => (w ? { lives: Math.round(w * 22), last: new Date(Date.now() - 86_400_000 * 2).toISOString(), mentions: Math.round(w * 9), gifts: w > 0.6 ? 2 : 0, notes: Math.round(w * 3), fives: Math.round(w * 6) } : null);
const apart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => { const r = Math.PI / 180; return Math.round(6371 * Math.acos(Math.min(1, Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((a.lon - b.lon) * r)))); };
export function madeUpTie(who: string, you?: Dot): Tie | null {
  const i = MADE_UP.findIndex((m) => m.dot.u === who);
  if (i < 0) return { you: null, brent: null, same: [], km: null, both: MADE_UP.filter((m) => m.w > 0.4).slice(0, 5).map((m) => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini })), unlinked: null };
  const m = MADE_UP[i];
  return {
    you: some(m.w), brent: some(m.with.find(([j]) => j === 0)?.[1] ?? 0), same: i % 3 === 0 ? ["Both on Fortnite"] : i % 3 === 1 ? ["The same critter follows you both home"] : [], km: you?.pinned && m.dot.pinned ? apart(you, m.dot) : null,
    both: MADE_UP.filter((x, j) => j !== i && x.w > 0.3 && (m.with.some(([k]) => k === j) || x.with.some(([k]) => k === i))).map((x) => ({ u: x.dot.u, name: x.dot.name, mini: x.dot.mini })), unlinked: null,
  };
}
/** A few habits each, so nobody on the practice site acts the same. */
export const quirksOf = (u: string): Quirk[] => { const i = Math.max(0, MADE_UP.findIndex((m) => m.dot.u === u)); return [0, 5, 9].map((n, j): Quirk => { const id = HABIT_IDS[(i * 5 + n) % HABIT_IDS.length]; return { id, k: ((i + j) % 3) as 0 | 1 | 2, ...(id === "copycat" ? { pal: ["alley-fox", "bumblebee", "bull-moose"][i % 3] } : {}) }; }); };
/** Something growing behind each of them. */
export const sample = (seed: number): Shown => ({ beds: Array.from({ length: 5 + (seed % 5) }, (_, i) => { const k = FLOWERS[(seed * 5 + i * 3) % FLOWERS.length].id; return (seed + i) % 6 === 5 ? null : { k, s: seed * 11 + i, age: (seed + i) % 5 === 1 ? 0.5 : 1, bloom: (seed + i) % 5 !== 1, wet: i % 4 !== 2, ready: false, left: 0, dry: 0 }; }), trees: Array.from({ length: 8 }, (_, i) => { const k = TREES[(seed * 3 + i) % 8].id; return (seed + i) % 3 === 2 ? null : { k, s: seed * 7 + i, age: (seed + i) % 4 === 1 ? 0.45 : 1, bloom: (seed + i) % 4 !== 1, wet: true, ready: false, left: 0, dry: 0 }; }), vase: [FLOWERS[seed % 14].id, FLOWERS[(seed + 4) % 14].id, FLOWERS[(seed + 9) % 14].id], dry: 2 });
