import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type PointerEvent as Point, type ReactNode } from "react";
import { IN_FOLDER, PER_PAGE, type Layout, type Slot } from "../lib/home/settings";
import { APPS, type App } from "./content";
import { canJoin, empty, folderOf, idOf, join, lift, place, rename, spotAt, sweep, type Spot } from "./moveapps";

type Drag = { id: string; x: number; y: number; dx: number; dy: number };
type Props = { layout: Layout; edit: boolean; setEdit(on: boolean): void; save(l: Layout): void; art(a: App): ReactNode; badge(a: App): string; open(a: App): void; widgets: ReactNode; onWidgets(): void; onWallpaper(): void; /** An app is open over it. */ hidden: boolean };
const name = (id: string) => APPS[id as App] ?? "Folder";
/** What a folder shows from outside: up to four small icons, each one whole, in its own colours. */
const Four = ({ apps, art }: { apps: string[]; art(a: App): ReactNode }) => <i className="four">{apps.slice(0, IN_FOLDER).map((a) => <i key={a} className={`i-${a}`}>{art(a as App)}</i>)}</i>;
/** The icons, the dock and the folders. Hold one to rearrange, drop one on another for a folder. */
export function HomeGrid({ layout, edit, setEdit, save, art, badge, open, widgets, onWidgets, onWallpaper, hidden }: Props) {
  const [l, setL] = useState(layout);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [onto, setOnto] = useState("");
  const [folder, setFolder] = useState("");
  const [page, setPage] = useState(0);
  const now = useRef(l);
  now.current = l;
  /** How everything was when this one was picked up. Each move is worked out from here, so nothing drifts. */
  const base = useRef(l);
  const cells = useRef<HTMLElement[]>([]);
  const held = useRef<Drag | null>(null);
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hover = useRef<{ id: string; t: ReturnType<typeof setTimeout> } | null>(null);
  const edge = useRef<ReturnType<typeof setTimeout> | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const at = useRef({ folder: "", page: 0, onto: "" });
  at.current.folder = folder;
  at.current.page = page;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!held.current) setL(layout); }, [layout]);
  const turn = useCallback((p: number) => { const el = strip.current; el?.scrollTo({ left: p * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }, []);
  // Once something's in hand, the page stays still under the finger. Only listening while the home screen's up: every scroll on
  // the page has to wait for this to answer first, and in the apps there's nothing for it to say.
  useEffect(() => {
    if (hidden) return;
    const stay = (e: TouchEvent) => { if (held.current) e.preventDefault(); };
    document.addEventListener("touchmove", stay, { passive: false });
    return () => document.removeEventListener("touchmove", stay);
  }, [hidden]);
  const quit = () => { const next = sweep(now.current); setL(next); save(next); setFolder(""); setEdit(false); };
  useEffect(() => {
    if (!edit) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); quit(); } };
    addEventListener("keydown", esc, true);
    return () => removeEventListener("keydown", esc, true);
  }); // Always the latest layout.

  const [full, setFull] = useState("");
  const unhover = () => { if (hover.current) clearTimeout(hover.current.t); hover.current = null; at.current.onto = ""; setOnto(""); setFull(""); };
  /** Which spot of the page is under a finger. Past the last row still counts as the last row. */
  const cellAt = (x: number, y: number) => {
    const g = cells.current[at.current.page];
    if (!g) return null;
    const s = getComputedStyle(g);
    const r = g.getBoundingClientRect();
    const [l0, t0] = [r.left + parseFloat(s.paddingLeft), r.top + parseFloat(s.paddingTop)];
    const w = (r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)) / 4;
    const h = (r.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / (PER_PAGE / 4);
    const c = Math.min(3, Math.max(0, Math.floor((x - l0) / w)));
    const row = Math.min(PER_PAGE / 4 - 1, Math.max(0, Math.floor((y - t0) / h)));
    return { i: row * 4 + c, off: Math.abs(x - (l0 + (c + 0.5) * w)) / w, above: y < r.top - 60 };
  };
  const over = (x: number, y: number) => {
    const id = held.current!.id;
    // Out of an open folder: it lands on the page.
    if (at.current.folder) {
      const r = box.current?.getBoundingClientRect();
      if (r && x > r.left && x < r.right && y > r.top && y < r.bottom) return;
      setFolder("");
      at.current.folder = "";
    }
    const w = strip.current?.getBoundingClientRect();
    if (w && (x < w.left + 18 || x > w.right - 18)) {
      edge.current ??= setTimeout(() => {
        edge.current = null;
        const to = at.current.page + (x < w.left + 18 ? -1 : 1);
        if (to < 0 || to > base.current.pages.length) return;
        at.current.page = to;
        setL(place(base.current, id, { page: to, i: x < w.left + 18 ? 3 : 0 }));
        requestAnimationFrame(() => turn(to));
      }, 550);
      return unhover();
    }
    if (edge.current) { clearTimeout(edge.current); edge.current = null; }
    const d = document.getElementById("dock")?.getBoundingClientRect();
    if (d && y > d.top - 6 && !id.startsWith("f:")) {
      unhover();
      return setL(place(base.current, id, { dock: true, i: Math.min(3, Math.max(0, Math.floor(((x - d.left) / d.width) * 4))) }));
    }
    const c = cellAt(x, y);
    if (!c || c.above) return unhover();
    const [rest] = lift(base.current, id);
    const there: Slot = spotAt(rest, at.current.page, c.i);
    const other = there === "" ? "" : idOf(there);
    if (other && c.off < 0.27 && !id.startsWith("f:")) {
      // Resting on another one: they're about to share a folder, if there's room in it.
      if (hover.current?.id !== other) {
        unhover();
        setL(place(base.current, id, { page: at.current.page, i: c.i }) === base.current ? base.current : rest);
        hover.current = { id: other, t: setTimeout(() => { if (canJoin(base.current, id, other)) { at.current.onto = other; setOnto(other); navigator.vibrate?.(6); } else setFull(other); }, 220) };
      }
      return;
    }
    unhover();
    setL(place(base.current, id, { page: at.current.page, i: c.i }));
  };
  const down = (id: string) => (e: Point<HTMLElement>) => {
    if ((e as unknown as MouseEvent).button) return;
    moved.current = false;
    const r = e.currentTarget.getBoundingClientRect();
    const d: Drag = { id, x: e.clientX, y: e.clientY, dx: e.clientX - r.left - r.width / 2, dy: e.clientY - r.top - r.height / 2 };
    const start = [e.clientX, e.clientY];
    const pick = () => { base.current = now.current; held.current = d; setDrag({ ...d }); navigator.vibrate?.(12); };
    if (edit) press.current = setTimeout(pick, 90);
    else press.current = setTimeout(() => { moved.current = true; setEdit(true); pick(); }, 480);
    const move = (m: PointerEvent) => {
      const far = Math.hypot(m.clientX - start[0], m.clientY - start[1]);
      if (!held.current) { if (far > 8) { if (edit && (m.pointerType === "mouse" || !strip.current?.contains(m.target as Node))) { clearTimeout(press.current); pick(); } else clearTimeout(press.current); } return; }
      if (far > 5) moved.current = true;
      held.current = { ...held.current, x: m.clientX, y: m.clientY };
      setDrag(held.current);
      if (far > 5) over(m.clientX, m.clientY);
    };
    const up = () => {
      clearTimeout(press.current);
      if (edge.current) { clearTimeout(edge.current); edge.current = null; }
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      if (!held.current) return;
      held.current = null;
      setDrag(null);
      const t = at.current.onto;
      const next = t ? join(base.current, d.id, t, Date.now().toString(36)) : hover.current ? base.current : now.current;
      setL(next);
      if (JSON.stringify(next) !== JSON.stringify(base.current)) save(next);
      unhover();
      setTimeout(() => { moved.current = false; }, 60); // The click that follows a drag isn't a tap.
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };
  const nudge = (id: string, spot: Spot) => (e: { key: string; preventDefault(): void }) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
    if (!edit || !by) return;
    e.preventDefault();
    setL((v) => { const next = place(v, id, { ...spot, i: Math.max(0, spot.i + by) }); save(next); return next; });
  };
  const tap = (id: string) => () => {
    if (moved.current) return;
    if (id.startsWith("f:")) return setFolder(id);
    if (!edit) { setFolder(""); open(id as App); }
  };
  const one = (id: string, cell: string, spot: Spot, dock = false, slot?: number) => {
    const f = id.startsWith("f:") ? folderOf(l, id) : null;
    const b = f ? "" : badge(id as App);
    const inside = f ? f.apps.map((a) => badge(a as App)).filter(Boolean).length : 0;
    return (
      <button key={id} type="button" data-cell={cell || undefined} data-id={id} className={`${dock ? "dk" : `tile i-${f ? "folder" : id}`}${drag?.id === id ? " lifted" : ""}${onto === id ? " onto" : ""}${full === id ? " full" : ""}`} style={slot === undefined ? undefined : { gridArea: `${Math.floor(slot / 4) + 1} / ${(slot % 4) + 1}` }} onPointerDown={down(id)} onClick={tap(id)} onKeyDown={nudge(id, spot)}
        onContextMenu={(e: { preventDefault(): void }) => e.preventDefault()} aria-label={f ? `${f.name}, folder with ${f.apps.length} apps` : `${name(id)}${b === "new" ? ", new messages" : b === "LIVE" ? ", on now" : b ? `, ${b} waiting` : ""}`}>
        <span data-icon={f ? undefined : id}>{f ? <Four apps={f.apps} art={art} /> : art(id as App)}{b && <em className={b === "LIVE" ? "hot" : b === "new" ? "dot" : undefined}>{b === "new" ? "" : b}</em>}{inside > 0 && <em>{inside}</em>}</span>
        <small translate={f ? "no" : undefined}>{f ? f.name : name(id)}</small>
      </button>
    );
  };
  const shown = folder ? folderOf(l, folder) : null;
  // The dock, folders and whatever's in your hand sit above everything, outside the page that scales away.
  const [shelf, setShelf] = useState<HTMLElement | null>(null);
  useEffect(() => { setShelf(document.getElementById("shelf")); }, []);
  const pages = edit && l.pages.at(-1)!.some(Boolean) ? [...l.pages, []] : l.pages;
  return (
    <>
      <div className={`grid-home${edit ? " edit" : ""}`}>
        {edit ? <div className="editbar"><button className="b sec" onClick={onWallpaper}>Wallpaper</button><button className="b sec" onClick={onWidgets}>Widgets</button><span>Put them anywhere. Drop one on another for a folder of up to four.</span><button className="b pri" onClick={quit}>Done</button></div> : widgets}
        <div className="strip" ref={strip} onScroll={(e: { currentTarget: HTMLElement }) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
          {pages.map((p, k) => <nav key={k} ref={(n: HTMLElement | null) => { if (n) cells.current[k] = n; }} className="tiles" aria-label={`Apps, page ${k + 1}`}>{edit && Array.from({ length: PER_PAGE }, (_, i) => <i key={`gap${i}`} className={p[i] ? "gap2" : "gap2 free"} style={{ gridArea: `${Math.floor(i / 4) + 1} / ${(i % 4) + 1}` }} />)}{p.map((s, i) => s !== "" && one(idOf(s), `${k}:${i}`, { page: k, i }, false, i))}</nav>)}
        </div>
        {pages.length > 1 && <div className="dots2">{pages.map((_, k) => <button key={k} aria-label={`Page ${k + 1}`} aria-current={k === page ? "page" : undefined} onClick={() => turn(k)} />)}</div>}
      </div>
      {shelf && createPortal(<>
      <nav id="dock" inert={hidden} aria-label="Dock" className={edit ? "edit" : undefined}>{l.dock.map((a, i) => one(a, `d:${i}`, { dock: true, i }, true))}</nav>
      {shown && (
        <div className="folder" onClick={(e: { target: unknown; currentTarget: unknown }) => e.target === e.currentTarget && setFolder("")}>
          <div ref={box} role="dialog" aria-label={shown.name} className={edit ? "edit" : undefined}>
            <input value={shown.name} aria-label="Folder name" maxLength={24} onFocus={(e: { target: HTMLInputElement }) => e.target.select()} onChange={(e: { target: { value: string } }) => setL((v) => rename(v, folder, e.target.value))} onBlur={() => save(now.current)} onKeyDown={(e: { key: string; currentTarget: HTMLInputElement }) => e.key === "Enter" && e.currentTarget.blur()} />
            <div className="tiles two">{shown.apps.map((a) => one(a, "", { page, i: 99 }))}{edit && Array.from({ length: IN_FOLDER - shown.apps.length }, (_, i) => <i key={i} className="gap2 free" />)}</div>
            <div className="row2">{edit ? <button className="b sec" onClick={() => { const v = empty(now.current, folder); setL(v); save(v); setFolder(""); }}>Take everything out</button> : <button className="b sec" onClick={() => setEdit(true)}>Rearrange</button>}<button className="b sec" onClick={() => setFolder("")}>Close</button></div>
          </div>
        </div>
      )}
      {drag && <div className="ghost" style={{ transform: `translate(${drag.x - drag.dx}px,${drag.y - drag.dy}px)` }}>{(() => { const [, s] = lift(l, drag.id); const f = s && typeof s !== "string" ? s : null; return <div className={`tile i-${f ? "folder" : drag.id}`}><span>{f ? <Four apps={f.apps} art={art} /> : art(drag.id as App)}</span></div>; })()}</div>}
      </>, shelf)}
    </>
  );
}
