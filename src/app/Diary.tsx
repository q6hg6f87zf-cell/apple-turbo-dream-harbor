import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as Press } from "react";
import { caption, HERE_LINE, take, type Entry } from "../lib/home/diary";
import type { Mini } from "../lib/home/shape";
import { diaryRead, getDiary, oops } from "./api";
import { Icon, MiniPic } from "./bits";
import { sound, speak, still as shush } from "./chirps";
import { BOX, drawAll, Hand, press, sheet, slow, TALL, wax, WIDE, type Stroke } from "./crayon";
import { corner, cover, draw, lookOf, REEL } from "./doodles";
import { tr } from "./lang";
import { thatDay } from "./mischief";
import { Photo } from "./Photo";
import { rest } from "./rest";

/**
 * Georgie's diary. A real book: you turn the pages, and the first time you get to one he draws it while you watch. Every page is
 * worked out from what happened, on this phone, so there's no picture stored anywhere and the same page always comes out the same.
 */
const likeness = (m: Mini) => lookOf([m.paint, m.glow, m.trim, m.hat]);
/** How wide to draw a page: sharp enough to look at closely, and no bigger. */
const fine = (css: number) => Math.round(Math.min(1080, css * Math.min(3, devicePixelRatio || 1)));
function blank(c: HTMLCanvasElement, w: number) { c.width = w; c.height = Math.round((w * TALL) / WIDE); const x = c.getContext("2d")!; sheet(x, c.width, c.height); return x; }
const strokesOf = (e: Entry, mini: Mini, name: string) => draw(e.page, { me: likeness(mini), name, here: thatDay(e.day) });
/** The front of it: brown card, and a picture he stuck on. */
export function drawCover(c: HTMLCanvasElement, mini: Mini, w: number) {
  c.width = w; c.height = Math.round((w * TALL) / WIDE);
  const x = c.getContext("2d")!;
  sheet(x, c.width, c.height, false);
  x.globalCompositeOperation = "multiply"; x.fillStyle = "#b9824a"; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "source-over";
  const u = w / WIDE;
  // A bit of a shine off it, and a tape corner holding the picture on.
  const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, "rgba(255,232,190,.28)"); g.addColorStop(0.5, "rgba(255,232,190,0)"); g.addColorStop(1, "rgba(50,20,0,.28)"); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  drawAll(x, cover(likeness(mini), ""), u);
  for (const [a, b, t] of [[18, 20, -0.75], [83, 19, 0.7]] as const) { x.save(); x.translate(a * u, b * u); x.rotate(t); x.fillStyle = "rgba(246,236,200,.72)"; x.fillRect(-8 * u, -2.6 * u, 16 * u, 5.2 * u); x.restore(); }
}
export function DiaryCover({ mini, className = "" }: { mini: Mini; className?: string }) {
  const el = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify([mini.paint, mini.glow, mini.trim, mini.hat]);
  useEffect(() => { const t = setTimeout(() => { if (el.current) drawCover(el.current, mini, 200); }, 60); return () => clearTimeout(t); }, [key]);
  return <canvas ref={el} className={`dibook ${className}`} aria-hidden="true" width="200" height="256" />;
}
const when = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(document.documentElement.lang || "en", { weekday: "long", month: "long", day: "numeric" });

