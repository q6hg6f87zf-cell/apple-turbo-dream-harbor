import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { critter } from "../lib/home/goods";
import type { Gave } from "../lib/home/bag";
import { MELT, moonOdds, unmet } from "../lib/home/moonegg";
import type { MoonEgg } from "../scene/moonegg.js";
import type { Club as Purse } from "./api";
import { Called, Icon, num } from "./bits";
import { arm, ready, sound, still } from "./chirps";
import type { Do } from "./Club";
import { motes } from "./motes";
import { buzz } from "./sound";

/**
 * The Moon Egg gets the whole screen. Five eggs melt into one, and then it hatches, and when it's a legendary that's the biggest
 * thing that happens in Moon Club. The picture's drawn by scene/moonegg.js. This is the words, the sounds and who comes out.
 */
type Stage = /** Five of them, and what they'd be worth. */ "five" | "melt" | /** One Moon Egg. */ "egg" | "hatch" | /** Who it was. */ "out";
const calmly = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/** The two chances, side by side. They're this person's own, so they change as their collection fills up. */
export function MoonOdds({ met }: { met: Record<string, number> }) {
  const odds = moonOdds(met);
  return (
    <dl className="modds">
      <div className="t-rare"><dt>Rare</dt><dd>{odds.rare}%</dd></div>
      <div className="t-legendary"><dt>Legendary</dt><dd>{odds.legendary}%</dd></div>
    </dl>
  );
}

/** The shell, going everywhere. Bits of a curved thing, pearl one side and dark the other. */
function shards(canvas: HTMLCanvasElement, x0: number, y0: number, size: number, gold: boolean) {
  const x = canvas.getContext("2d");
  if (!x) return () => undefined;
  const D = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * D); canvas.height = Math.round(innerHeight * D);
  const r = (a: number, b: number) => a + Math.random() * (b - a);
  const bits = Array.from({ length: 34 }, () => {
    const a = r(0, Math.PI * 2), v = r(0.5, 1) * size * 5.2, s = r(0.07, 0.24) * size, n = 3 + Math.floor(r(0, 3));
    return { x: x0 + Math.cos(a) * size * 0.5, y: y0 + Math.sin(a) * size * 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v - size * 1.6, z: r(0.7, 1.7), rot: r(0, 6), spin: r(-7, 7), tip: r(0, 6), tum: r(-9, 9), pts: Array.from({ length: n }, (_, i) => { const q = (i + r(-0.3, 0.3)) / n * Math.PI * 2; return [Math.cos(q) * s * r(0.7, 1.15), Math.sin(q) * s * r(0.6, 1.1)]; }) };
  });
  let raf = 0, last = performance.now(), t = 0;
  const go = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000); last = now; t += dt;
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vx *= 1 - dt * 1.1; b.vy = b.vy * (1 - dt * 1.1) + size * 7 * dt; b.x += b.vx * dt * b.z; b.y += b.vy * dt * b.z; b.rot += b.spin * dt; b.tip += b.tum * dt;
      const flat = Math.cos(b.tip), g = x.createLinearGradient(-size * 0.15, -size * 0.15, size * 0.15, size * 0.15);
      if (flat > 0) { g.addColorStop(0, "#fffaf0"); g.addColorStop(0.5, "#d9d3ea"); g.addColorStop(1, "#9a97c4"); } else { g.addColorStop(0, gold ? "#ffd780" : "#c9a4ff"); g.addColorStop(1, gold ? "#8a4a12" : "#3a1c86"); }
      x.save(); x.translate(b.x, b.y); x.rotate(b.rot); x.scale(b.z, b.z * (0.18 + 0.82 * Math.abs(flat))); x.globalAlpha = Math.max(0, Math.min(1, (1.9 - t) * 2));
      x.beginPath(); b.pts.forEach(([px, py], i) => { const [nx, ny] = b.pts[(i + 1) % b.pts.length]; if (!i) x.moveTo(px, py); x.quadraticCurveTo((px + nx) * 0.58, (py + ny) * 0.58, nx, ny); }); x.closePath(); x.fillStyle = g; x.fill(); x.strokeStyle = gold ? "#fff0c0" : "#efe2ff"; x.lineWidth = 1.2; x.stroke(); x.restore();
    }
    if (t < 1.95) raf = requestAnimationFrame(go); else x.clearRect(0, 0, innerWidth, innerHeight);
  };
  raf = requestAnimationFrame(go);
  return () => cancelAnimationFrame(raf);
}

