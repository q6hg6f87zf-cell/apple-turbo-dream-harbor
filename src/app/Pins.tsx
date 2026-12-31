import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { MOST_PINS } from "../lib/home/settings";
import { Icon } from "./bits";
import { calm, Drawer } from "./Marks";
import { buzz } from "./sound";

/** The chats somebody keeps at the top of Messages, in whatever order they like. Nobody else is told who's up there. */
export type Pin = { on: boolean; /** Puts it up or takes it down, and says how that went. */ flip(): Promise<string> };
export type Pins = { keys: string[]; has(k: string): boolean; flip(k: string): Promise<string>; set(keys: string[]): Promise<boolean> };
const FULL = "That's nine, partner, and nine's all that fits. Take one down first.";
export function usePins(saved: string[], save: (keys: string[]) => Promise<boolean>): Pins {
  const [keys, setKeys] = useState(saved);
  const now = useRef(keys);
  now.current = keys;
  const busy = useRef(0);
  const kept = saved.join(" ");
  // Another phone of theirs may have changed them. Not while this one's still telling the site.
  useEffect(() => { if (!busy.current) setKeys(kept ? kept.split(" ") : []); }, [kept]);
  const set = useCallback(async (next: string[]) => {
    const was = now.current;
    now.current = next;
    setKeys(next);
    busy.current += 1;
    const ok = await save(next);
    busy.current -= 1;
    if (!ok) setKeys(was);
    return ok;
  }, [save]);
  const flip = useCallback(async (k: string) => {
    const has = now.current.includes(k);
    if (!has && now.current.length >= MOST_PINS) return FULL;
    if (!(await set(has ? now.current.filter((x) => x !== k) : [...now.current, k]))) return "That didn't stick. Try again.";
    return has ? "It's back in the list with the rest." : "Pinned to the top.";
  }, [set]);
  return { keys, has: (k) => keys.includes(k), flip, set };
}

/** Holding a chat, or a right click on one, brings up what can be done with it. Letting go afterwards doesn't open it. */
export function useHeld(open: (key: string) => void) {
  const box = useRef<HTMLDivElement>(null);
  const run = useRef(open);
  run.current = open;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const off = new AbortController(), sig = { signal: off.signal };
    let on: { el: HTMLElement; x: number; y: number; t: ReturnType<typeof setTimeout> } | null = null;
    let quiet = 0;
    const drop = () => { clearTimeout(on?.t); on?.el.classList.remove("ltpress"); on = null; };
    const lift = (row: HTMLElement) => { drop(); quiet = performance.now(); buzz(14); run.current(row.dataset.chat!); };
    const row = (e: Event) => (e.target as Element).closest<HTMLElement>("[data-chat]");
    el.addEventListener("pointerdown", (e) => { drop(); const r = row(e); if (!r || e.button || !e.isPrimary || e.pointerType === "mouse") return; r.classList.add("ltpress"); on = { el: r, x: e.clientX, y: e.clientY, t: setTimeout(() => lift(r), 420) }; }, sig);
    el.addEventListener("pointermove", (e) => { if (on && Math.hypot(e.clientX - on.x, e.clientY - on.y) > 9) drop(); }, sig);
    for (const k of ["pointerup", "pointercancel"] as const) el.addEventListener(k, drop, sig);
    el.addEventListener("scroll", drop, { ...sig, passive: true });
    el.addEventListener("contextmenu", (e) => { const r = row(e); if (!r) return; e.preventDefault(); if (performance.now() - quiet > 700) lift(r); }, sig);
    // The finger that held it comes off on top of whatever's just turned up.
    window.addEventListener("click", (e) => { if (e.detail && performance.now() - quiet < 900) { e.preventDefault(); e.stopPropagation(); quiet = 0; } }, { ...sig, capture: true });
    return () => { drop(); off.abort(); };
  }, []);
  return box;
}

