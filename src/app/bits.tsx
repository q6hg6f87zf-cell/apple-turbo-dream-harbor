import { useEffect, useRef, useState } from "react";
import { faceOf } from "./api";
import { LETTERS, TITLE_H } from "../scene/title-letters";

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

/** Somebody's picture. Their critter stands in until they make one. */
export function Face({ u, face, pet }: { u: string; face?: string; pet?: string }) {
  const [bad, setBad] = useState(false);
  const url = !bad && faceOf(u, face);
  return <img className={url ? "mug" : "mug pet"} src={url || (u === "tyrone" ? "/icons/tyrone.webp" : pet ? `/critters/face/${pet}.webp` : "/icons/you.webp")} alt="" loading="lazy" draggable={false} onError={() => url && setBad(true)} />;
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

export function Pick<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick(v: T): void }) {
  return (
    <div className="pick" role="group" aria-label={label} data-nodrag="">
      {options.map(([v, name]) => (
        <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{name}</button>
      ))}
    </div>
  );
}

/** Drawn flat straight away. When the scene is ready, solid letters take its place. */
export function Wordmark() {
  return (
    <svg viewBox={`0 0 1000 ${TITLE_H}`} role="img" aria-label="Moon Squad">
      {LETTERS.map((l, i) => <path key={i} d={l.d} transform={`translate(${l.x} ${TITLE_H - l.y}) scale(1 -1)`} />)}
    </svg>
  );
}
