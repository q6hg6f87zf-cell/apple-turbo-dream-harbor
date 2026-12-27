import { Children, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Icon } from "./bits";
import { drawMoonCard } from "./moonart";
import { phaseInfo, type Phase } from "./rank";

/**
 * A card you can hold. It tilts to the pointer, the foil follows the light, and a tap turns it over.
 * `spin` lets a sideways drag roll it right round; leave it off inside a row that scrolls sideways.
 */
export function FoilCard({ label, tone, foil = 0.5, art, pop, front, back, spin = false }: { label: string; tone: string; foil?: number; art: ReactNode; pop?: ReactNode; front: ReactNode; back: ReactNode; spin?: boolean }) {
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
    <div ref={el} className={`fc t-${tone}${spin ? " spin" : ""}`} data-nodrag="" style={{ "--f": foil } as CSSProperties}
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
    const see = new IntersectionObserver(([hit]) => {
      if (!hit.isIntersecting) return;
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
