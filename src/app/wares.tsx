import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { START_BOARD, type Ink, type Note } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import { HOUSE_SLOTS, PORCH_SLOTS, type Item, type Slot } from "../lib/home/goods";
import { WORN } from "../lib/home/shop";
import type { Look, Mini } from "../lib/home/shape";
import { hands } from "../scene/hands.js";
import { Face, Icon, plate } from "./bits";
import { SceneArt } from "./cards";
import { Air } from "./Flair";
import { tr } from "./lang";
import { Paint } from "./Wall";
import { FH, FW, isDark, paintPin, paintWall, sizeOf, stroke } from "./wallpaint";

/** What everything in the Store looks like: small, for a shelf, and by itself with the whole screen to turn round in. */
const LAND = PORCH_SLOTS as unknown as Slot[];
const HOUSE = HOUSE_SLOTS as unknown as Slot[];
const SOLID: Slot[] = [...WORN, "prop", "furn"];
export const keyOf = (g: Item) => g.id.slice(g.slot.length + 1);
export type Who = { look: Look; name: string; username: string; face?: string };

const board = (mini: Mini): Wall => ({ u: "", name: "", me: true, board: { ...START_BOARD, all: [] }, fresh: false, rev: 0, made: [], live: {} as Wall["live"], mini, stuck: [], mine: "" });
/** A pin, a sheet of paper, a pen or a whole board, painted by the same code that paints the real one. */
export function BoardBit({ g, look, big }: { g: Item; look: Look; big?: boolean }) {
  const k = keyOf(g);
  const wall = board(look.mini);
  const whole = g.slot === "base" || g.slot === "edge" || g.slot === "lights";
  const [w, h] = [big ? 300 : 96, Math.round((big ? 300 : 96) * (whole ? FH / FW : 0.72))];
  return <Paint w={w} h={h} on={`${g.id}${w}${look.mini.trim}${look.mini.paint}`} draw={(x) => {
    if (whole) { const s = document.createElement("canvas"); s.width = w * 2; s.height = h * 2; paintWall(s.getContext("2d")!, { wall, board: { ...wall.board, [g.slot]: k }, pics: new Map(), say: tr }); x.drawImage(s, 0, 0, w, h); return; }
    if (g.slot === "ink") { const u = w / 96; x.fillStyle = k === "chalk" || k === "neon" ? "#2a3a34" : "#f4efe2"; x.fillRect(0, 0, w, h); stroke(x, { ink: k as Ink, c: k === "chalk" ? "#ffffff" : k === "neon" ? "#39d8ff" : "#e0283a", w: 9 * u, p: [12, 46, 26, 20, 42, 46, 56, 22, 72, 48, 86, 26].map((n) => n * u) }); return; }
    const n: Note = { id: 3, k: "note", text: "", paper: g.slot === "paper" ? k : "lined", c: "#ffd95a", font: "Caveat", ink: "pencil", ic: isDark("#ffd95a") ? "#ffffff" : "#2b2230", x: w / 2, y: h / 2, s: 1, r: -0.04 };
    const [a, b] = sizeOf(n);
    if (g.slot === "hold") paintPin(x, { ...n, s: (w / a) * 1.15, y: h * 0.32 + ((w / a) * 1.15 * b) / 2, r: 0 }, { wall, pics: new Map(), say: (s) => s }, k);
    else paintPin(x, { ...n, s: Math.min((w * 0.86) / a, (h * 0.8) / b), y: h / 2 + 3 }, { wall, pics: new Map(), say: (s) => s }, "tacks");
  }} />;
}
/** What it looks like lying flat: a card, a page, a name strip, or a corner of a board. */
function Flat({ g, who, big }: { g: Item; who: Who; big?: boolean }) {
  const k = keyOf(g);
  const { look, name, username, face } = who;
  switch (g.slot) {
    case "frame": return <i className={`swatch fr-${k}`} />;
    case "foil": return <i className={`swatch fo-${k}`}><u className="foil" /></i>;
    case "scene": return <i className={`swatch sc-${k}`}>{big && <SceneArt scene={k} seed={username} />}</i>;
    case "title": return <i className="swatch titled"><b>{g.name}</b></i>;
    case "panel": return <i className={`swatch slab p-${k}`} />;
    case "fx": return <i className="swatch dusk"><Air fx={k} few={!big} /></i>;
    case "plate": return <i className="swatch dusk"><strong className={plate("ivory", { ...look.mini, plate: k })} translate="no">{name}</strong></i>;
    case "backdrop": return <i className="swatch hungup"><img src={`/camp/w-${k}.webp`} alt="" loading="lazy" /></i>;
    case "perch": return <i className="swatch dusk"><Face u={username} face={face} mini={{ ...look.mini, perch: k }} /></i>;
    default: return <BoardBit g={g} look={look} big={big} />;
  }
}
/** One thing, small. Anything with a shape to it has its picture taken already, so a shelf opens full. */
export function Art({ g, who }: { g: Item; who: Who }) {
  const k = keyOf(g);
  const pic = (src: string) => <img className="warepic" src={src} alt="" loading="lazy" draggable={false} />;
  if (WORN.includes(g.slot)) return pic(`/store/${g.slot}-${k}.webp`);
  if (g.slot === "prop") return pic(`/things/${k}.webp`);
  if (g.slot === "line") return pic(`/things/l-${k}.webp`);
  if (g.slot === "furn" || g.slot === "house") return pic(`/house/${g.slot}-${k}.webp`);
  if (HOUSE.includes(g.slot)) return <span className="spot shot4"><img src={`/house/${g.slot}-${k}.webp`} alt="" loading="lazy" /></span>;
  if (LAND.includes(g.slot)) return <span className={`spot${g.slot === "air" ? " skyish" : ""}`} data-sky={who.look.sky}>{g.slot === "air" ? <i className={`w-${k}`} /> : <img src={g.slot === "place" ? `/far/s/${k}.webp` : `/things/b-${k}.webp`} alt="" loading="lazy" />}</span>;
  return <Flat g={g} who={who} />;
}

