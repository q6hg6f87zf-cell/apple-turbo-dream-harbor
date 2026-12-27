import type { Between, Dot, Ink, Pet, Tie } from "../lib/home/shape";

/** People who don't exist, for the practice copy only, so the map can show what it does. The real site never loads them. */
const one = (u: string, name: string, lat: number, lon: number, where: string, ink: Ink, pet: Pet, w: number, ties: [number, number][] = [], owner = false) => ({ dot: { u, name, lat, lon, where, ink, pet, owner, me: false } satisfies Dot, w, with: ties });
export const MADE_UP: { dot: Dot; w: number; with: [number, number][] }[] = [
  one("practice_brent", "Brent (practice)", 53.9, -118.6, "Alberta, Canada", "gold", "bull-moose", 0.8, [], true),
  one("juniper", "Juniper", 35.1, -92.4, "Arkansas, United States", "rose", "alley-fox", 0.7, [[0, 0.9], [2, 0.5], [5, 0.3]]),
  one("tuck", "Tuck", 31.4, -98.9, "Texas, United States", "ivory", "porcupine", 0.35, [[0, 0.6], [6, 0.4]]),
  one("maple_jo", "Maple Jo", 44.1, -79.3, "Ontario, Canada", "lava", "lynx-kit", 0.55, [[0, 0.8], [1, 0.4]]),
  one("sol", "Sol", 34.2, -111.7, "Arizona, United States", "gold", "aurora-moth", 0, [[2, 0.5], [0, 0.3]]),
  one("wren", "Wren", 52.8, -1.6, "England, United Kingdom", "mint", "great-horned-owl", 0.45, [[0, 0.7], [7, 0.6]]),
  one("bayou", "Bayou", 30.7, -91.9, "Louisiana, United States", "ice", "creek-minnow", 0.2, [[1, 0.5]]),
  one("heather", "Heather", 56.9, -4.4, "Scotland, United Kingdom", "rose", "black-wolf", 0.1, [[0, 0.4]]),
  one("luz", "Luz", -22.4, -47.1, "Brazil", "mint", "antenna-wisp", 0.3, [[0, 0.5], [5, 0.2]]),
  one("kiri", "Kiri", -40.1, 175.8, "New Zealand", "ice", "little-moon", 0, [[0, 0.35]]),
  one("dusty", "Dusty", -26.4, 146.1, "Queensland, Australia", "lava", "alley-fox", 0.25, [[9, 0.6]]),
  one("prairie", "Prairie", 52.3, -106.4, "Saskatchewan, Canada", "ivory", "bull-moose", 0.6, [[0, 0.75], [3, 0.35]]),
  one("mags", "Mags", 53.3, -7.6, "Ireland", "gold", "porcupine", 0.15, [[5, 0.5]]),
  one("cove", "Cove", 45.1, -63.2, "Nova Scotia, Canada", "mint", "creek-minnow", 0.3, [[3, 0.45], [0, 0.25]]),
];
const some = (w: number): Between | null => (w ? { lives: Math.round(w * 22), last: new Date(Date.now() - 86_400_000 * 2).toISOString(), mentions: Math.round(w * 9), gifts: w > 0.6 ? 2 : 0, notes: Math.round(w * 3), fives: Math.round(w * 6) } : null);
const apart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => { const r = Math.PI / 180; return Math.round(6371 * Math.acos(Math.min(1, Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((a.lon - b.lon) * r)))); };
export function madeUpTie(who: string, you?: Dot): Tie | null {
  const i = MADE_UP.findIndex((m) => m.dot.u === who);
  if (i < 0) return { you: null, brent: null, same: [], km: null, both: MADE_UP.filter((m) => m.w > 0.4).slice(0, 5).map((m) => ({ u: m.dot.u, name: m.dot.name, pet: m.dot.pet })), unlinked: null };
  const m = MADE_UP[i];
  return {
    you: some(m.w), brent: some(m.with.find(([j]) => j === 0)?.[1] ?? 0), same: i % 3 === 0 ? ["Both on Fortnite"] : i % 3 === 1 ? ["The same critter follows you both home"] : [], km: you ? apart(you, m.dot) : null,
    both: MADE_UP.filter((x, j) => j !== i && x.w > 0.3 && (m.with.some(([k]) => k === j) || x.with.some(([k]) => k === i))).map((x) => ({ u: x.dot.u, name: x.dot.name, pet: x.dot.pet })), unlinked: null,
  };
}
