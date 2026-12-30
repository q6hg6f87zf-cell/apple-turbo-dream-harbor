import { Children, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { item } from "../lib/home/goods";
import type { Look, Standing } from "../lib/home/shape";
import { GLYPH, type Chart } from "../lib/home/stars";
import { Icon, MiniPic, num } from "./bits";
import { drawMoonCard } from "./moonart";
import { clubs, phaseInfo, phaseOf, type Phase } from "./rank";
import { drawScene } from "./scenes";

/**
 * A card you can hold. It tilts to the pointer, the foil follows the light, and a tap turns it over.
 * `spin` lets a sideways drag roll it right round; leave it off inside a row that scrolls sideways.
 */
export function FoilCard({ label, tone, extra = "", foil = 0.5, art, pop, front, back, spin = false }: { label: string; tone: string; /** More classes: the frame and the foil pattern. */ extra?: string; foil?: number; art: ReactNode; pop?: ReactNode; front: ReactNode; back: ReactNode; spin?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [turned, setTurned] = useState(false);
  const turns = useRef(0);
  const drag = useRef<null | { x: number; id: number; on: boolean; from: number }>(null);
  const put = (vars: Record<string, string>) => {
    for (const [k, v] of Object.entries(vars)) el.current?.style.setProperty(k, v);
  };
  const rest = useCallback(() => put({ "--tx": "0deg", "--ty": "0deg", "--turn": `${turns.current * 180}deg` }), []);
  const flip = (by = 1) => {
    turns.current += by;
    setTurned(Math.abs(turns.current) % 2 === 1);
    rest();
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d && d.id === e.pointerId && spin) {
      const dx = e.clientX - d.x;
      if (!d.on && Math.abs(dx) > 8) {
        d.on = true;
        el.current?.setPointerCapture(e.pointerId);
        el.current?.classList.add("held");
      }
      if (d.on) {
        put({ "--turn": `${d.from + dx * 0.75}deg`, "--mx": `${50 + dx / 3}%` });
        return;
      }
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    put({ "--ty": `${(x - 0.5) * 30}deg`, "--tx": `${(0.5 - y) * 24}deg`, "--mx": `${x * 100}%`, "--my": `${y * 100}%` });
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    el.current?.classList.remove("held");
    if (d?.on) {
      const n = Math.round((d.from + (e.clientX - d.x) * 1.1) / 180);
      flip(n - turns.current);
      spun.current = e.timeStamp;
    } else if (e.pointerType !== "mouse") rest();
  };
  const spun = useRef(-1000);
  return (
    <div ref={el} className={`fc t-${tone} ${extra}${spin ? " spin" : ""}`} data-nodrag="" style={{ "--f": foil } as CSSProperties}
      onPointerDown={(e) => { drag.current = { x: e.clientX, id: e.pointerId, on: false, from: turns.current * 180 }; }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => !drag.current?.on && rest()}>
      <div className="fc-in">
        <div className="side" aria-hidden={turned}>
          <div className="face">{art}<i className="foil" /><i className="glare" /></div>
          {pop && <div className="pop">{pop}</div>}
          <div className="ink">{front}</div>
        </div>
        <div className="side back" aria-hidden={!turned}>
          <div className="face"><i className="foil" /><i className="glare" /></div>
          <div className="ink">{back}</div>
        </div>
      </div>
      <button className="turn" aria-label={`${label}. Turn the card over`} aria-pressed={turned} onClick={(e) => { if (e.timeStamp - spun.current > 120) flip(); }} />
    </div>
  );
}

/** The moon on a squad card, painted when it first comes near the screen. */
export function MoonArt({ phase, seed }: { phase: Phase; seed: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = c.current;
    if (!el) return;
    const see = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      see.disconnect();
      void drawMoonCard(el, phase, seed);
    }, { rootMargin: "300px" });
    see.observe(el);
    return () => see.disconnect();
  }, [phase, seed]);
  return <canvas ref={c} aria-hidden="true" />;
}

export function PhaseCard({ phase, name, sub, seed, back, spin }: { phase: Phase; name: string; sub: string; seed: string; back: ReactNode; spin?: boolean }) {
  const info = phaseInfo(phase);
  return (
    <FoilCard label={`${name}, ${info.name} card`} tone={phase} foil={info.foil} spin={spin} art={<MoonArt phase={phase} seed={seed} />}
      front={<><strong style={{ "--n": Math.max(7, name.length) } as CSSProperties}>{name}</strong><span>{sub}</span></>} back={back} />
  );
}

