import { addLast, IN_DOCK, IN_FOLDER, PER_PAGE, trim, type Folder, type Layout, type Slot } from "../lib/home/settings";

/** Moving things about on the home screen. Pure, so a slip of the finger can't lose an app. */
export const idOf = (s: Slot) => (typeof s === "string" ? s : `f:${s.id}`);
export type Spot = { dock: true; i: number } | { page: number; i: number };
export const folderOf = (l: Layout, id: string): Folder | null => (l.pages.flat().find((s) => typeof s !== "string" && `f:${s.id}` === id) as Folder | undefined) ?? null;
/** What's in one spot, or "" for a gap. */
export const spotAt = (l: Layout, page: number, i: number): Slot => l.pages[page]?.[i] ?? "";
/** Takes one thing off, wherever it is, and leaves the gap it was in. A folder left with one app stops being a folder. */
export function lift(l: Layout, id: string): [Layout, Slot | null] {
  let got: Slot | null = null;
  const dock = l.dock.filter((a) => (a === id ? ((got = a), false) : true));
  const pages = l.pages.map((p) => p.map((s): Slot => {
    if (s === "") return s;
    if (idOf(s) === id) { got = s; return ""; }
    if (typeof s === "string" || !s.apps.includes(id)) return s;
    got = id;
    const apps = s.apps.filter((a) => a !== id);
    return apps.length > 1 ? { ...s, apps } : apps[0] ?? "";
  }));
  return [{ ...l, dock, pages }, got];
}
/** Into a spot that's taken: the others shuffle towards the nearest gap, the way they would on a phone. */
function wedge(pages: Slot[][], page: number, i: number, item: Slot) {
  while (pages.length <= page) pages.push([]);
  const p = Array.from({ length: PER_PAGE }, (_, k) => pages[page][k] ?? "") as Slot[];
  if (p[i] !== "") {
    const after = p.findIndex((s, k) => k > i && s === "");
    const before = p.slice(0, i).lastIndexOf("");
    if (after >= 0 && (before < 0 || after - i <= i - before)) p.splice(after, 1);
    else if (before >= 0) { p.splice(before, 1); p.splice(i, 0, item); pages[page] = p; return; }
    else {
      // Full page: the last one moves on to the next.
      const over = p.pop()!;
      p.splice(i, 0, item);
      pages[page] = p;
      return wedge(pages, page + 1, 0, over);
    }
    p.splice(i, 0, item);
  } else p[i] = item;
  pages[page] = p;
}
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
  wedge(pages, Math.max(0, to.page), Math.min(PER_PAGE - 1, Math.max(0, to.i)), item);
  return { ...rest, pages };
}
export const canJoin = (l: Layout, id: string, onto: string) => id !== onto && onto !== "" && !id.startsWith("f:") && !(folderOf(l, onto)?.apps.includes(id)) && (folderOf(l, onto)?.apps.length ?? 1) < IN_FOLDER;
/** One app dropped on another makes a folder. Dropped on a folder, it goes in, up to four. */
export function join(l: Layout, id: string, onto: string, fresh: string): Layout {
  if (!canJoin(l, id, onto)) return l;
  const [rest, item] = lift(l, id);
  if (typeof item !== "string") return l;
  let done = false;
  const pages = rest.pages.map((p) => p.map((s): Slot => {
    if (s === "" || idOf(s) !== onto) return s;
    done = true;
    return typeof s === "string" ? { id: fresh, name: "Folder", apps: [s, item] } : { ...s, apps: [...s.apps, item] };
  }));
  return done ? { ...rest, pages } : l;
}
/** Everything out of a folder: the first one keeps the spot, the rest go to the nearest gaps. */
export function empty(l: Layout, id: string): Layout {
  const f = folderOf(l, id);
  if (!f) return l;
  const page = l.pages.findIndex((p) => p.some((s) => typeof s !== "string" && s.id === f.id));
  const i = l.pages[page].findIndex((s) => typeof s !== "string" && s.id === f.id);
  const pages = l.pages.map((p) => p.map((s): Slot => (typeof s !== "string" && s.id === f.id ? f.apps[0] : s)));
  for (const a of f.apps.slice(1)) {
    const gap = Array.from({ length: PER_PAGE }, (_, k) => k).filter((k) => !pages[page][k]).sort((a2, b) => Math.abs(a2 - i) - Math.abs(b - i))[0];
    if (gap === undefined) addLast(pages, a); else wedge(pages, page, gap, a);
  }
  return { ...l, pages };
}
export const rename = (l: Layout, id: string, name: string): Layout => ({ ...l, pages: l.pages.map((p) => p.map((s) => (typeof s !== "string" && `f:${s.id}` === id ? { ...s, name: name.slice(0, 24) } : s))) });
/** Empty pages go away once you're done, but the first one stays. Gaps between apps stay too. */
export const sweep = (l: Layout): Layout => { const pages = l.pages.map(trim).filter((p) => p.length); return { ...l, pages: pages.length ? pages : [[]] }; };
