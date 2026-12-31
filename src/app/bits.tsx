import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Quirk } from "../lib/home/habits";
import type { Kit, Mini } from "../lib/home/shape";
import { faceOf, picOf } from "./api";
import { critter } from "../lib/home/goods";
import { tr } from "./lang";
import { LETTERS, MOON, TITLE_H, TITLE_W } from "../scene/title-letters";

const whole = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 1 });
const short = new Intl.NumberFormat("en-CA", { notation: "compact", maximumFractionDigits: 1 });
/** 1,234 stays exact; 1.2M does not need to be. */
export const num = (n: number) => (n >= 100_000 ? short.format(n) : whole.format(n));

export function ago(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  return `${Math.floor(h / 24)} days ago`;
}

export const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

type Shot = { pic: Promise<string>; wants: number };
const shots = new Map<string, Shot>();
function shot({ perch: _p, plate: _q, ...mini }: Mini, kind: "face" | "full" | "stand" | "pack" | "wheel" | "back", px: number): Shot {
  const key = `${kind}${px}${JSON.stringify(mini)}`;
  let s = shots.get(key);
  if (!s) {
    const made: Shot = { wants: 0, pic: Promise.resolve("") };
    // Anything nobody's waiting for by the time its turn comes is skipped, so flicking through hats never builds a queue.
    made.pic = import("../scene/mini.js").then((m) => m.shoot(mini, kind, px, () => made.wants > 0));
    made.pic.catch(() => shots.delete(key));
    shots.set(key, made);
    s = made;
  }
  s.wants += 1;
  return s;
}
/** A picture of a mini, taken once and kept for as long as the page is open. */
export const snap = (mini: Mini, kind: "face" | "full" | "stand" | "pack" | "wheel" | "back" = "face", px = 176) => shot(mini, kind, px).pic;
/** Somebody's mini Tyrone, dressed the way they dressed him. Waits until it's nearly on screen before it's drawn. */
export function MiniPic({ mini, kind = "face", px = 176, className = "" }: { mini: Mini; kind?: "face" | "full" | "stand" | "pack" | "wheel" | "back"; px?: number; className?: string }) {
  const el = useRef<HTMLImageElement>(null);
  const [src, setSrc] = useState("");
  const key = JSON.stringify({ ...mini, perch: undefined, plate: undefined });
  useEffect(() => {
    let old = false;
    let mine: Shot | null = null;
    const take = () => { mine = shot(JSON.parse(key) as Mini, kind, px); mine.pic.then((u) => !old && setSrc(u), () => !old && setSrc("/icons/you.webp")); };
    // More than one notice can come at once, and the last of them is the one that's true. Reading only the first left a face blank for good.
    const see = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { see.disconnect(); take(); } }, { rootMargin: "200px" });
    if (el.current) see.observe(el.current);
    return () => { old = true; if (mine) mine.wants -= 1; see.disconnect(); };
  }, [key, kind, px]);
  return <img ref={el} data-him="" className={`mini ${className}${src ? "" : " soon"}`} src={src || BLANK} alt="" draggable={false} />;
}
/** Something out of the photo booth, taken when it's nearly on screen and kept while the page is open. */
export function useShot(key: string, take: (m: typeof import("../scene/mini.js"), wanted: () => boolean) => Promise<string>) {
  const el = useRef<HTMLImageElement>(null);
  const [src, setSrc] = useState("");
  const how = useRef(take);
  how.current = take;
  useEffect(() => {
    let old = false;
    let mine: Shot | null = null;
    setSrc("");
    const see = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      see.disconnect();
      let s = shots.get(key);
      if (!s) { const made: Shot = { wants: 0, pic: Promise.resolve("") }; made.pic = import("../scene/mini.js").then((m) => how.current(m, () => made.wants > 0)); made.pic.catch(() => shots.delete(key)); shots.set(key, made); s = made; }
      s.wants += 1;
      mine = s;
      s.pic.then((u) => !old && setSrc(u), () => undefined);
    }, { rootMargin: "200px" });
    if (el.current) see.observe(el.current);
    return () => { old = true; if (mine) mine.wants -= 1; see.disconnect(); };
  }, [key]);
  return [el, src] as const;
}
/** One of the critters, as grown as theirs is. The drawing stands in until the real one's been taken. */
/** What one of somebody's critters is called: the name they gave it, or what it is. */
export const Called = ({ id, named }: { id: string; named?: Record<string, string> }) => (named?.[id] ? <span translate="no">{named[id]}</span> : <>{critter(id)?.name ?? ""}</>);
export const calledIn = (id: string, named?: Record<string, string>) => named?.[id] || tr(critter(id)?.name ?? "");
export function PetPic({ id, level, px = 160, className = "" }: { id: string; level: number; px?: number; className?: string }) {
  const [el, src] = useShot(`pet${px}${id}${level}`, (m, w) => m.shootPet(id, level, px, w));
  return <img ref={el} className={`pet ${className}`} src={src || `/critters/face/${id}.webp`} alt="" loading="lazy" draggable={false} />;
}
/** Him in the middle of one of his habits, in his own paint. */
export function HabitPic({ q, mini, px = 400, className = "" }: { q: Quirk; mini: Mini; px?: number; className?: string }) {
  const look = JSON.stringify({ ...mini, perch: undefined, plate: undefined });
  const [el, src] = useShot(`habit${px}${q.id}${q.k}${q.pal ?? ""}${look}`, (m, w) => m.shootHabit(q, JSON.parse(look) as Mini, px, w));
  return <img ref={el} className={`habitpic ${className}${src ? "" : " soon"}`} src={src || BLANK} alt="" draggable={false} />;
}
/** A backpack on its own, from the front. */
export function BagPic({ kit, px = 220 }: { kit: Kit; px?: number }) {
  const [el, src] = useShot(`bag${px}${kit.pack}${kit.main}${kit.flap}${kit.patch}${kit.lv ?? 1}`, (m, w) => m.shootBag(kit, px, w));
  return <img ref={el} className={`mini${src ? "" : " soon"}`} src={src || BLANK} alt="" draggable={false} />;
}
export const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'/%3E";
/** Somebody's picture: their mini, or their photo if that's what they chose to show. Whatever's sitting on it comes too. */
export function Face({ u, face, mini }: { u: string; face?: string; mini?: Mini }) {
  const [bad, setBad] = useState(false);
  const url = u === "tyrone" ? "/icons/tyrone.webp" : bad ? "" : faceOf(u, face);
  const pic = !url && mini ? <MiniPic mini={mini} className="mug" /> : <img className="mug" src={url || "/icons/you.webp"} alt="" loading="lazy" draggable={false} onError={() => !bad && setBad(true)} />;
  return mini?.perch ? <span className={`perched${url ? " round1" : ""}`}>{pic}<Perch k={mini.perch} /></span> : pic;
}
/** Eight moons, one of them always the same for the same name. */
const MOONS = ["#ffc13a,#a4501c", "#7fd8ff,#24569c", "#ff9ec0,#93285e", "#9df0c0,#1c6e5c", "#c7a6ff,#5a2fa0", "#ffb08a,#9a2f2a", "#f3e6b0,#7a6420", "#a9c1ff,#33409c"];
const moonFor = (name: string) => { let h = 7; for (const c of name) h = (h * 31 + c.codePointAt(0)!) >>> 0; return MOONS[h % MOONS.length]; };
/** Somebody from a LIVE: their page's picture if they've one here, else the one on their TikTok, else their first letter on a moon. Never a blank. */
export function Mug({ who }: { who: { name: string | null; u?: string; mini?: Mini; face?: string; pic?: string } }) {
  const [bad, setBad] = useState("");
  if (who.mini) return <Face u={who.u ?? ""} face={who.face} mini={who.mini} />;
  if (who.pic && bad !== who.pic) return <img className="mug" src={picOf(who.pic)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad(who.pic!)} />;
  const first = who.name ? [...who.name.replace(/^[\s@._-]+/, "")][0] ?? "" : "";
  return <i className={`mug letter${first ? "" : " nofirst"}`} style={{ "--moon": moonFor(who.name ?? "") } as CSSProperties} aria-hidden="true" translate="no"><u>{/[\p{L}\p{N}]/u.test(first) ? first.toUpperCase() : first}</u></i>;
}
/** A critter from Moon Club, or something of their own, sat on the edge of a picture. */
export function Perch({ k }: { k: string }) {
  if (k.startsWith("c-")) return <img className="pq pq-c" src={`/critters/${k.slice(2)}.webp`} alt="" loading="lazy" draggable={false} />;
  if (k === "moons" || k === "flies") return <i className={`pq pq-${k}`} aria-hidden="true"><u /><u /><u /></i>;
  const art: Record<string, ReactNode> = {
    antlers: <g fill="none" stroke="url(#hide)" strokeWidth="6" strokeLinecap="round"><path d="M40 34C34 26 22 24 16 10M27 22C20 22 14 20 9 15M33 27c-2-6-2-12 1-19" /><path d="M60 34c6-8 18-10 24-24M73 22c7 0 13-2 18-7M67 27c2-6 2-12-1-19" /></g>,
    toque: <><path d="M20 34c0-20 12-28 30-28s30 8 30 28z" fill="#c4182f" /><path d="M31 34c0-14 3-22 9-26M50 34V6M69 34c0-14-3-22-9-26" stroke="#8d0d20" strokeWidth="3" fill="none" /><rect x="15" y="28" width="70" height="13" rx="6.5" fill="#fff3da" /><circle cx="50" cy="6" r="8" fill="#fff3da" /></>,
    dish: <><path d="M50 36V26" stroke="#8a4a1c" strokeWidth="6" /><path d="M24 6c2 18 16 28 36 24z" fill="url(#hide)" /><path d="M42 18l14-12" stroke="#ffe6ae" strokeWidth="4" strokeLinecap="round" /><circle cx="58" cy="5" r="5" fill="#ff4f7a" className="blip" /></>,
  };
  return art[k] ? <svg className="pq pq-s" viewBox="0 0 100 44" aria-hidden="true"><defs><linearGradient id="hide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe6ae" /><stop offset="1" stopColor="#a8642c" /></linearGradient></defs>{art[k]}</svg> : null;
}
/** How a name's written: on the strip they picked, or in their own ink if it's plain. */
export const plate = (ink: string, m?: Mini) => (m?.plate ? `np np-${m.plate}` : `k-${ink}`);

