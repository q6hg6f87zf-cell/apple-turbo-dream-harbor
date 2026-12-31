import { readFits, type Fit } from "./outfits";
import { readSix, type Mark } from "./marks";
import { readLines } from "./replies";
import { readGoal } from "./shop";
import { isHex, readBackdrop, ICON_STYLES, TINT_PICKS, type Backdrop, type IconStyle } from "./backdrop";

/** The choices that belong to a person rather than their page: language, home screen, and what Tyrone may do. */
export const LANGS = { en: "English", es: "Español", fr: "Français" } as const;
export type Lang = keyof typeof LANGS;
export type Folder = { id: string; name: string; apps: string[] };
/** One spot on a page. "" is a gap somebody left on purpose, and it stays where they left it. */
export type Slot = string | Folder;
export const WIDGETS = ["today", "rank", "next", "fire", "live", "stars", "goal"] as const;
export type Widget = (typeof WIDGETS)[number];
export type Layout = { dock: string[]; pages: Slot[][]; widgets: Widget[] };
export type Settings = { lang: Lang; /** Shout-outs at the campfire. */ cheer: boolean; /** Tyrone may add to their memory. */ remember: boolean; /** Georgie's loose on the Home Screen. */ roam: boolean; /** Other people's Georgies can drop by on it. */ drops: boolean; /** People can ask to be friends. */ asks: boolean; /** Friends can see when they're on the site. */ glow: boolean; /** Friends can send them messages. */ pms: boolean; /** Friends can see when they've read one. */ receipts: boolean; layout: Layout | null; /** What's behind each of them. Null is how it comes: Tyrone's moon, and at the campfire whatever Brent's put up. */ wallHome: Backdrop | null; wallChat: Backdrop | null; wallFire: Backdrop | null; icons: IconStyle; /** The one colour, when the icons are tinted. */ tint: string; /** Georgie's outfits, by name. */ fits: Fit[]; /** What they're saving up for in the Store, by its id. */ goal: string; /** The six reactions that come up first, once they've picked their own. */ six: Mark[]; /** Quick answers they've written themselves. */ lines: string[]; /** The chats they keep at the top of Messages, in their own order. */ pins: string[] };
export const START_SETTINGS: Settings = { lang: "en", cheer: true, remember: true, roam: true, drops: true, asks: true, glow: true, pms: true, receipts: true, layout: null, wallHome: null, wallChat: null, wallFire: null, icons: "now", tint: TINT_PICKS[0], fits: [], goal: "", six: [], lines: [], pins: ["news"] };
/** As many as fit in three rows. */
export const MOST_PINS = 9;
/** "news" is the updates chat, "@jess" one person, and "g:" and an id a group. Nobody's told who's been pinned, or that they haven't. */
export const isPin = (v: unknown): v is string => typeof v === "string" && /^(?:news|@[a-z0-9_]{3,20}|g:[0-9a-z-]{2,40})$/.test(v);
/** Somebody who's never touched them has the updates up there. An empty list is one they emptied. */
export const readPins = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter(isPin))].slice(0, MOST_PINS) : ["news"]);
export const PER_PAGE = 8;
export const IN_DOCK = 4;
export const IN_FOLDER = 4;
export const MOST_PAGES = 8;

/**
 * Reads a saved home screen without ever rearranging it. Everything stays in the spot it was left in, gaps and all.
 * Apps that are gone leave a gap, new ones go after everything else, and nothing shows up twice or goes missing.
 */
export function fitLayout(l: Layout | null, all: readonly string[], start: Layout, into: Record<string, string> = {}): Layout {
  const from = l ? joined(l, into) : start;
  const left = new Set(all);
  const take = (a: unknown): a is string => typeof a === "string" && left.delete(a);
  const dock = (Array.isArray(from.dock) ? from.dock : []).filter(take).slice(0, IN_DOCK);
  const pages = (Array.isArray(from.pages) ? from.pages : []).slice(0, MOST_PAGES).map((p) => (Array.isArray(p) ? p : []).slice(0, PER_PAGE).map((s): Slot => {
    if (typeof s === "string") return s && take(s) ? s : "";
    const apps: string[] = [];
    for (const a of Array.isArray(s?.apps) ? s.apps : []) if (apps.length < IN_FOLDER && take(a)) apps.push(a);
    return apps.length > 1 ? { id: String(s.id).slice(0, 24), name: String(s.name ?? "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 24) || "Folder", apps } : apps[0] ?? ""; // eslint-disable-line no-control-regex
  }));
  if (!pages.length) pages.push([]);
  for (const a of all) if (left.has(a)) addLast(pages, a);
  const widgets = [...new Set((Array.isArray(from.widgets) ? from.widgets : start.widgets).filter((w) => (WIDGETS as readonly string[]).includes(w)))];
  return { dock, pages: pages.map(trim), widgets };
}
/**
 * An app that's become part of another. The one it went into takes its place, exactly where it was, and leaves a gap where it had been
 * itself. If that one's in the dock already it stays put, and the gap's where the old one was.
 */
function joined(l: Layout, into: Record<string, string>): Layout {
  for (const [old, now] of Object.entries(into)) {
    const has = (a: string) => JSON.stringify([l.dock, l.pages]).includes(JSON.stringify(a));
    if (!has(old)) continue;
    const docked = Array.isArray(l.dock) && l.dock.includes(now);
    const swap = (a: string) => (a === old ? (docked ? "" : now) : a === now && !docked ? "" : a);
    l = { ...l, dock: (Array.isArray(l.dock) ? l.dock : []).map(swap).filter(Boolean), pages: (Array.isArray(l.pages) ? l.pages : []).map((p) => (Array.isArray(p) ? p : []).map((s): Slot => (typeof s === "string" ? swap(s) : s && Array.isArray(s.apps) ? { ...s, apps: s.apps.map(swap).filter(Boolean) } : s))) };
  }
  return l;
}
/** Gaps at the end of a page don't need writing down. */
export const trim = (p: Slot[]): Slot[] => { let n = p.length; while (n && p[n - 1] === "") n -= 1; return p.slice(0, n); };
/** After everything else on the last page, or on a new one. Never in a gap somebody left. */
export function addLast(pages: Slot[][], a: Slot) {
  const last = pages.length - 1;
  const p = trim(pages[last]);
  if (p.length < PER_PAGE) pages[last] = [...p, a]; else pages.push([a]);
}
export function readSettings(v: unknown): Settings {
  const s = (v && typeof v === "object" ? v : {}) as Partial<Settings>;
  const raw = JSON.stringify(s.layout ?? null);
  return { lang: s.lang && s.lang in LANGS ? s.lang : "en", cheer: s.cheer !== false, remember: s.remember !== false, roam: s.roam !== false, drops: s.drops !== false, asks: s.asks !== false, glow: s.glow !== false, pms: s.pms !== false, receipts: s.receipts !== false, layout: raw.length < 6000 && s.layout && typeof s.layout === "object" ? s.layout : null,
    wallHome: readBackdrop(s.wallHome), wallChat: readBackdrop(s.wallChat), wallFire: readBackdrop(s.wallFire), icons: ICON_STYLES.find(([k]) => k === s.icons)?.[0] ?? "now", tint: isHex(s.tint) ? s.tint : TINT_PICKS[0], fits: readFits(s.fits), goal: readGoal(s.goal), six: readSix(s.six), lines: readLines(s.lines), pins: readPins(s.pins) };
}