export function SceneArt({ scene, seed }: { scene: string; seed: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (c.current) drawScene(c.current, scene, seed); }, [scene, seed]);
  return <canvas ref={c} aria-hidden="true" />;
}
/** A member's own card: their mini in front of the scene, frame and foil they've earned. */
export function SquadCard({ name, look, standing, seed, spin, since, birthday, stars }: { name: string; look: Look; standing: Standing | null; seed: string; spin?: boolean; since?: string; birthday?: { month: number; day: number } | null; stars?: Chart | null }) {
  const phase = phaseOf(standing?.points ?? null, standing?.squadRank ?? null);
  const info = phaseInfo(phase);
  const club = clubs(standing?.points ?? 0);
  const title = look.card.title === "none" ? (club.now ? `${num(club.now)} Club` : info.name) : item(`title:${look.card.title}`)?.name;
  return (
    <FoilCard label={`${name}'s ${info.name} card`} tone={phase} extra={`squad fr-${look.card.frame} fo-${look.card.foil}`} foil={look.card.foil === "soft" ? Math.max(0.3, info.foil) : 1} spin={spin}
      art={look.card.scene === "moon" ? <MoonArt phase={phase} seed={seed} /> : <SceneArt scene={look.card.scene} seed={seed} />}
      pop={<><MiniPic mini={look.mini} kind="full" px={460} />{look.pet && <img className="pal" src={`/critters/face/${look.pet}.webp`} alt="" />}</>}
      front={<>{stars && <u className="glyphs" translate="no" aria-hidden="true">{[stars.sun, stars.moon, stars.rising].map((s, i) => s && <i key={i}>{GLYPH[s]}</i>)}</u>}<strong className={`f-${look.font}`} translate="no" style={{ "--n": Math.max(7, name.length) } as CSSProperties}>{name}</strong><span>{title}</span></>}
      back={<><b>{info.name}</b><p>{standing ? `${num(standing.points)} Moon Points, number ${num(standing.squadRank)} in the squad.` : info.how}</p>{standing && <p>{num(standing.lives)} {standing.lives === 1 ? "LIVE" : "LIVEs"} so far.</p>}{birthday && <p>Birthday <span translate="no">{new Date(2000, birthday.month - 1, birthday.day).toLocaleDateString(document.documentElement.lang || "en", { month: "long", day: "numeric" })}</span></p>}{stars && <p>{stars.sun} sun{stars.moon && <>, {stars.moon} moon</>}{stars.rising && <>, {stars.rising} rising</>}</p>}<span>{since ? `On the porch since ${new Date(since).toLocaleDateString("en-CA", { month: "long", year: "numeric" })}.` : "The stars are yours alone."}</span></>} />
  );
}

/** Cards standing in a row. The one in the middle faces you, the rest turn away. */
export function Flow({ label, size, children }: { label: string; size: number; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const n = Children.count(children);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let raf = 0;
    const set = () => {
      raf = 0;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let near = 1e9;
      [...el.children].forEach((c, i) => {
        const k = c as HTMLElement;
        const off = (k.offsetLeft + k.offsetWidth / 2 - mid) / k.offsetWidth;
        const o = Math.max(-1.4, Math.min(1.4, off));
        k.style.setProperty("--o", o.toFixed(3));
        k.style.setProperty("--d", Math.abs(o).toFixed(3));
        if (Math.abs(off) < near) [near, best] = [Math.abs(off), i];
      });
      setAt(best);
    };
    const later = () => (raf ||= requestAnimationFrame(set));
    set();
    el.addEventListener("scroll", later, { passive: true });
    const size = new ResizeObserver(later);
    size.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", later);
      size.disconnect();
    };
  }, [n]);
  const to = (i: number) => {
    const el = row.current;
    const c = el?.children[i] as HTMLElement | undefined;
    if (el && c) el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div className="flowbox" style={{ "--w": `${size}px` } as CSSProperties}>
      <div className="flow" ref={row} role="group" aria-label={label} data-nodrag="">{Children.map(children, (c) => <div className="slot">{c}</div>)}</div>
      <div className="nav">
        <button aria-label={`${label}: back one`} disabled={at === 0} onClick={() => to(at - 1)}><Icon d="M15 4l-8 8 8 8" /></button>
        <span aria-hidden="true">{at + 1} of {n}</span>
        <button aria-label={`${label}: next one`} disabled={at === n - 1} onClick={() => to(at + 1)}><Icon d="M9 4l8 8-8 8" /></button>
      </div>
    </div>
  );
}