/** An eye, with the sky in it. */
export const EYE = "M2.500 12C5 7.500 8.300 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.800 6.500-9.500 6.500S5 16.500 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z";
/** Under the view while they're stood in the middle of it, looking about. */
export function Gazing({ done }: { done(): void }) {
  return <div className="gazebar"><p>Drag to look anywhere, right up to the sky. Pinch to bring it closer, tap for a shooting star.</p><button type="button" className="b pri" onClick={done}>Done</button></div>;
}
/** A number that rolls to its next value instead of jumping. */
export function Count({ to }: { to: number }) {
  const [shown, setShown] = useState(to);
  const from = useRef(to);
  useEffect(() => {
    const a = from.current;
    if (a === to) return;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) {
      from.current = to;
      setShown(to);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      const v = k === 1 ? to : Math.round(a + (to - a) * (1 - (1 - k) ** 3));
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{num(shown)}</>;
}

export function Figures({ items }: { items: [string, number][] }) {
  return (
    <dl className="figs">
      {items.map(([name, n]) => (
        <div key={name}><dd><Count to={n} /></dd><dt>{name}</dt></div>
      ))}
    </dl>
  );
}

export function Pick<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [NoInfer<T>, string][]; onPick(v: NoInfer<T>): void }) {
  return (
    <div className="pick" role="group" aria-label={label} data-nodrag="">
      {options.map(([v, name]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{name}</button>
      ))}
    </div>
  );
}

