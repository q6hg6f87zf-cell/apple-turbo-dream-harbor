import { PARTS, readMemo, writeMemo, type Memory, type Part } from "./docs";

/**
 * memory.md, kept small enough to send with every message. About 2,000 tokens is about 6,400 characters.
 * Nothing here changes who may hear a line: a line keeps its heading and its "(just us)" mark.
 */
export const MEMORY_BUDGET = 6_400; // about 2,000 tokens: English runs about 3.2 characters a token here
/** Lower goes first when the page has to shrink. The basics come from joining and are never dropped. */
const PRIORITY: Record<Part, number> = { basics: 9, likes: 3, lore: 2, fire: 1, us: 1 };

const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (s: string) => new Set(flat(s).split(" ").filter((w) => w.length > 2));
const numbers = (s: string) => (s.match(/\p{N}+(?:[.,:/-]\p{N}+)*/gu) ?? []).join(",");
const NEGATIVE = /(?:^|\s)(?:not|no|never|don t|doesn t|isn t|can t|cannot|won t|didn t|doesnt|dont|no longer|hate|hates|dislikes)(?:\s|$)/g;
const negatives = (s: string) => (flat(s).match(NEGATIVE) ?? []).map((x) => x.trim()).join(",");

/** Two lines that say the same thing: one contains the other, or most of their words are shared. */
export function alike(a: string, b: string): boolean {
  const [x, y] = [flat(a), flat(b)];
  if (!x || !y) return false;
  // Different numbers mean different facts ("March 4" and "March 9"), so those are never merged.
  if (numbers(a) !== numbers(b)) return false;
  if (x === y) return true;
  if (negatives(a) !== negatives(b)) return false;
  if (Math.min(x.length, y.length) > 7 && (( " " + x + " ").includes(" " + y + " ") || (" " + y + " ").includes(" " + x + " "))) return true;
  const [wx, wy] = [words(a), words(b)];
  if (wx.size < 3 || wy.size < 3) return false;
  const shared = [...wx].filter((w) => wy.has(w)).length;
  // Require a strong overlap of both lines, so a short line doesn't swallow a much longer, different one.
  return shared / Math.min(wx.size, wy.size) >= 0.8 && shared / Math.max(wx.size, wy.size) >= 0.6;
}

/** Drops repeats, keeping the longer telling of each. The basics, and lines under different headings or one private and one not, are never merged. */
export function dedupeMemory(m: Memory): Memory {
  for (const { id } of PARTS) {
    if (id === "basics") continue;
    const out: Memory[Part] = [];
    for (const line of m[id]) {
      const at = out.findIndex((o) => o.quiet === line.quiet && alike(o.text, line.text));
      if (at < 0) out.push(line);
      else if (line.text.length > out[at].text.length) out[at] = line;
    }
    m[id] = out;
  }
  return m;
}

/**
 * Brings memory.md under the budget: repeats first, then the oldest line of the lowest-priority heading, until it fits.
 * Returns the page as it was when nothing needs to change.
 */
export function pruneMemory(md: string, budget = MEMORY_BUDGET): string {
  const m = readMemo(md);
  const before = PARTS.reduce((n, p) => n + m[p.id].length, 0);
  dedupeMemory(m);
  const after = PARTS.reduce((n, p) => n + m[p.id].length, 0);
  if (before === after && md.length <= budget) return md;
  let out = writeMemo(m);
  while (out.length > budget) {
    // The oldest line of the lowest priority. Just between us and Campfire notes are one level: their first lines are the oldest.
    let best: Part | null = null;
    for (const { id } of PARTS) {
      if (id === "basics" || !m[id].length) continue;
      if (best === null || PRIORITY[id] < PRIORITY[best] || (PRIORITY[id] === PRIORITY[best] && m[id].length > m[best].length)) best = id;
    }
    if (best === null) break;
    m[best].shift(); // lines are kept oldest first, so the first is the oldest
    out = writeMemo(m);
  }
  return out;
}
