import { HERE_KINDS, topHere, type HereDay, type HereKind } from "../lib/home/diary";

/**
 * What's happened to him on this phone, a day at a time: put on the ceiling, shaken up, knocked for. It's for the edge of his
 * diary page, it's kept on this phone, and it never goes anywhere else.
 */
const KEY = "georgie-here";
const two = (n: number) => String(n).padStart(2, "0");
export const dayHere = (at = new Date()) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
const read = (): Record<string, HereDay> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as Record<string, HereDay>) : {}; } catch { return {}; } };
let last = "";
let lastAt = 0;
export function happened(k: HereKind) {
  // Once a minute is plenty for any one thing. He isn't keeping score.
  const now = Date.now();
  if (k === last && now - lastAt < 60_000) return;
  [last, lastAt] = [k, now];
  try {
    const all = read();
    const day = dayHere();
    all[day] = { ...all[day], [k]: (all[day]?.[k] ?? 0) + 1 };
    for (const old of Object.keys(all).sort().slice(0, -45)) delete all[old];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* It just won't be in the picture. */ }
}
export const thatDay = (day: string): HereKind | null => { const h = read()[day]; return h && HERE_KINDS.some((k) => h[k]) ? topHere(h) : null; };
