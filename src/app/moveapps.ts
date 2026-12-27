import { IN_DOCK, PER_PAGE, type Folder, type Layout, type Slot } from "../lib/home/settings";

/** Moving things about on the home screen. Pure, so a slip of the finger can't lose an app. */
export const idOf = (s: Slot) => (typeof s === "string" ? s : `f:${s.id}`);
export type Spot = { dock: true; i: number } | { page: number; i: number };
export const folderOf = (l: Layout, id: string): Folder | null => (l.pages.flat().find((s) => typeof s !== "string" && `f:${s.id}` === id) as Folder | undefined) ?? null;
/** Takes one thing off, wherever it is. A folder left with one app stops being a folder. */
export function lift(l: Layout, id: string): [Layout, Slot | null] {
  let got: Slot | null = null;
  const dock = l.dock.filter((a) => (a === id ? ((got = a), false) : true));
  const pages = l.pages.map((p) => p.flatMap((s): Slot[] => {
    if (idOf(s) === id) { got = s; return []; }
    if (typeof s === "string" || !s.apps.includes(id)) return [s];
    got = id;
    const apps = s.apps.filter((a) => a !== id);
    return apps.length > 1 ? [{ ...s, apps }] : apps;
  }));
  return [{ ...l, dock, pages }, got];
}
/** Pages that got too full pass their last one on to the next. */
const settle = (pages: Slot[][]) => {
  const out: Slot[][] = [];
  let over: Slot[] = [];
  for (const p of pages) { const all = [...over, ...p]; out.push(all.slice(0, PER_PAGE)); over = all.slice(PER_PAGE); }
  while (over.length) { out.push(over.slice(0, PER_PAGE)); over = over.slice(PER_PAGE); }
  return out;
};
export function place(l: Layout, id: string, to: Spot): Layout {
  const [rest, item] = lift(l, id);
  if (!item) return l;
  if ("dock" in to) {
    if (typeof item !== "string" || rest.dock.length >= IN_DOCK) return l;
    const dock = [...rest.dock];
    dock.splice(Math.min(to.i, dock.length), 0, item);
    return { ...rest, dock };
  }
  const pages = rest.pages.map((p) => [...p]);
  while (pages.length <= to.page) pages.push([]);
  pages[to.page].splice(Math.min(to.i, pages[to.page].length), 0, item);
  return { ...rest, pages: settle(pages) };
}
/** One app dropped on another makes a folder. Dropped on a folder, it goes in. */
export function join(l: Layout, id: string, onto: string, fresh: string): Layout {
  if (id === onto || id.startsWith("f:")) return l;
  const [rest, item] = lift(l, id);
  if (typeof item !== "string") return l;
  let done = false;
  const pages = rest.pages.map((p) => p.map((s): Slot => {
    if (idOf(s) !== onto) return s;
    done = true;
    return typeof s === "string" ? { id: fresh, name: "Folder", apps: [s, item] } : { ...s, apps: [...s.apps, item] };
  }));
  return done ? { ...rest, pages } : l;
}
export const rename = (l: Layout, id: string, name: string): Layout => ({ ...l, pages: l.pages.map((p) => p.map((s) => (typeof s !== "string" && `f:${s.id}` === id ? { ...s, name: name.slice(0, 24) } : s))) });
/** Empty pages go away once you're done, but the first one stays. */
export const sweep = (l: Layout): Layout => { const pages = l.pages.filter((p) => p.length); return { ...l, pages: pages.length ? pages : [[]] }; };