export function MoonRite({ start, purse, act, name, show, close }: { /** With five eggs to melt, or with a Moon Egg to hatch. */ start: "five" | "egg"; purse: Purse; act: Do; /** Somewhere to give a new one its name. */ name(id: string): ReactNode; show(id: string): void; close(): void }) {
  const { bag } = purse;
  const box = useRef<HTMLDialogElement>(null), view = useRef<HTMLCanvasElement>(null), air = useRef<HTMLCanvasElement>(null), spot = useRef<HTMLDivElement>(null);
  const scene = useRef<MoonEgg | null>(null);
  const due = useRef<ReturnType<typeof setTimeout>[]>([]);
  const over = useRef<(() => void) | null>(null);
  const stop = useRef<() => void>(() => undefined);
  const [stage, setStage] = useState<Stage>(start);
  const [got, setGot] = useState<Gave | null>(null);
  const [busy, setBusy] = useState(false);
  /** Two taps can land before the button's gone gray, so this is what stops the second. */
  const held = useRef(false);
  const [trouble, setTrouble] = useState("");
  const [line, setLine] = useState("");
  const [lit, setLit] = useState(false);
  const [flat, setFlat] = useState(false);
  const [skippable, setSkippable] = useState(false);
  /** Skipped to the end, so nobody makes them wait for the words either. */
  const [quick, setQuick] = useState(false);
  const late = useCallback((secs: number, f: () => void) => { due.current.push(setTimeout(f, secs * 1000)); }, []);
  const hush = useCallback(() => { due.current.forEach(clearTimeout); due.current = []; still(); }, []);

  useEffect(() => {
    box.current?.showModal();
    arm();
    let dead = false;
    const where = () => { const b = spot.current!.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.height * 0.41 }; };
    void import("../scene/moonegg.js").then((m) => {
      if (dead || !view.current) return;
      scene.current = m.makeMoonEgg(view.current, { calm: calmly(), where, lost: () => { setFlat(true); setLit(true); } });
      void scene.current.play(start);
      setLit(true);
      if (start === "five" && !calmly()) for (let i = 0; i < 5; i += 1) late(0.12 + i * 0.21, () => sound("eggup", i));
    }).catch(() => { if (!dead) { setFlat(true); setLit(true); } });
    // The long ones take a moment to make, so they're made while there's time.
    late(1.6, () => ready(start === "five" ? "melting" : "hatched"));
    if (start === "egg") late(2.1, () => ready("legend"));
    const waits = due.current;
    return () => { dead = true; stop.current(); waits.forEach(clearTimeout); due.current.forEach(clearTimeout); still(); scene.current?.dispose(); scene.current = null; };
    // Once, when it opens.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Plays a part of it, or waits about as long where there's nothing to play. */
  const run = async (part: "melt" | "hatch", secs: number, gold = false) => {
    if (calmly()) { void scene.current?.play(part, gold); return; }
    await new Promise<void>((ok) => { over.current = ok; if (flat || !scene.current) late(secs, ok); else void scene.current.play(part, gold).then(ok); });
    over.current = null;
  };
  const skip = () => { hush(); setQuick(true); scene.current?.skip(); over.current?.(); };
  const begin = (again: boolean) => { setTrouble(""); setQuick(false); setSkippable(again); if (!again) late(3, () => setSkippable(true)); };

  const melt = async () => {
    if (held.current) return;
    held.current = true; setBusy(true);
    const again = bag.melted > 0;
    const r = await act({ do: "melt", n: bag.melted });
    if (!r) { held.current = false; setBusy(false); return setTrouble("That didn't take, partner. Your eggs are where you left them. Close this and have a look."); }
    setStage("melt"); begin(again);
    if (!calmly()) {
      sound("melting"); setLine("Round they go");
      late(2.5, () => setLine("They're going soft")); late(4.4, () => { setLine("And now there's one"); buzz([18, 60, 30]); }); late(5.5, () => setLine("Here comes the moon")); late(7.25, () => buzz([12, 40, 24]));
    }
    await run("melt", flat ? 2.2 : 8);
    held.current = false; setStage("egg"); setBusy(false); setSkippable(false);
    void scene.current?.play("egg");
    late(1.2, () => ready("hatched")); late(1.8, () => ready("legend"));
  };
  const hatch = async () => {
    if (held.current) return;
    held.current = true; setBusy(true);
    const again = bag.mooned > 0;
    const r = await act({ do: "moon", n: bag.mooned });
    if (!r?.critter) { held.current = false; setBusy(false); return setTrouble("That didn't take, partner. Close this and have a look in your collection."); }
    const best = critter(r.critter)!.rarity === "legendary";
    const calm = calmly();
    setGot(r); setStage("hatch"); begin(again);
    const burst = () => {
      if (calm || !spot.current || !air.current) return;
      const b = spot.current.getBoundingClientRect(), [cx, cy, s] = [b.left + b.width / 2, b.top + b.height / 2, b.height * 0.42];
      stop.current = shards(air.current, cx, cy, s, best);
    };
    if (!calm) {
      setLine("Something's knocking");
      [[0.12, 0.35], [0.72, 0.65], [1.22, 1]].forEach(([t, k]) => late(t, () => { sound("peck", k); buzz(Math.round(8 + k * 18)); }));
      late(1.5, () => { sound("crazing", 3.3); setLine("There it goes"); });
      if (best) late(3.15, () => { sound("gilded"); setLine("That's gold"); buzz([14, 50, 14, 50, 30]); }); else late(3.3, () => setLine("Stand back a little"));
      late(4.72, () => { setLine(""); sound(best ? "legend" : "hatched"); buzz(best ? [60, 40, 120] : [30, 40, 50]); }); late(4.9, burst);
    } else sound("bells");
    await run("hatch", flat ? 2.4 : 5.6, best);
    held.current = false; setStage("out"); setBusy(false); setSkippable(false); setLine("");
    void scene.current?.play("done", best);
  };
  // If the answer got lost on the way back but the eggs did melt, the next look at the nest shows it, and it carries on from there.
  const had = useRef(bag.melted);
  useEffect(() => { if (stage === "five" && trouble && bag.melted > had.current) { setTrouble(""); setStage("egg"); void scene.current?.play("egg"); } }, [stage, trouble, bag.melted]);
  // Gold in the air, for as long as they care to stand there.
  const c = got?.critter && (stage === "out" || stage === "hatch") ? critter(got.critter)! : null;
  const best = c?.rarity === "legendary";
  useEffect(() => {
    if (stage !== "out" || !best || calmly() || !air.current) return;
    const m = motes(air.current);
    let raf = 0, last = performance.now(), t = 0, next = 0;
    const go = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (t > next && !document.hidden) { next = t + 0.34; m.dust(innerWidth * Math.random(), innerHeight * (0.1 + 0.6 * Math.random()), 10); if (Math.random() < 0.3) m.twinkle(innerWidth * Math.random(), innerHeight * 0.6 * Math.random(), 1.1); }
      m.draw(dt); raf = requestAnimationFrame(go);
    };
    // The bits of shell have this canvas first.
    const wait = setTimeout(() => { stop.current(); m.clear(); m.burst(innerWidth / 2, innerHeight * 0.38, 90, 420); raf = requestAnimationFrame(go); }, quick ? 60 : 1900);
    return () => { clearTimeout(wait); cancelAnimationFrame(raf); };
  }, [stage, best, quick]);

  const shut = () => box.current?.close();
  const more = () => { setGot(null); setTrouble(""); setStage("egg"); void scene.current?.play("egg"); };
  return (
    <dialog ref={box} className={`rite ${stage}${lit ? " lit" : ""}${flat ? " flat" : ""}${quick ? " quick" : ""}${c ? ` t-${c.rarity}` : ""}`} aria-labelledby="riteh" onClose={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) close(); }} onCancel={(e: { preventDefault(): void }) => { if (stage === "melt" || stage === "hatch") { e.preventDefault(); if (skippable) skip(); } }}>
      <canvas ref={view} className="riteview" aria-hidden="true" />
      <div className="ritein">
        <div className="ritespot" ref={spot} aria-hidden="true">
          {flat && stage !== "out" && (stage === "five" || stage === "melt" ? <div className="rite5">{Array.from({ length: MELT }, (_, i) => <img key={i} src="/icons/egg.webp" alt="" />)}</div> : <img className="rite1" src="/icons/moonegg.webp" alt="" />)}
          {stage === "out" && c && <div className="ritewho"><img className="shade" src={`/critters/${c.id}.webp`} alt="" /><img className="true" src={`/critters/${c.id}.webp`} alt="" /></div>}
        </div>
        <div className="ritewords" key={stage === "hatch" || stage === "melt" ? "go" : stage}>
          {stage === "five" && <>
            <h2 id="riteh">Five eggs, one Moon Egg</h2>
            <p>They melt into one, and there's no getting them back. Whoever's inside is rare or better, and always somebody you haven't met.</p>
            <MoonOdds met={bag.critters} />
            {trouble && <p className="trouble" role="alert">{trouble}</p>}
            <button className="b pri" disabled={busy || !!trouble} onClick={() => void melt()}>Melt them together</button>
            <button className="link" disabled={busy} onClick={shut}>Not yet</button>
          </>}
          {(stage === "melt" || stage === "hatch") && <h2 id="riteh" className="riteline" role="status"><span key={line}>{line}</span></h2>}
          {stage === "egg" && <>
            <h2 id="riteh">{bag.moons > 1 ? `${num(bag.moons)} Moon Eggs` : "A Moon Egg"}</h2>
            <p>{unmet(bag.critters).length ? "It's warm, and it's humming a little. Here's the chance of each." : "You've met everybody already, so whoever's in here leaves you Moon Dust."}</p>
            <MoonOdds met={bag.critters} />
            {trouble && <p className="trouble" role="alert">{trouble}</p>}
            <button className="b pri" disabled={busy || !!trouble || !bag.moons} onClick={() => void hatch()}>Hatch it</button>
            <button className="link" disabled={busy} onClick={shut}>Keep it for later</button>
          </>}
          {stage === "out" && c && <>
            <p className="riterank">{best ? <><i /><span>Legendary</span><i /></> : "Rare"}</p>
            <h2 id="riteh" aria-live="polite"><Called id={c.id} named={bag.named} /></h2>
            <p>{got!.fresh ? got!.line : `You've already got one, so this one went back out there and left you ${got!.dust} Moon Dust.`}</p>
            {got!.fresh && !bag.named[c.id] && name(c.id)}
            <div className="row2">{bag.moons > 0 ? <button className="b pri" onClick={more}>Hatch another</button> : <button className="b pri" onClick={shut}>Done</button>}<button className="b sec" onClick={() => { shut(); show(c.id); }}>See its card</button></div>
          </>}
        </div>
      </div>
      <canvas ref={air} className="riteair" aria-hidden="true" />
      {skippable && (stage === "melt" || stage === "hatch") ? <button className="riteskip" onClick={skip}>Skip</button> : stage !== "melt" && stage !== "hatch" && <button className="riteskip x" aria-label="Close" onClick={shut}><Icon d="M5 5l14 14M19 5L5 19" /></button>}
    </dialog>
  );
}
