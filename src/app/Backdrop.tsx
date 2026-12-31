import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DESIGNS, season, type Backdrop as Back } from "../lib/home/backdrop";
import { mediaUrl } from "./api";
import { isMoving, paintOnce, run } from "./backpaint";
import type { Spot } from "./skymap";

/** The picture behind a wallpaper, if it is one. They come in two shapes, one for each way of holding a phone. */
export const pictureOf = (b: Back, wide = false): string => (b.k === "photo" ? mediaUrl(b.photo ?? "") : b.k.startsWith("place:") ? `/places/${wide ? "" : "tall/"}${b.k.slice(6)}.webp` : season(b.k) ? `/camp/${b.k.slice(7)}${wide ? "-w" : ""}.webp` : "");
/** What stands for it in a small square. The living ones can't be painted that small, so they've had their picture taken. */
export const smallOf = (b: Back): string => (b.k === "photo" ? mediaUrl(b.photo ?? "", true) : b.k.startsWith("place:") ? `/places/tall/s-${b.k.slice(6)}.webp` : season(b.k) ? `/camp/${b.k.slice(7)}-s.webp` : ["stars", "aurora", "lanterns", "moon"].includes(b.k) ? `/camp/w-${b.k}.webp` : "");

/** A wallpaper, filling whatever it's put in. Everything's told to screen readers by whoever picks it, so this says nothing. */
export function Backdrop({ b, still = false, spot = null, lang, aim, mid }: { b: Back; /** Where there's room to see something: down from the top, and across from the left, 0 to 1. */ aim?: number; mid?: number; /** Pause is on, or something's covering it. */ still?: boolean; spot?: Spot | null; lang?: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  const pic = useRef<HTMLImageElement>(null);
  const held = useRef(still);
  held.current = still;
  // Something's open on top of it, like the GIFs: it holds still, so the phone has its hands free for that.
  const rest = () => { if (held.current) return true; const over = [...document.querySelectorAll<HTMLElement>("dialog[open]")].pop(); return Boolean(over && c.current && !("see" in over.dataset) && !over.contains(c.current)); };
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  // Goes by the shape of what it's filling, not the phone: the little preview's tall whichever way the phone is.
  useLayoutEffect(() => { const el = box.current; if (!el) return; const on = () => { if (el.clientHeight) setWide(el.clientWidth / el.clientHeight > 0.8); }; on(); const see = new ResizeObserver(on); see.observe(el); return () => see.disconnect(); }, []);
  const s = season(b.k);
  const src = pictureOf(b, wide);
  const flat = DESIGNS.some(([k]) => k === b.k);
  const [lat, lon] = [spot?.lat, spot?.lon];
  useEffect(() => {
    const el = c.current;
    if (!el) return;
    const o = { c: b.c, c2: b.c2, lang, aim, mid, spot: lat === undefined || lon === undefined ? null : { lat, lon } };
    if (flat) { const again = new ResizeObserver(() => paintOnce(el, b.k, o)); again.observe(el); return () => again.disconnect(); }
    if (isMoving(b.k)) return run(el, { k: b.k }, o, rest);
    if (s) {
      // Where the painted fire has ended up, now the picture's been cut to fit.
      const fire = (): [number, number, number] | null => { const i = pic.current; if (!i?.naturalWidth) return null; const [w, h] = [el.clientWidth, el.clientHeight]; const k = Math.max(w / i.naturalWidth, h / i.naturalHeight); const [iw, ih] = [i.naturalWidth * k, i.naturalHeight * k]; return [w / 2, (h - ih) * (wide ? 0.35 : 0.7) + ih * s.fire[wide ? 1 : 0], wide ? ih * 0.62 : iw * 0.62]; };
      return run(el, { air: s.air }, { ...o, fire }, rest);
    }
  }, [b.k, b.c, b.c2, flat, s, wide, lat, lon, lang, aim, mid]);
  return (
    <div ref={box} className={`backdrop${s ? " camp" : ""}${wide ? " lying" : ""}`} aria-hidden="true">
      {src && <img ref={pic} src={src} alt="" draggable={false} style={{ filter: b.blur ? `blur(${b.blur}px)` : undefined, transform: b.blur ? `scale(${1 + b.blur / 160})` : undefined }} />}
      {(flat || isMoving(b.k) || s) && <canvas ref={c} />}
      {Boolean(b.dim) && <i style={{ opacity: (b.dim ?? 0) / 100 }} />}
    </div>
  );
}
/** One small enough to pick from. */
export function BackPic({ b }: { b: Back }) {
  const c = useRef<HTMLCanvasElement>(null);
  const src = smallOf(b);
  useEffect(() => { const el = c.current; if (!el) return; const eye = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; eye.disconnect(); paintOnce(el, b.k, { c: b.c, c2: b.c2 }); }); eye.observe(el); return () => eye.disconnect(); }, [b.k, b.c, b.c2]);
  return src ? <img src={src} alt="" loading="lazy" draggable={false} /> : <canvas ref={c} />;
}
