import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type PointerEvent as Point, type ReactNode } from "react";
import type { Layout } from "../lib/home/settings";
import { APPS, type App } from "./content";
import { folderOf, idOf, join, lift, place, rename, sweep, type Spot } from "./moveapps";

type Drag = { id: string; x: number; y: number; dx: number; dy: number };
type Props = { layout: Layout; edit: boolean; setEdit(on: boolean): void; save(l: Layout): void; art(a: App): ReactNode; badge(a: App): string; open(a: App): void; widgets: ReactNode; onWidgets(): void; /** An app is open over it. */ hidden: boolean };
const name = (id: string) => APPS[id as App] ?? "Folder";
/** The icons, the dock and the folders. Hold one to rearrange, drop one on another for a folder. */
export function HomeGrid({ layout, edit, setEdit, save, art, badge, open, widgets, onWidgets, hidden }: Props) {
  const [l, setL] = useState(layout);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [onto, setOnto] = useState("");
  const [folder, setFolder] = useState("");
  const [page, setPage] = useState(0);
  const now = useRef(l);
  now.current = l;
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
  // Once something's in hand, the page stays still under the finger.
  useEffect(() => {
    const stay = (e: TouchEvent) => { if (held.current) e.preventDefault(); };
    document.addEventListener("touchmove", stay, { passive: false });
    return () => document.removeEventListener("touchmove", stay);
  }, []);
  const quit = () => { const next = sweep(now.current); setL(next); save(next); setFolder(""); setEdit(false); };
  useEffect(() => {
    if (!edit) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); quit(); } };
    addEventListener("keydown", esc, true);
    return () => removeEventListener("keydown", esc, true);
  }); // Always the latest layout.

  const unhover = () => { if (hover.current) clearTimeout(hover.current.t); hover.current = null; at.current.onto = ""; setOnto(""); };
  const over = (x: number, y: number) => {
    const id = held.current!.id;
    // Out of an open folder: it lands on the page.
    if (at.current.folder) {
      const r = box.current?.getBoundingClientRect();
      if (r && x > r.left && x < r.right && y > r.top && y < r.bottom) return;
      setFolder("");
      at.current.folder = "";
      setL((v) => place(v, id, { page: at.current.page, i: 99 }));
      return;
    }
    const w = strip.current?.getBoundingClientRect();
    if (w && (x < w.left + 18 || x > w.right - 18)) {
      edge.current ??= setTimeout(() => {
        edge.current = null;
        const to = at.current.page + (x < w.left + 18 ? -1 : 1);
        if (to < 0 || to > now.current.pages.length || (to === now.current.pages.length && now.current.pages.at(-1)!.length < 2)) return;
        setL((v) => place(v, id, { page: to, i: 99 }));
        requestAnimationFrame(() => turn(to));
      }, 550);
    } else if (edge.current) { clearTimeout(edge.current); edge.current = null; }
    for (const el of document.querySelectorAll<HTMLElement>("[data-cell]")) {
      const c = el.getBoundingClientRect();
      if (x < c.left || x > c.right || y < c.top || y > c.bottom) continue;
      const other = el.dataset.id!;
      if (other === id) return unhover();
      const mid = Math.abs(x - (c.left + c.width / 2)) < c.width * 0.26 && !el.closest("#dock") && !id.startsWith("f:");
      if (mid) {
        // Resting on another one: they're about to share a folder.
        if (hover.current?.id !== other) { unhover(); hover.current = { id: other, t: setTimeout(() => { at.current.onto = other; setOnto(other); }, 260) }; }
        return;
      }
      unhover();
      const [where, i] = el.dataset.cell!.split(":");
      const slot = Number(i) + (x > c.left + c.width / 2 ? 1 : 0);
      const spot: Spot = where === "d" ? { dock: true, i: slot } : { page: Number(where), i: slot };
      setL((v) => {
        const list = "dock" in spot ? v.dock : (v.pages[spot.page] ?? []).map(idOf);
        const mine = list.indexOf(id);
        return place(v, id, { ...spot, i: mine >= 0 && mine < spot.i ? spot.i - 1 : spot.i });
      });
      return;
    }
    unhover();
    const d = document.getElementById("dock")?.getBoundingClientRect();
    if (d && y > d.top && !id.startsWith("f:")) setL((v) => (v.dock.includes(id) ? v : place(v, id, { dock: true, i: 9 })));
  };
  const down = (id: string) => (e: Point<HTMLElement>) => {
    if ((e as unknown as MouseEvent).button) return;
    moved.current = false;
    const r = e.currentTarget.getBoundingClientRect();
    const d: Drag = { id, x: e.clientX, y: e.clientY, dx: e.clientX - r.left - r.width / 2, dy: e.clientY - r.top - r.height / 2 };
    const start = [e.clientX, e.clientY];
    const pick = () => { held.current = d; setDrag({ ...d }); navigator.vibrate?.(12); };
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
      const next = t ? join(now.current, d.id, t, Date.now().toString(36)) : now.current;
      if (t) setL(next);
      save(next);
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
  const one = (id: string, cell: string, spot: Spot, dock = false) => {
    const f = id.startsWith("f:") ? folderOf(l, id) : null;
    const b = f ? "" : badge(id as App);
    const inside = f ? f.apps.map((a) => badge(a as App)).filter(Boolean).length : 0;
    return (
      <button key={id} type="button" data-cell={cell || undefined} data-id={id} className={`${dock ? "dk" : `tile i-${f ? "folder" : id}`}${drag?.id === id ? " lifted" : ""}${onto === id ? " onto" : ""}`} onPointerDown={down(id)} onClick={tap(id)} onKeyDown={nudge(id, spot)}
        onContextMenu={(e: { preventDefault(): void }) => e.preventDefault()} aria-label={f ? `${f.name}, folder with ${f.apps.length} apps` : `${name(id)}${b === "new" ? ", new messages" : b === "LIVE" ? ", on now" : b ? `, ${b} waiting` : ""}`}>
        <span data-icon={f ? undefined : id}>{f ? <i className="four">{f.apps.slice(0, 4).map((a) => <i key={a} className={`i-${a}`}>{art(a as App)}</i>)}</i> : art(id as App)}{b && <em className={b === "LIVE" ? "hot" : b === "new" ? "dot" : undefined}>{b === "new" ? "" : b}</em>}{inside > 0 && <em>{inside}</em>}</span>
        <small translate={f ? "no" : undefined}>{f ? f.name : name(id)}</small>
      </button>
    );
  };
  const shown = folder ? folderOf(l, folder) : null;
  // The dock, folders and whatever's in your hand sit above everything, outside the page that scales away.
  const [shelf, setShelf] = useState<HTMLElement | null>(null);
  useEffect(() => { setShelf(document.getElementById("shelf")); }, []);
  const pages = edit && l.pages.at(-1)!.length ? [...l.pages, []] : l.pages;
  return (
    <>
      <div className={`grid-home${edit ? " edit" : ""}`}>
        {edit ? <div className="editbar"><button className="b sec" onClick={onWidgets}>Widgets</button><span>Drag to move. Drop one on another for a folder.</span><button className="b pri" onClick={quit}>Done</button></div> : widgets}
        <div className="strip" ref={strip} onScroll={(e: { currentTarget: HTMLElement }) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
          {pages.map((p, k) => <nav key={k} className="tiles" aria-label={`Apps, page ${k + 1}`}>{p.map((s, i) => one(idOf(s), `${k}:${i}`, { page: k, i }))}</nav>)}
        </div>
        {pages.length > 1 && <div className="dots2">{pages.map((_, k) => <button key={k} aria-label={`Page ${k + 1}`} aria-current={k === page ? "page" : undefined} onClick={() => turn(k)} />)}</div>}
      </div>
      {shelf && createPortal(<>
      <nav id="dock" inert={hidden} aria-label="Dock" className={edit ? "edit" : undefined}>{l.dock.map((a, i) => one(a, `d:${i}`, { dock: true, i }, true))}</nav>
      {shown && (
        <div className="folder" onClick={(e: { target: unknown; currentTarget: unknown }) => e.target === e.currentTarget && setFolder("")}>
          <div ref={box} role="dialog" aria-label={shown.name} className={edit ? "edit" : undefined}>
            <input value={shown.name} aria-label="Folder name" maxLength={24} onFocus={(e: { target: HTMLInputElement }) => e.target.select()} onChange={(e: { target: { value: string } }) => setL((v) => rename(v, folder, e.target.value))} onBlur={() => save(now.current)} onKeyDown={(e: { key: string; currentTarget: HTMLInputElement }) => e.key === "Enter" && e.currentTarget.blur()} />
            <div className="tiles">{shown.apps.map((a) => one(a, "", { page, i: 99 }))}</div>
            <div className="row2">{edit ? <button className="b sec" onClick={() => { let v = now.current; for (const a of shown.apps) v = place(v, a, { page, i: 99 }); setL(v); save(v); setFolder(""); }}>Take everything out</button> : <button className="b sec" onClick={() => setEdit(true)}>Rearrange</button>}<button className="b sec" onClick={() => setFolder("")}>Close</button></div>
          </div>
        </div>
      )}
      {drag && <div className="ghost" style={{ transform: `translate(${drag.x - drag.dx}px,${drag.y - drag.dy}px)` }}>{(() => { const [, s] = lift(l, drag.id); const f = s && typeof s !== "string" ? s : null; return <div className={`tile i-${f ? "folder" : drag.id}`}><span>{f ? <i className="four">{f.apps.slice(0, 4).map((a) => <i key={a} className={`i-${a}`}>{art(a as App)}</i>)}</i> : art(drag.id as App)}</span></div>; })()}</div>}
      </>, shelf)}
    </>
  );
}