/** One chat, the way the grid and the sheets draw it. */
export type Shown = { key: string; name: ReactNode; /** For a screen reader. */ said: string; face: ReactNode; fresh: number; muted: boolean; /** What was said last, when they haven't read it. */ peek?: ReactNode };
export function PinGrid({ all, at, open, edit }: { all: Shown[]; at: string; open(k: string): void; edit(): void }) {
  return (
    <section className="ltpins" aria-label="Pinned chats">
      <ul data-n={all.length}>{all.map((c) => (
        <li key={c.key}><button type="button" data-chat={c.key} aria-current={at === c.key || undefined} className={c.fresh && at !== c.key && !c.muted ? "new" : undefined} onClick={() => open(c.key)}>
          <span className="ltpinface">{c.face}{c.fresh > 0 && at !== c.key && <i className={c.muted ? "hushed" : undefined}><span translate="no">{c.fresh > 99 ? "99+" : c.fresh}</span></i>}</span>
          {c.peek && c.fresh > 0 && at !== c.key && !c.muted && <em>{c.peek}</em>}
          <small>{c.name}</small>
        </button></li>))}</ul>
      <button type="button" className="ltarrange" onClick={edit}>Choose who's up here</button>
    </section>
  );
}

const ROW = 64;
/** Putting them in order, and picking who's up there. Dragging works, and so do the arrow keys on the handle. */
export function PinSheet({ keys, all, save, close }: { keys: string[]; all: Shown[]; save(keys: string[]): Promise<boolean>; close(): void }) {
  const [list, setList] = useState(() => keys.filter((k) => all.some((c) => c.key === k)));
  const [line, setLine] = useState("");
  /** The one that's under a finger: which, where it started, and how far it's gone. */
  const [drag, setDrag] = useState<{ key: string; from: number; y: number; by: number } | null>(null);
  const find = (k: string) => all.find((c) => c.key === k)!;
  const put = (next: string[]) => { setList(next); setLine(""); void save(next).then((ok) => { if (!ok) setLine("That didn't stick. Try again."); }); };
  const shift = (k: string, by: number) => { const i = list.indexOf(k), j = Math.max(0, Math.min(list.length - 1, i + by)); if (i === j) return; const next = [...list]; next.splice(j, 0, ...next.splice(i, 1)); buzz(6); put(next); };
  const to = drag ? Math.max(0, Math.min(list.length - 1, drag.from + Math.round(drag.by / ROW))) : 0;
  const rest = all.filter((c) => !list.includes(c.key));
  return (
    <Drawer title="At the top" close={close} className="lmdrawer ltsort">
      <p className="soft">{list.length ? "Drag them into any order. Only you see who's up here." : "Nobody's up here yet. Pick up to nine, and they'll stay at the top."}</p>
      {line && <p className="fine" role="status">{line}</p>}
      {list.length > 0 && <ul>{list.map((k, i) => {
        const c = find(k), me = drag?.key === k;
        const by = me ? drag.by : drag && i > drag.from && i <= to ? -ROW : drag && i < drag.from && i >= to ? ROW : 0;
        return (
          <li key={k} className={me ? "up" : undefined} style={{ transform: by ? `translateY(${by}px)` : undefined, transition: me || !drag || calm() ? "none" : "transform .2s" }}>
            <button type="button" className="ltoff" aria-label={`Take ${c.said} down`} onClick={() => put(list.filter((x) => x !== k))}><Icon d="M6 12h12" /></button>
            {c.face}<b>{c.name}</b>
            <button type="button" className="ltgrip" aria-label={`Move ${c.said}. Use the arrow keys.`}
              onPointerDown={(e: { pointerId: number; clientY: number; button: number; currentTarget: Element }) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); buzz(10); setDrag({ key: k, from: i, y: e.clientY, by: 0 }); }}
              onPointerMove={(e: { clientY: number }) => setDrag((d) => (d?.key === k ? { ...d, by: Math.max(-d.from * ROW, Math.min((list.length - 1 - d.from) * ROW, e.clientY - d.y)) } : d))}
              onPointerUp={() => { setDrag(null); if (to !== i) { const next = [...list]; next.splice(to, 0, ...next.splice(i, 1)); buzz(8); put(next); } }} onPointerCancel={() => setDrag(null)}
              onKeyDown={(e: { key: string; preventDefault(): void }) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); shift(k, e.key === "ArrowUp" ? -1 : 1); } }}><Icon d="M5 9h14M5 15h14" /></button>
          </li>
        );
      })}</ul>}
      {rest.length > 0 && <><h3>Everybody else</h3><ul>{rest.map((c) => <li key={c.key}><button type="button" className="ltputup" aria-label={`Pin ${c.said}`} disabled={list.length >= MOST_PINS} onClick={() => { buzz(8); put([...list, c.key]); }}><i><Icon d="M12 6v12M6 12h12" /></i>{c.face}<b>{c.name}</b></button></li>)}</ul></>}
      {list.length >= MOST_PINS && <p className="fine">{FULL}</p>}
    </Drawer>
  );
}