type Turn = { dir: 1 | -1; k: number; to: number; v: number; held: boolean };
export function DiaryBook({ mini, name, still, read, close }: { mini: Mini; name: string; still: boolean; /** They've seen everything there is. */ read(): void; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<Entry[] | null>(null);
  /** Oldest first, like a book. -1 is the front cover. */
  const [at, setAt] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [reel, setReel] = useState(false);
  const calm = still || matchMedia("(prefers-reduced-motion:reduce)").matches;
  const leaf = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const rear = useRef<HTMLCanvasElement>(null);
  const under = useRef<HTMLCanvasElement>(null);
  const wet = useRef<HTMLCanvasElement>(null);
  const hold = useRef<HTMLDivElement>(null);
  const kept = useRef(new Map<number, HTMLCanvasElement>());
  const width = useRef(0);
  const me = useRef({ mini, name });
  me.current = { mini, name };

  // ---- the pages ----
  useEffect(() => { box.current?.showModal(); rest.on += 1; rest.hidden += 1; return () => { rest.on -= 1; rest.hidden -= 1; shush(); }; }, []);
  useEffect(() => { let old = false; void getDiary().then((d) => { if (!old) setAll(d ? [...d.pages].reverse() : []); }, () => !old && setAll([])); return () => { old = true; }; }, []);
  /** A page the way it'll look when it's done, kept for a while in case they turn back. */
  const done = useCallback((i: number): HTMLCanvasElement | null => {
    if (!width.current) return null;
    const had = kept.current.get(i);
    if (had && had.width === width.current) { kept.current.delete(i); kept.current.set(i, had); return had; }
    const c = document.createElement("canvas");
    if (i < 0) drawCover(c, me.current.mini, width.current);
    else { const e = all?.[i]; if (!e) return null; const x = blank(c, width.current); drawAll(x, strokesOf(e, me.current.mini, me.current.name), c.width / WIDE); }
    kept.current.set(i, c);
    for (const k of kept.current.keys()) { if (kept.current.size <= 5) break; kept.current.delete(k); }
    return c;
  }, [all]);
  /** Whether he's still to draw it in front of them. */
  const owed = (i: number) => Boolean(all?.[i] && !all[i].read && !seen.has(all[i].day));
  const put = (el: HTMLCanvasElement | null, i: number, asIs = false) => {
    if (!el || !width.current) return;
    if (i >= 0 && !asIs && owed(i)) { blank(el, width.current); return; }
    const c = done(i);
    if (!c) return;
    el.width = c.width; el.height = c.height;
    el.getContext("2d")!.drawImage(c, 0, 0);
  };
  /** What shows through from the other side of the paper. */
  const ghost = (i: number) => { const el = rear.current; if (!el) return; const x = blank(el, Math.round(width.current / 2)); if (i < 0) { x.globalCompositeOperation = "multiply"; x.fillStyle = "#cfa876"; x.fillRect(0, 0, el.width, el.height); x.globalCompositeOperation = "source-over"; return; } const c = done(i); if (!c) return; sheet(x, el.width, el.height, false); x.save(); x.globalAlpha = 0.13; x.globalCompositeOperation = "multiply"; x.translate(el.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, el.width, el.height); x.restore(); };

  // ---- turning them ----
  const turn = useRef<Turn | null>(null);
  const raf = useRef(0);
  const pose = (k: number) => {
    const l = leaf.current;
    if (!l) return;
    // It lifts off the page before it goes over, and it bends a bit on the way.
    l.style.transform = `rotateY(${(-178 * k).toFixed(2)}deg) skewY(${(Math.sin(k * Math.PI) * -2.4).toFixed(2)}deg)`;
    l.style.setProperty("--k", String(Math.sin(k * Math.PI)));
    leaf.current?.parentElement?.style.setProperty("--k", String(Math.sin(k * Math.PI)));
  };
  const settle = (dir: 1 | -1, went: boolean) => {
    turn.current = null;
    const next = went ? at + dir : at;
    put(front.current, next);
    pose(0);
    if (under.current) under.current.style.visibility = "hidden";
    if (went) setAt(next);
    else setBusy(false);
  };
  const spin = (now: number, last = now) => {
    const t = turn.current;
    if (!t || t.held) return;
    const dt = Math.min(0.04, (now - last) / 1000);
    t.v += ((t.to - t.k) * 90 - t.v * 15) * dt;
    t.k += t.v * dt;
    if (Math.abs(t.to - t.k) < 0.004 && Math.abs(t.v) < 0.06) return settle(t.dir, t.dir > 0 ? t.to === 1 : t.to === 0);
    pose(Math.min(1, Math.max(0, t.k)));
    raf.current = requestAnimationFrame((n) => spin(n, now));
  };
  /** Gets both sides of the leaf ready. */
  const lift = (dir: 1 | -1): boolean => {
    if (turn.current || !all || !width.current) return false;
    const next = at + dir;
    if (next < -1 || next >= all.length) return false;
    stop.current?.(true);
    setBusy(true);
    if (dir > 0) { put(under.current, next); ghost(at); } else { put(under.current, at, true); put(front.current, next, true); ghost(next); }
    if (under.current) under.current.style.visibility = "";
    turn.current = { dir, k: dir > 0 ? 0 : 1, to: dir > 0 ? 0 : 1, v: 0, held: true };
    pose(turn.current.k);
    return true;
  };
  const go = (dir: 1 | -1) => {
    if (!lift(dir)) return;
    if (calm) return settle(dir, true);
    const t = turn.current!;
    t.held = false;
    t.to = dir > 0 ? 1 : 0;
    sound("page");
    raf.current = requestAnimationFrame((n) => spin(n));
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // With a finger: it follows, and goes over if it's let go far enough along.
  const grip = useRef<{ x: number; y: number; t: number; on: boolean; dir: 1 | -1 } | null>(null);
  const down = (e: Press) => { if ((e.target as Element).closest("button") || turn.current || calm) return; grip.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, dir: 1 }; };
  const move = (e: Press) => {
    const g = grip.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    if (!g.on) {
      if (Math.abs(e.clientY - g.y) > 14 && Math.abs(dx) < 14) { grip.current = null; return; }
      if (Math.abs(dx) < 9) return;
      g.dir = dx < 0 ? 1 : -1;
      if (!lift(g.dir)) { grip.current = null; return; }
      g.on = true;
      try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* A test finger. */ }
      sound("page", undefined, 0.6);
    }
    const w = hold.current!.clientWidth * 0.95;
    const k = g.dir > 0 ? Math.max(0, -dx) / w : 1 - Math.max(0, dx) / w;
    turn.current!.k = Math.min(1, Math.max(0, k));
    pose(turn.current!.k);
  };
  const up = (e: Press) => {
    const g = grip.current;
    grip.current = null;
    const t = turn.current;
    if (!g?.on || !t) return;
    const v = ((e.clientX - g.x) / Math.max(1, e.timeStamp - g.t)) * -1;
    const over = g.dir > 0 ? t.k > 0.32 || v > 0.45 : t.k > 0.68 && v > -0.45;
    t.to = g.dir > 0 ? (over ? 1 : 0) : over ? 1 : 0;
    t.held = false;
    raf.current = requestAnimationFrame((n) => spin(n));
  };

  // ---- him drawing it ----
  const [drawing, setDrawing] = useState(false);
  const stop = useRef<((quick: boolean) => void) | null>(null);
  const hand = useRef<HTMLDivElement>(null);
  const wire = useRef<SVGPathElement>(null);
  const watch = useCallback((i: number) => {
    const e = all?.[i];
    const [page, layer] = [front.current, wet.current];
    if (!e || !page || !layer || !width.current) return;
    const x = blank(page, width.current);
    layer.width = page.width; layer.height = page.height;
    const l = layer.getContext("2d")!;
    const u = page.width / WIDE;
    const strokes: Stroke[] = strokesOf(e, me.current.mini, me.current.name);
    const finish = () => { stop.current = null; cancelAnimationFrame(raf.current); shush(); l.clearRect(0, 0, layer.width, layer.height); put(page, i, true); setDrawing(false); setSeen((s) => new Set(s).add(e.day)); };
    if (calm) return finish();
    setDrawing(true);
    // A quick page and a busy one both take him about as long as you'd want to sit there.
    const costs = strokes.map(slow);
    const total = costs.reduce((a, b) => a + b, 0);
    const rate = total / Math.min(11, Math.max(6.5, total * 0.62));
    let n = 0; let into = 0; let last = 0; let scratch = 0; let tip: [number, number] = [60, 90];
    const frame = (now: number) => {
      const dt = Math.min(0.06, (now - (last || now)) / 1000);
      last = now;
      let left = dt * rate;
      while (left > 0 && n < strokes.length) {
        const s = strokes[n];
        const pts = s.xy.length / 2 - 1;
        const from = into / costs[n];
        const to = Math.min(1, (into + left) / costs[n]);
        layer.style.mixBlendMode = s.over ? "normal" : "multiply";
        wax(l, s, u, from * pts, to * pts);
        const j = Math.min(pts, Math.round(to * pts)) * 2;
        tip = [s.xy[j], s.xy[j + 1]];
        if (hand.current) hand.current.style.setProperty("--ink", BOX[s.c]);
        if (to < 1) { into += left; left = 0; } else { left -= costs[n] - into; into = 0; press(x, layer, s, u); n += 1; }
      }
      const el = hand.current;
      if (el) {
        const w = hold.current!.clientWidth;
        const [px, py] = [(tip[0] / WIDE) * w, (tip[1] / WIDE) * w];
        el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) rotate(${(-18 + (px / w) * 26).toFixed(1)}deg)`;
        // His antenna, all the way over from wherever he's stood.
        const h = (w * TALL) / WIDE; const him = hold.current!.querySelector<HTMLElement>(".dihim"); const size = him?.offsetWidth ?? w * 0.6; const [bx, by] = [(him?.offsetLeft ?? w * 0.45) + size * 0.435, (him?.offsetTop ?? h - 46) + size * 0.29]; const a = ((-18 + (px / w) * 26 - 90 + 46) * Math.PI) / 180; const [ex, ey] = [px + Math.cos(a) * 56, py + Math.sin(a) * 56];
        wire.current?.setAttribute("d", `M${bx.toFixed(1)} ${by.toFixed(1)}C${(bx + 26).toFixed(1)} ${(by - 90).toFixed(1)} ${(ex + 70).toFixed(1)} ${(ey - 34).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
      }
      scratch -= dt;
      if (scratch <= 0) { sound("scribble", undefined, 0.55); scratch = 0.86; }
      if (n >= strokes.length) { finish(); sound("ding", 5, 0.6); speak("proud"); return; }
      raf.current = requestAnimationFrame(frame);
    };
    stop.current = () => finish();
    raf.current = requestAnimationFrame(frame);
  }, [all, calm]);

  // ---- opening it ----
  const first = useMemo(() => { if (!all?.length) return -1; const i = all.findIndex((e) => !e.read); return i < 0 ? all.length - 1 : i; }, [all]);
  const opened = useRef(false);
  useEffect(() => {
    if (!all || !hold.current) return;
    const fit = () => { const w = fine(hold.current!.clientWidth); if (w === width.current) return; width.current = w; kept.current.clear(); if (!stop.current && !turn.current) { put(front.current, opened.current ? at : -1); } };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(hold.current);
    if (!opened.current && all.length) {
      opened.current = true;
      // The cover first, long enough to look at, and then straight to the page they came for.
      const t = setTimeout(() => {
        if (calm) { setAt(first); return; }
        put(under.current, first); ghost(-1);
        if (under.current) under.current.style.visibility = "";
        setBusy(true);
        turn.current = { dir: 1, k: 0, to: 1, v: 0, held: false };
        sound("unfold", undefined, 0.7);
        const jump = first;
        const run = (now: number, last = now) => { const q = turn.current; if (!q) return; const dt = Math.min(0.04, (now - last) / 1000); q.v += ((1 - q.k) * 60 - q.v * 14) * dt; q.k += q.v * dt; pose(Math.min(1, q.k)); if (q.k > 0.996) { turn.current = null; put(front.current, jump); pose(0); if (under.current) under.current.style.visibility = "hidden"; setAt(jump); return; } raf.current = requestAnimationFrame((n) => run(n, now)); };
        raf.current = requestAnimationFrame((n) => run(n));
      }, 1150);
      return () => { clearTimeout(t); o.disconnect(); };
    }
    return () => o.disconnect();
  }, [all]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (at < 0 || !all) { setBusy(false); return; }
    setBusy(false);
    if (calm) put(front.current, at, true);
    if (owed(at)) watch(at);
    else { const t = setTimeout(() => { done(at - 1); done(at + 1); }, 260); return () => clearTimeout(t); }
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  // Once they've got to the end of the new ones, there's nothing left to tell them about.
  useEffect(() => { if (!all?.length || !all.some((e) => !e.read) || drawing) return; if (all.every((e) => e.read || seen.has(e.day))) { void diaryRead().catch((e: unknown) => oops("diary", e)); read(); } }, [seen, drawing]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the corner ----
  const small = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!reel || !all) return;
    const c = small.current!;
    const S = 420;
    c.width = c.height = S;
    const x = c.getContext("2d")!;
    // Every page there's been, up to twice over the moon, and one frame off each.
    const last = all[all.length - 1]?.page.n ?? 1;
    const n = Math.min(last, REEL * 2);
    const frames = Array.from({ length: n }, (_, i) => { const h = new Hand(i + 3); corner(h, last - n + 1 + i); return h.strokes; });
    let i = 0;
    const show = () => { x.setTransform(1, 0, 0, 1, 0, 0); sheet(x, S, S, false); x.save(); const k = S / 19; x.translate(-81.4 * k, -109.4 * k); for (const s of frames[i % n]) wax(x, s, k); x.restore(); };
    show();
    const t = setInterval(() => { i += 1; if (i >= n * 2 || (calm && i >= 1)) { clearInterval(t); setTimeout(() => setReel(false), 900); return; } show(); if (i % 2) sound("page", undefined, 0.3); }, 105);
    return () => clearInterval(t);
  }, [reel]); // eslint-disable-line react-hooks/exhaustive-deps

  const e = at >= 0 ? all?.[at] : undefined;
  const words = e ? caption(e.page.main) : "";
  const here = e ? thatDay(e.day) : null;
  const share = async () => {
    const c = done(at);
    if (!c || !e) return;
    const out = document.createElement("canvas");
    out.width = 1080; const h = Math.round((1080 * TALL) / WIDE); out.height = h + 200;
    const x = out.getContext("2d")!;
    x.fillStyle = "#0c1236"; x.fillRect(0, 0, out.width, out.height); x.drawImage(c, 0, 0, 1080, h);
    x.textAlign = "center"; x.fillStyle = "#fff3da";
    const said = tr(words); let size = 44; const font = (s: number) => `700 ${s}px "National Park", system-ui`;
    x.font = font(size);
    const lines: string[] = []; for (const w of said.split(" ")) { const q = lines.at(-1); if (q !== undefined && x.measureText(`${q} ${w}`).width < 980) lines[lines.length - 1] = `${q} ${w}`; else lines.push(w); }
    if (lines.length > 2) { size = 34; x.font = font(size); }
    lines.slice(0, 3).forEach((l, i) => x.fillText(l, 540, h + (lines.length > 1 ? 58 : 80) + i * size * 1.18));
    x.fillStyle = "#ffb52e"; x.font = font(28); x.fillText(`${tr("Georgie's diary")}, ${when(e.day)}`, 540, h + 172);
    out.toBlob((b) => { if (b) { sound("shutter"); setPhoto(b); } }, "image/png");
  };
  return (
    <dialog ref={box} className="diary" aria-label="Georgie's diary" onClose={close} onKeyDown={(k: { key: string }) => { if (k.key === "ArrowRight") go(1); if (k.key === "ArrowLeft") go(-1); }}>
      <header><h2>Georgie's diary</h2><button className="b sec" onClick={() => box.current?.close()}>Close</button></header>
      <div className="dimid">
        <div className="dibed" ref={hold} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <canvas ref={under} className="dipage diunder" aria-hidden="true" style={{ visibility: "hidden" }} />
          <div className="dileaf" ref={leaf}><canvas ref={front} className="dipage" role="img" aria-label={e ? `${tr("His drawing:")} ${tr(words)}` : "The front cover, with a picture of himself on it"} /><canvas ref={rear} className="dipage direar" aria-hidden="true" /><i className="dishade" /></div>
          <canvas ref={wet} className="dipage diwet" aria-hidden="true" hidden={!drawing} />
          <i className="dirings" aria-hidden="true" />
          {drawing && <><svg className="diwire" aria-hidden="true"><path ref={wire} /></svg><div className="dihand" ref={hand} aria-hidden="true"><i /></div></>}
          {drawing && <span className="dihim" aria-hidden="true"><MiniPic mini={mini} kind="stand" px={260} /></span>}
          {e && !drawing && !busy && <button className="dicorner" onClick={() => { setReel(true); }} aria-label="Flick the corners" />}
          {reel && <canvas ref={small} className="direel" role="img" aria-label="Him going over the moon, one page at a time" />}
        </div>
        <section className={drawing ? "diwords diwait" : "diwords"} aria-live="polite">
          {!all ? <p role="status">Finding his glasses. He hasn't got glasses.</p> : !all.length ? <><h3>Nothing in it yet</h3><p>He draws a page every night, about something that happened. Come by after eight and there'll be one.</p></> : !e ? <p> </p> : drawing ? <><h3>{when(e.day)}</h3><p role="status">He's drawing it now.</p><button className="b sec" onClick={() => stop.current?.(true)}>Show me the whole thing</button></> : <>
            <h3>{when(e.day)}</h3>
            <p className="disaid">{words}{here ? ` ${tr(HERE_LINE[here])}` : ""}</p>
            <p className="ditake"><img src="/icons/tyrone.webp" alt="Tyrone" /><span>{take(e.page)}</span></p>
          </>}
        </section>
      </div>
      {all && all.length > 0 && <footer>
        <button className="rd" disabled={at <= 0 || busy} onClick={() => go(-1)} aria-label="The page before"><Icon d="M15 5l-7 7 7 7" /></button>
        <button className="b sec" disabled={!e || drawing || busy} onClick={() => { if (e) { setSeen((s) => { const n = new Set(s); n.delete(e.day); return n; }); watch(at); } }}>Watch him draw it</button>
        <button className="b pri" disabled={!e || drawing || busy} onClick={() => void share()}>Save or share</button>
        <button className="rd" disabled={!all || at >= all.length - 1 || busy} onClick={() => go(1)} aria-label="The next page"><Icon d="M9 5l7 7-7 7" /></button>
      </footer>}
      {photo && <Photo blob={photo} name="georgies-diary.png" alt="A page of Georgie's diary" close={() => setPhoto(null)} />}
    </dialog>
  );
}