/** A flat thing with some thickness to it, swaying until somebody takes hold of it. */
function Turner({ kind, free, children }: { kind: string; /** False while two fingers are on it, or it's too close to be turned. */ free: { current: boolean }; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const hold = useRef<null | { x: number; from: number }>(null);
  const at = useRef(0);
  const put = (deg: number) => { at.current = deg; el.current?.style.setProperty("--turn", `${deg}deg`); };
  const down = (e: PointerEvent<HTMLDivElement>) => { hold.current = { x: e.clientX, from: at.current }; el.current?.classList.add("gripped"); };
  const up = () => { if (!hold.current) return; hold.current = null; el.current?.classList.remove("gripped"); put(Math.round(at.current / 360) * 360); };
  return (
    <div className={`turner tk-${kind}`} ref={el} style={{ "--tall": FH / FW } as CSSProperties} onPointerDown={down} onPointerMove={(e: PointerEvent<HTMLDivElement>) => { if (!hold.current) return; if (free.current) put(hold.current.from + (e.clientX - hold.current.x) * 0.9); else hold.current = { x: e.clientX, from: at.current }; }} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
      <div className="spun3">{[-5, -3, -1, 1, 3].map((z) => <i key={z} className="core" style={{ transform: `translateZ(${z}px)` }} />)}<div className="tside">{children}</div><div className="tside rear"><img src="/icons/store.webp" alt="" /></div></div>
    </div>
  );
}
type Lens = { near(on: boolean): void; zoom(z: number): void; dispose(): void };
const CLOSEST = 6;
/** The same thing for a flat one: it's on the page, so it's the page that gets bigger. */
function flatLens(box: HTMLElement, free: { current: boolean }, onZoom: (z: number) => void): Lens {
  const it = box.querySelector<HTMLElement>(".near5")!;
  const card = it.querySelector<HTMLElement>(".turner")!;
  let z = 1, x = 0, y = 0, base = 1;
  const put = () => { const [w, h] = [box.clientWidth / 2, box.clientHeight / 2]; x = Math.min(w * (z - 1), Math.max(-w * (z - 1), x)); y = Math.min(h * (z - 1), Math.max(-h * (z - 1), y)); it.style.transform = `translate(${x}px,${y}px)`; /* Not a scale: that would blow up a picture of it. This draws it again at that size. */ card.style.setProperty("zoom", String(base * z)); free.current = z < 1.15; onZoom(z); };
  const size = () => { card.style.removeProperty("zoom"); base = Math.min((box.clientWidth * 0.84) / card.offsetWidth, (box.clientHeight * 0.62) / card.offsetHeight, 2.6) / (Number(getComputedStyle(card).scale) || 1); put(); };
  const zoom = (v: number, cx?: number, cy?: number) => { const was = z; z = Math.min(CLOSEST, Math.max(1, v)); if (cx !== undefined && cy !== undefined) { const r = box.getBoundingClientRect(); const [a, b] = [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; x = a - ((a - x) * z) / was; y = b - ((b - y) * z) / was; } put(); };
  const off = hands(box, { turn: (dx, dy) => { if (z >= 1.15) { x += dx; y += dy; put(); } }, pinch: (q, cx, cy) => zoom(z * q, cx, cy), pan: (dx, dy) => { x += dx; y += dy; put(); }, twice: (cx, cy) => zoom(z > 1.6 ? 1 : 2.6, z > 1.6 ? undefined : cx, z > 1.6 ? undefined : cy), grab: () => true });
  const eye = new ResizeObserver(size); eye.observe(box);
  return { near: size, zoom: (v) => zoom(v), dispose() { off(); eye.disconnect(); } };
}
/** One thing with the whole screen to itself: turn it, tip it, and get right up to the stitching. */
export function Closer({ g, who, close }: { g: Item; who: Who; close(): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lens = useRef<Lens | null>(null);
  const free = useRef(true);
  const done = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"" | "on" | "flat">("");
  const [z, setZ] = useState(1);
  const solid = SOLID.includes(g.slot);
  const now = useRef(who.look);
  now.current = who.look;
  const shut = useRef(close);
  shut.current = close;
  useEffect(() => {
    done.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut.current(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  useEffect(() => {
    if (!solid) { const l = flatLens(box.current!, free, setZ); lens.current = l; return () => { l.dispose(); lens.current = null; }; }
    let dead = false;
    const { mini, kit } = now.current;
    void import("../scene/shelf.js").then((m) => (dead || !c.current ? null : m.makeShow(c.current, g.id, { look: mini, kit, onZoom: setZ, calm: matchMedia("(prefers-reduced-motion:reduce)").matches }))).then((s) => { if (dead) return s?.dispose(); lens.current = s; s?.near(true); setState("on"); }).catch((e: unknown) => { console.error("[store]", e); if (!dead) setState("flat"); });
    return () => { dead = true; lens.current?.dispose(); lens.current = null; };
  }, [g.id, solid]);
  const step = (q: number) => lens.current?.zoom(z * q);
  return (
    <div className="ware mkcloser" role="dialog" aria-modal="true" aria-label={tr(g.name)}>
      <div ref={box} className="window3 near4">
        {solid ? <>{state !== "on" && <div className="standin"><Art g={g} who={who} /></div>}{state !== "flat" && <canvas ref={c} className={state === "on" ? "lit3" : undefined} role="img" aria-label={`${tr(g.name)}. ${tr("Drag to turn it.")}`} />}</> : <div className="near5"><Turner kind={g.slot} free={free}><Flat g={g} who={who} big /></Turner></div>}
        <div className="nearbar">
          <p>{z < 1.05 ? "Pinch to zoom in. Drag to turn it." : "Two fingers move it about."}</p>
          <div><button type="button" aria-label="Further away" disabled={z <= 1.01} onClick={() => step(1 / 1.5)}><Icon d="M6 12h12" /></button><input type="range" min={0} max={100} aria-label="How close" value={Math.round((Math.log(z) / Math.log(CLOSEST)) * 100)} onChange={(e: { target: { value: string } }) => lens.current?.zoom(CLOSEST ** (Number(e.target.value) / 100))} /><button type="button" aria-label="Closer" disabled={z >= CLOSEST - 0.01} onClick={() => step(1.5)}><Icon d="M6 12h12M12 6v12" /></button><button ref={done} type="button" className="b pri" onClick={close}>Done</button></div>
        </div>
      </div>
    </div>
  );
}