/** Drawn flat straight away. When the scene is ready, solid letters take its place. */
export function Wordmark() {
  return (
    <svg viewBox={`0 0 ${TITLE_W} ${TITLE_H}`} role="img" aria-label="Moon Squad">
      {LETTERS.map((l, i) => <path key={i} d={l.d} transform={`translate(${l.x} ${TITLE_H - l.y}) scale(1 -1)`} />)}
      <path className="cres" d={MOON.d} transform={`translate(${MOON.x} ${TITLE_H - MOON.y}) scale(1 -1)`} />
    </svg>
  );
}
/** A card that slides over the app, with its own way out. */
export function Sheet({ title, close, busy, className = "", children }: { title: string; close(): void; busy?: boolean; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} className={`lore sheet ${className}`} aria-label={title} onCancel={(e: { preventDefault(): void }) => busy && e.preventDefault()} onClose={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) close(); /* Not something opened on top of it. */ }}><header><h2>{title}</h2><button aria-label="Close" disabled={busy} onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>{children}</dialog>;
}
/** Something worth having that isn't worth looking at every time. Nothing inside it loads until it's opened. */
export function Fold({ title, side = "", open = false, children }: { title: string; /** A word or a number on the right. */ side?: string; open?: boolean; children: ReactNode }) {
  const [on, setOn] = useState(open);
  return <section className="fold"><h3><button aria-expanded={on} onClick={() => setOn(!on)}><span>{title}</span>{side && <small translate="no">{side}</small>}<Icon d="M6 9l6 6 6-6" /></button></h3>{on && <div>{children}</div>}</section>;
}
