import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as Point } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { FULL, glowOf, GRAIN, JAR, jarOpen, roomFor, topUp } from "../lib/home/dust";
import type { Mini } from "../lib/home/shape";
import type { PourStage } from "../scene/pour.js";
import { Icon, MiniPic, num } from "./bits";
import { pouring, sound, speak, wake } from "./chirps";
import { rest } from "./rest";
import { lasts } from "./Roam";

/** Seconds of holding for each Moon Dust, and for the whole of Tyrone's jar. */
const EACH = 0.42;
const HIS = 3.4;
type Props = { mini: Mini; bag: Bag; act(a: Act): Promise<Gave | null>; still: boolean; close(): void; /** Where to get more dust. */ earn(): void };
/** Pouring Moon Dust on his antenna. You hold, Tyrone pours, and it's only spent once you let go. */
export function Pour({ mini, bag, act, still, close, earn }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<PourStage | null>(null);
  const [flat, setFlat] = useState(false);
  const [open] = useState(() => { const now = Date.now(); return { his: jarOpen(bag.fuel, bag.dust, now), out: glowOf(bag.fuel, now) <= 0, first: bag.fuel.at === 0 }; });
  /** What's gone in during this hold: whole Moon Dust, or how far through his jar. */
  const [n, setN] = useState(0);
  const [on, setOn] = useState(false);
  const [end, setEnd] = useState<"" | "his" | "full">("");
  const now = Date.now();
  const s = useRef({ bag, time: 0, on: false, busy: false, ended: false });
  s.current.bag = bag;
  const room = roomFor(bag.fuel, now);
  const most = Math.min(room, bag.dust);
  const ahead = !open.his && n ? topUp(bag.fuel, now, n * GRAIN) : bag.fuel;

  useEffect(() => { box.current?.showModal(); rest.on += 1; return () => { rest.on -= 1; pouring(false); }; }, []);
  useEffect(() => {
    let dead = false;
    let mine: PourStage | null = null;
    void import("../scene/pour.js").then((m) => m.makePour(canvas.current!, JSON.parse(JSON.stringify(mini)) as Mini, { calm: still || matchMedia("(prefers-reduced-motion:reduce)").matches, tyrones: open.his, easy: (navigator.hardwareConcurrency || 8) < 5 })).then((p) => {
      if (dead) return p.dispose();
      mine = stage.current = p;
      if (/^(localhost|127\.)/.test(location.hostname)) (window as unknown as { pour?: PourStage }).pour = p;
      p.start(glowOf(s.current.bag.fuel, Date.now()), open.his ? JAR / FULL : 1);
      p.on(() => speak("wow"));
    }).catch(() => { if (!dead) setFlat(true); });
    return () => { dead = true; mine?.dispose(); stage.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Spends what's been poured. If it doesn't take, he goes back to what he really has. */
  const settle = async (count: number) => {
    const q = s.current;
    if (q.busy || !count) return;
    q.busy = true;
    const g = await act(open.his ? { do: "jar" } : { do: "pour", n: count });
    q.busy = false;
    q.time = 0;
    setN(0);
    if (!g) { stage.current?.start(glowOf(q.bag.fuel, Date.now()), 1); return; }
    const brim = roomFor(q.bag.fuel, Date.now()) < 1;
    if ((open.his || brim) && !q.ended) { q.ended = true; setEnd(open.his ? "his" : "full"); stage.current?.done(); sound("glass"); speak("proud"); }
  };
  const settling = useRef(settle);
  settling.current = settle;
  const hold = (yes: boolean) => {
    const q = s.current;
    if (yes === q.on || (yes && (q.busy || q.ended || (!open.his && most < 1)))) return;
    q.on = yes;
    setOn(yes);
    stage.current?.pour(yes);
    pouring(yes);
    if (yes) wake();
    else if (!open.his) void settling.current(Math.min(most, Math.max(1, Math.floor(q.time / EACH))));
  };
  const holding = useRef(hold);
  holding.current = hold;
  const cap = useRef(most);
  cap.current = most;
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    let last = 0;
    const from = glowOf(s.current.bag.fuel, Date.now());
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      // Nothing's counted until it's really coming out of the jar.
      if (stage.current && !stage.current.flowing) return;
      const q = s.current;
      q.time += dt;
      if (open.his) {
        const k = Math.min(1, q.time / HIS);
        setN(k);
        stage.current?.level((JAR / FULL) * k);
        if (k >= 1) { holding.current(false); void settling.current(1); }
        return;
      }
      const c = Math.min(cap.current, q.time / EACH);
      setN(Math.floor(c));
      stage.current?.level(Math.min(1, from + (c * GRAIN) / FULL));
      if (c >= cap.current) holding.current(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, open.his]);

  const grab = (e: Point<HTMLElement>) => { if ((e as unknown as MouseEvent).button) return; e.currentTarget.setPointerCapture?.(e.pointerId); hold(true); };
  const move = (e: Point<HTMLElement>) => { if (s.current.on) stage.current?.sway((e.clientX / innerWidth - 0.5) * 2); };
  const drop = () => { stage.current?.sway(0); hold(false); };
  const keys = { onPointerDown: grab, onPointerMove: move, onPointerUp: drop, onPointerCancel: drop, onContextMenu: (e: { preventDefault(): void }) => e.preventDefault() };
  const broke = !open.his && !end && bag.dust < 1 && !n && room > 0;
  const full = !open.his && !end && room < 1 && !n;
  const line = end === "his" ? "Nobody runs on empty here." : end === "full" ? "Full to the brim." : full ? "He's full to the brim." : on || n ? (open.his ? "Easy does it." : lasts(ahead, now)) : open.out ? (open.first ? "He's not got a speck of dust in him." : "He's right out of dust.") : lasts(bag.fuel, now);
  return (
    <dialog ref={box} className={`pourover${flat ? " flat" : ""}`} aria-label="Moon Dust for Georgie" onClose={(e: { target: unknown; currentTarget: unknown }) => e.target === e.currentTarget && close()}>
      {flat ? <div className="pourflat"><MiniPic mini={mini} kind="full" px={420} /></div> : <canvas ref={canvas} {...keys} />}
      <button type="button" className="pourshut" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button>
      <div className="pourfoot">
        <h2 role="status">{line}</h2>
        <p>{end || full ? lasts(bag.fuel, now) : open.his ? "This one's on Tyrone." : <><img src="/icons/dust.webp" alt="" /><b translate="no">{num(bag.dust - n)}</b> Moon Dust</>}</p>
        {end || full ? <button type="button" className="b pri" onClick={() => box.current?.close()}>Done</button>
          : broke ? <button type="button" className="b pri" onClick={() => { box.current?.close(); earn(); }}>Get more dust</button>
          : <button type="button" className={`b pri pourhold${on ? " on" : ""}`} style={{ "--in": open.his ? n : most ? n / most : 0 } as CSSProperties} {...keys} onKeyDown={(e: { key: string; repeat: boolean; preventDefault(): void }) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) hold(true); } }} onKeyUp={(e: { key: string }) => (e.key === " " || e.key === "Enter") && hold(false)}><span>{on ? "Pouring" : "Hold to pour"}</span></button>}
      </div>
    </dialog>
  );
}
