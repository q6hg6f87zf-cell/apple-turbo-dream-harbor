import { fromDoor, readMemo, tidyLine, writeMemo, type Memo, type Part } from "./docs";

/**
 * memory.md as a book you turn the pages of. Two sides, what he may say at the campfire and what stays between the two of
 * you, and the same four headings on both. A heading takes as many pages as it needs and always has one.
 */
export const SIDES = ["open", "quiet"] as const;
export const TABS = ["basics", "likes", "lore", "notes"] as const;
export type Side = (typeof SIDES)[number];
export type Tab = (typeof TABS)[number];
export type Line = { side: Side; tab: Tab; text: string };
export type Leaf = { side: Side; tab: Tab; /** Which page of its heading, from 1. */ n: number; of: number; lines: Line[] };
/** One thing done to one line. `was` alone rubs it out, `now` alone writes it, and both change it or move it. */
export type Edit = { was?: Line; now?: Line; /** Where it goes back to, when it's being undone. */ at?: number };

/** Notes are "Campfire notes" on one side and "Just between us" on the other, so moving one across changes who may hear it. */
const partOf = (side: Side, tab: Tab): Part => (tab !== "notes" ? tab : side === "open" ? "fire" : "us");
/** A campfire note marked "(just us)" is private, so it's read on the private side. */
const under = (side: Side, tab: Tab): Part[] => (tab !== "notes" ? [tab] : side === "open" ? ["fire"] : ["us", "fire"]);

/** Every line, in the order the pages come. */
export function linesOf(md: string): Line[] {
  const m = readMemo(md);
  return SIDES.flatMap((side) => TABS.flatMap((tab) => under(side, tab).flatMap((p) => m[p].filter((x) => x.quiet === (side === "quiet")).map((x) => ({ side, tab, text: x.text })))));
}
export const sameLine = (a: Line, b: Line) => a.side === b.side && a.tab === b.tab && a.text === b.text;

/** Where a line really ends up. "(just us)" at the end always means it, and the basics that come from joining can't be written by hand. */
function settle(l: Line): Line | null {
  const { text, quiet } = tidyLine(l.text);
  return text ? { side: quiet ? "quiet" : l.side, tab: l.tab === "basics" && fromDoor(text) ? "notes" : l.tab, text } : null;
}
/** Does one thing to one line and leaves the rest of the page alone. `back` undoes it. */
export function amend(md: string, e: Edit): { md: string; /** The line as it was kept. */ now: Line | null; back: Edit | null } {
  const m = readMemo(md);
  const same = { md, now: null, back: null };
  let from: [Part, number] | null = null;
  const was = e.was;
  if (was) {
    for (const p of under(was.side, was.tab)) {
      const i = m[p].findIndex((x) => x.text === was.text && x.quiet === (was.side === "quiet"));
      if (i >= 0) { from = [p, i]; break; }
    }
    // Tyrone got there first and it's gone, or it isn't one to change here.
    if ((!from && !e.now) || (was.tab === "basics" && fromDoor(was.text))) return same;
  }
  const now = e.now ? settle(e.now) : null;
  if (e.now && !now) return same;
  const memo: Memo | null = now && { text: now.text, quiet: now.side === "quiet" };
  const to = now && partOf(now.side, now.tab);
  if (memo && to && !from && m[to].some((x) => x.text === memo.text && x.quiet === memo.quiet)) return { md, now, back: null };
  if (from && to === from[0] && memo) m[to][from[1]] = memo;
  else {
    if (from) m[from[0]].splice(from[1], 1);
    if (memo && to) m[to].splice(e.at ?? m[to].length, 0, memo);
  }
  return { md: writeMemo(m), now, back: { was: now ?? undefined, now: from && was ? was : undefined, at: from?.[1] } };
}
export const amendAll = (md: string, edits: Edit[]) => edits.reduce((page, e) => amend(page, e).md, md);

/** What came over the wire, or nothing if any of it isn't an edit. */
export function readEdits(v: unknown): Edit[] | null {
  if (!Array.isArray(v) || !v.length || v.length > 60) return null;
  const line = (x: unknown): Line | undefined | null => {
    if (x === undefined || x === null) return undefined;
    const l = x as Record<string, unknown>;
    return SIDES.includes(l.side as Side) && TABS.includes(l.tab as Tab) && typeof l.text === "string" && l.text.length <= 2000 ? { side: l.side as Side, tab: l.tab as Tab, text: l.text } : null;
  };
  const out: Edit[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") return null;
    const { was, now, at } = x as Record<string, unknown>;
    const [a, b] = [line(was), line(now)];
    if (a === null || b === null || (!a && !b)) return null;
    out.push({ was: a, now: b, at: Number.isSafeInteger(at) && Number(at) >= 0 ? Number(at) : undefined });
  }
  return out;
}

/** Shares the lines out: as many to a page as fit in the room there is, and never fewer than one. */
export function leavesOf(lines: Line[], tall: (l: Line) => number, room: number): Leaf[] {
  return SIDES.flatMap((side) => TABS.flatMap((tab) => {
    const pages: Line[][] = [[]];
    let used = 0;
    for (const l of lines) {
      if (l.side !== side || l.tab !== tab) continue;
      const h = tall(l);
      if (used + h > room && pages[pages.length - 1].length) { pages.push([]); used = 0; }
      pages[pages.length - 1].push(l);
      used += h;
    }
    return pages.map((p, i) => ({ side, tab, n: i + 1, of: pages.length, lines: p }));
  }));
}
