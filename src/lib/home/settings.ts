/** The choices that belong to a person rather than their page: language, home screen, and what Tyrone may do. */
export const LANGS = { en: "English", es: "Español", fr: "Français" } as const;
export type Lang = keyof typeof LANGS;
export type Folder = { id: string; name: string; apps: string[] };
export type Slot = string | Folder;
export const WIDGETS = ["today", "rank", "next", "fire", "live", "stars"] as const;
export type Widget = (typeof WIDGETS)[number];
export type Layout = { dock: string[]; pages: Slot[][]; widgets: Widget[] };
export type Settings = { lang: Lang; /** Shout-outs at the campfire. */ cheer: boolean; /** Tyrone may add to their memory. */ remember: boolean; layout: Layout | null };
export const START_SETTINGS: Settings = { lang: "en", cheer: true, remember: true, layout: null };
export const PER_PAGE = 8;
export const IN_DOCK = 4;

/** Every app shows up exactly once, however old the saved layout is: new apps join the end, ones that are gone drop out. */
export function fitLayout(l: Layout | null, all: readonly string[], start: Layout): Layout {
  const from = l ?? start;
  const left = new Set(all);
  const take = (a: unknown): a is string => typeof a === "string" && left.delete(a);
  const dock = (Array.isArray(from.dock) ? from.dock : []).filter(take).slice(0, IN_DOCK);
  const slots = (Array.isArray(from.pages) ? from.pages : []).slice(0, 6).map((p) => (Array.isArray(p) ? p : []).flatMap((s): Slot[] => {
    if (typeof s === "string") return take(s) ? [s] : [];
    const apps = (Array.isArray(s?.apps) ? s.apps : []).filter(take);
    return apps.length > 1 ? [{ id: String(s.id).slice(0, 24), name: String(s.name ?? "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 24) || "Folder", apps }] : apps; // eslint-disable-line no-control-regex
  }));
  const pages: Slot[][] = [];
  for (const p of slots) for (let i = 0; i < p.length; i += PER_PAGE) pages.push(p.slice(i, i + PER_PAGE));
  for (const a of [...left]) { const last = pages.at(-1); if (last && last.length < PER_PAGE) last.push(a); else pages.push([a]); }
  const widgets = [...new Set((Array.isArray(from.widgets) ? from.widgets : start.widgets).filter((w) => (WIDGETS as readonly string[]).includes(w)))];
  return { dock, pages: pages.length ? pages : [[]], widgets };
}
export function readSettings(v: unknown): Settings {
  const s = (v && typeof v === "object" ? v : {}) as Partial<Settings>;
  const raw = JSON.stringify(s.layout ?? null);
  return { lang: s.lang && s.lang in LANGS ? s.lang : "en", cheer: s.cheer !== false, remember: s.remember !== false, layout: raw.length < 6000 && s.layout && typeof s.layout === "object" ? s.layout : null };
}
