import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Bag, Gave } from "../lib/home/bag";
import { beside, edge, starMap } from "../lib/home/starmap";
import { openMap, solveMap, type Opened } from "./api";
import { draft } from "./now";
import { buzz, note, Sound } from "./sound";

/** Minutes and seconds, however long they took. */
export const clock = (ms: number) => { const s = Math.floor(ms / 1000); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** The arcade's own moving sky, behind whatever's in front. `at` picks which one it drifts towards. */
export function Air({ at }: { at: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sky = useRef<{ turn(i: number): void; dispose(): void } | null>(null);
  const want = useRef(at); want.current = at;
  useEffect(() => { let gone = false; void import("../scene/hop.js").then((m) => { if (gone || !ref.current) return; sky.current = m.makeSky(ref.current, { calm: matchMedia("(prefers-reduced-motion:reduce)").matches }); sky.current.turn(want.current); }).catch(() => undefined /* The painted one behind it will do. */); return () => { gone = true; sky.current?.dispose(); sky.current = null; }; }, []);
  useEffect(() => sky.current?.turn(at), [at]);
  return <canvas ref={ref} className="heavens" aria-hidden="true" />;
}
const STAR = "M0-4.350 1.250-1.720 4.140-1.340 2.020.66 2.560 3.520 0 2.110-2.560 3.520-2.020.66-4.140-1.340-1.250-1.720z";

/** The day's Star Map: one line through every square, touching the stars in order. The same one for everybody. */
export function StarMap({ bag, onBag, quiet, hush, onQuit, board }: { bag: Bag; onBag(b: Bag): void; quiet: boolean; hush(): void; onQuit(): void; board: ReactNode }) {
  const [open, setOpen] = useState<Opened | null | undefined>(undefined);
  const [path, setPath] = useState<number[]>([]);
  const [won, setWon] = useState<{ ms: number; gave: Gave | null } | null>(null);
  const [trouble, setTrouble] = useState("");
  const [, tick] = useState(0);
  const began = useRef(0);
  const live = useRef<number[]>([]);
  const down = useRef(false);
  const grid = useRef<SVGSVGElement>(null);
  const map = useMemo(() => (open ? starMap(open.day) : null), [open]);
  useEffect(() => {
    void openMap().then((o) => {
      setOpen(o);
      if (!o) return;
      began.current = Date.now() - o.since;
      if (o.ms !== null) { setWon({ ms: o.ms, gave: null }); return put(starMap(o.day).answer); }
      // Half done and wandered off? It's where they left it.
      try { const [day, saved] = JSON.parse(draft.get("map") || "[]") as [string, number[]]; if (day === o.day && Array.isArray(saved)) put(saved); } catch { /* A fresh sheet. */ }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (won || !open) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [won, open]);
  const put = (p: number[]) => { live.current = p; setPath(p); };
  const keep = () => { if (map) draft.set("map", JSON.stringify([map.day, live.current])); };
  if (!open || !map) return <div className="mapsky"><Air at={0} /><div className="starmap"><p className="soft mid" role="status">{open === null ? "The map's stuck. Try again in a moment." : "Unrolling the map."}</p><button className="b sec" onClick={onQuit}>Arcade</button></div></div>;
  const n = map.size;
  const done = path.length === n * n;
  /** Which star comes next, given the line so far. */
  const next = map.stars.filter((s) => path.includes(s)).length;

  const finish = async () => {
    const r = await solveMap(map.day, live.current);
    if (!r.ok) return setTrouble(r.error === "old" ? "That was yesterday's. Close this and open today's." : r.error === "already" ? "You've already solved this one." : "That didn't reach Tyrone. Lift your finger and try the last square again.");
    draft.set("map", "");
    if (!quiet) [523, 659, 784, 1047].forEach((h, i) => setTimeout(() => note(h, 0.5, 0.08), i * 110));
    buzz([20, 50, 20, 50, 60]);
    onBag(r.bag);
    setWon({ ms: r.ms ?? 0, gave: r.gave });
  };
  /** Finger or key moved onto a square: carry the line there if the rules let it. */
  const onto = (a: number) => {
    if (won) return;
    const p = live.current;
    const at = p.indexOf(a);
    if (at >= 0) { if (at !== p.length - 1) { put(p.slice(0, at + 1)); } return; }
    if (!p.length) { if (a === map.stars[0]) { put([a]); if (!quiet) note(262, 0.2, 0.06); } return; }
    const last = p[p.length - 1];
    if (!beside(last, a, n) || map.walls.includes(edge(last, a))) return;
    const star = map.stars.indexOf(a);
    if (star >= 0 && star !== map.stars.filter((s) => p.includes(s)).length) return setTrouble("Stars in order, partner.");
    // The last star is the last square. Getting there early leaves a hole somewhere.
    if (star === map.stars.length - 1 && p.length !== n * n - 1) return setTrouble("The last star comes last. There's a square missing somewhere.");
    setTrouble("");
    put([...p, a]);
    if (star >= 0) { buzz(14); if (!quiet) note([262, 294, 330, 392, 440, 523, 587, 659, 784, 880][star] ?? 880, 0.3, 0.08); }
    if (p.length + 1 === n * n) void finish();
  };
  const where = (e: PointerEvent) => { const r = grid.current!.getBoundingClientRect(); const [x, y] = [Math.floor(((e.clientX - r.left) / r.width) * n), Math.floor(((e.clientY - r.top) / r.height) * n)]; return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  /** A quick finger can skip squares between two frames, so fill in the straight run between them. */
  const drag = (a: number) => {
    const last = live.current.at(-1);
    if (a < 0 || last === undefined || last === a) return;
    const [lx, ly, ax, ay] = [last % n, Math.floor(last / n), a % n, Math.floor(a / n)];
    if (lx !== ax && ly !== ay) return onto(a);
    const [dx, dy] = [Math.sign(ax - lx), Math.sign(ay - ly)];
    for (let k = 1; k <= Math.max(Math.abs(ax - lx), Math.abs(ay - ly)); k += 1) onto((ly + dy * k) * n + lx + dx * k);
  };
  const mid = (a: number) => [(a % n) * 10 + 5, Math.floor(a / n) * 10 + 5];
  return (
    <div className="mapsky"><Air at={won ? 3 : 0} />
    <div className="starmap">
      <div className="hud"><b translate="no">{clock(won ? won.ms : Date.now() - began.current)}</b><Sound quiet={quiet} hush={hush} /></div>
      <h3>Star Map</h3>
      <svg ref={grid} className={won ? "sheet2 whole" : "sheet2"} viewBox={`-0.6 -0.6 ${n * 10 + 1.2} ${n * 10 + 1.2}`} role="application" tabIndex={0} aria-label={`Star Map, ${n} by ${n}. Draw one line from star 1 through every square, touching the stars in order. Arrow keys work, and backspace goes back.`}
        onPointerDown={(e: PointerEvent<SVGSVGElement> & { preventDefault(): void }) => { e.preventDefault(); down.current = true; e.currentTarget.setPointerCapture(e.pointerId); const a = where(e); if (a >= 0) { if (live.current.includes(a) || !live.current.length) onto(a); else drag(a); } }}
        onPointerMove={(e: PointerEvent<SVGSVGElement>) => { if (down.current) drag(where(e)); }}
        onPointerUp={() => { down.current = false; keep(); }} onPointerCancel={() => { down.current = false; keep(); }}
        onKeyDown={(e: { key: string; preventDefault(): void }) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key]; if (d) { e.preventDefault(); const l = live.current.at(-1); if (l === undefined) onto(map.stars[0]); else if (beside(l, l + d, n) && l + d >= 0 && l + d < n * n) onto(l + d); keep(); } else if (e.key === "Backspace") { e.preventDefault(); put(live.current.slice(0, -1)); keep(); } }}>
        <defs>
          <linearGradient id="gold9" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff3b8" /><stop offset=".5" stopColor="#ffc93a" /><stop offset="1" stopColor="#e0820e" /></linearGradient>
          <linearGradient id="pane9" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#cfc8ff" stopOpacity=".26" /><stop offset=".5" stopColor="#8f86ff" stopOpacity=".09" /><stop offset="1" stopColor="#8f86ff" stopOpacity=".16" /></linearGradient>
          <linearGradient id="rock9" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffe0c0" /><stop offset=".45" stopColor="#ff7a4a" /><stop offset="1" stopColor="#c22a5a" /></linearGradient>
        </defs>
        {Array.from({ length: n * n }, (_, a) => { const k = path.indexOf(a); return <rect key={a} x={(a % n) * 10 + 0.4} y={Math.floor(a / n) * 10 + 0.4} width="9.2" height="9.2" rx="2" className={k >= 0 ? "sq on" : "sq"} style={won ? { animationDelay: `${k * 18}ms` } : undefined} />; })}
        {path.length > 1 && ["trail2 wide", "trail2", "trail2 core", "trail2 spark"].map((c) => <polyline key={c} className={c} points={path.map((a) => mid(a).join()).join(" ")} />)}
        {path.length > 0 && !done && <g className="tip" transform={`translate(${mid(path[path.length - 1]).join()})`}><circle r="3.4" /><circle r="1.7" /></g>}
        {map.walls.map((w) => { const [a, b] = w.split("-").map(Number); const [x, y] = [(b % n) * 10, Math.floor(b / n) * 10]; return <path key={w} className="mazewall" transform={`translate(${b - a === 1 ? `${x} ${y + 5}` : `${x + 5} ${y}) rotate(90`})`} d="M0-4.700.8-3.400.8 3.400 0 4.700-.8 3.400-.8-3.400z" />; })}
        {map.stars.map((s, i) => <g key={s} className={i < next ? "st on" : i === next ? "st next" : "st"} transform={`translate(${mid(s).join()})`}><path d={STAR} /><text y="1.45">{i + 1}</text></g>)}
      </svg>
      {won ? (
        <div className="solved" role="status">
          <h3>Solved in {clock(won.ms)}</h3>
          {won.gave && <p><span translate="no">{won.gave.dust}</span> <span>Moon Dust in your pocket.</span>{won.gave.eggs ? <> <span>And an egg, for seven days in a row.</span></> : null}</p>}
          <p className="soft">{bag.mapRun > 1 ? <><span translate="no">{bag.mapRun}</span> <span>days in a row</span>. </> : null}<span>A new one lands at midnight, Alberta time.</span></p>
          <button className="b pri" onClick={onQuit}>Arcade</button>
          {board}
        </div>
      ) : (
        <>
          <p className="soft mid" role="status">{trouble || (path.length ? `${n * n - path.length} squares to go` : "Start on star 1. One line, every square, stars in order.")}</p>
          <div className="row2"><button className="b sec" disabled={!path.length} onClick={() => { put(live.current.slice(0, -1)); setTrouble(""); keep(); }}>Undo</button><button className="b sec" disabled={!path.length} onClick={() => { put([]); setTrouble(""); keep(); }}>Clear</button><button className="b sec" onClick={onQuit}>Arcade</button></div>
        </>
      )}
    </div></div>
  );
}
