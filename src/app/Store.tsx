import { hands } from "../scene/hands.js";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { EGG_PRICE, type Act, type Bag, type Gave } from "../lib/home/bag";
import { START_BOARD, type Ink, type Note } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import { CARD_SLOTS, HOUSE_SLOTS, inSlot, item, MINI_SLOTS, owns, PAGE_SLOTS, PORCH_SLOTS, SLOT_NAME, toGet, type Item, type Slot, type Stats } from "../lib/home/goods";
import { GROWS } from "../lib/home/garden";
import type { Look, Mini } from "../lib/home/shape";
import { change } from "./api";
import { Backdrop } from "./Backdrop";
import { BLANK, Face, Icon, MiniPic, num, plate, Sheet, useShot } from "./bits";
import { SceneArt } from "./cards";
import { GardenShelf } from "./Garden";
import type { App } from "./content";
import { sound } from "./chirps";
import { Air } from "./Flair";
import { tr } from "./lang";
import { useSpot } from "./spot";
import { Paint } from "./Wall";
import { FH, FW, isDark, paintPin, paintWall, sizeOf, stroke } from "./wallpaint";
import { door } from "./walls";
import { Page } from "./Win";

/** The five shelves, and what's on each. Between them they hold everything in goods.ts: a test makes sure. */
export const SHELVES: { id: string; name: string; what: string; slots: Slot[] }[] = [
  { id: "georgie", name: "Georgie", what: "Paint, hats, packs and what he rolls on", slots: ["hat", "finish", "eyes", "top", "back", "wheel", "aura", "pack"] },
  { id: "play", name: "Playground", what: "Things to put up, places, borders, weather", slots: ["prop", "place", "border", "air"] },
  { id: "house", name: "House", what: "Eight houses, and every part of one", slots: ["house", "siding", "roof", "door", "window", "sill", "stoop", "topper", "glow"] },
  { id: "inside", name: "Inside the house", what: "Beds, shelves, fires, floors and wallpaper", slots: ["furn", "wallpaper", "dado", "floor", "ceiling", "drape"] },
  { id: "wall", name: "Bulletin board", what: "Boards, frames, lights, paper and pens", slots: ["base", "edge", "lights", "hold", "paper", "ink"] },
  { id: "backs", name: "Wallpapers", what: "Living skies for your screens", slots: ["backdrop"] },
  { id: "page", name: "Your page", what: "How your page, name and picture look", slots: ["panel", "plate", "fx", "perch"] },
  { id: "cards", name: "Squad card", what: "Frames, scenes, foils and titles", slots: ["frame", "scene", "foil", "title"] },
];
/** The garden keeps its own till: what's on this shelf is planted, not worn. */
const PLANTS = "garden";
export const shelfOf = (slot: Slot) => SHELVES.find((s) => s.slots.includes(slot))!;
/** The ones everybody starts with aren't on a shelf. There's nothing to get. */
const stock = (slot: Slot) => inSlot(slot).filter((g) => !g.need.free);
const LAND: Slot[] = PORCH_SLOTS as unknown as Slot[];
const SOLID: Slot[] = [...MINI_SLOTS, "pack", "prop", "furn"];
const HOUSE = HOUSE_SLOTS as unknown as Slot[];
const keyOf = (g: Item) => g.id.slice(g.slot.length + 1);

type Who = { look: Look; name: string; username: string; face?: string };
const board = (mini: Mini): Wall => ({ u: "", name: "", me: true, board: { ...START_BOARD, all: [] }, fresh: false, rev: 0, made: [], live: {} as Wall["live"], mini, stuck: [], mine: "" });
/** A pin, a sheet of paper, a pen or a whole board, painted by the same code that paints the real one. */
function BoardBit({ g, look, big }: { g: Item; look: Look; big?: boolean }) {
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
function Still({ g, look }: { g: Item; look: Look }) {
  const { perch: _p, plate: _q, kit: _k, ...mini } = look.mini;
  const [el, src] = useShot(`item${g.id}${JSON.stringify([mini.paint, mini.trim, mini.metal, mini.glow])}${g.slot === "pack" ? look.kit.main + look.kit.flap : ""}`, (_, wanted) => import("../scene/shelf.js").then((m) => m.shootItem(g.id, mini, look.kit, 220, wanted)));
  return <img ref={el} className={`mini${src ? "" : " soon"}`} src={src || BLANK} alt="" draggable={false} />;
}
/** One thing, small. Only the thing: never him wearing it, never a whole page. */
function Art({ g, who }: { g: Item; who: Who }) {
  const k = keyOf(g);
  if (g.slot === "prop") return <img className="warepic" src={`/things/${k}.webp`} alt="" loading="lazy" />;
  if (g.slot === "furn") return <img className="warepic" src={`/house/furn-${k}.webp`} alt="" loading="lazy" />;
  if (HOUSE.includes(g.slot)) return <span className="spot shot4"><img src={`/house/${g.slot}-${k}.webp`} alt="" loading="lazy" /></span>;
  if (LAND.includes(g.slot)) return <span className={`spot${g.slot === "air" ? " skyish" : ""}`} data-sky={who.look.sky}>{g.slot === "air" ? <i className={`w-${k}`} /> : <img src={g.slot === "place" ? `/far/s/${k}.webp` : `/things/b-${k}.webp`} alt="" loading="lazy" />}</span>;
  if (SOLID.includes(g.slot)) return <Still g={g} look={who.look} />;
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
/** The same thing for a flat one: it's on the page, so it's the page that gets bigger. */
function flatLens(box: HTMLElement, free: { current: boolean }, onZoom: (z: number) => void): Lens {
  const it = box.querySelector<HTMLElement>(".near5")!;
  const card = it.querySelector<HTMLElement>(".turner")!;
  let near = false, z = 1, x = 0, y = 0, base = 1;
  const put = () => { const [w, h] = [box.clientWidth / 2, box.clientHeight / 2]; x = Math.min(w * (z - 1), Math.max(-w * (z - 1), x)); y = Math.min(h * (z - 1), Math.max(-h * (z - 1), y)); it.style.transform = `translate(${x}px,${y}px)`; /* Not a scale: that would blow up a picture of it. This draws it again at that size. */ card.style.setProperty("zoom", String(base * z)); free.current = z < 1.15; onZoom(z); };
  const size = () => { card.style.removeProperty("zoom"); base = near ? Math.min((box.clientWidth * 0.84) / card.offsetWidth, (box.clientHeight * 0.62) / card.offsetHeight, 2.6) / (Number(getComputedStyle(card).scale) || 1) : 1; put(); };
  const zoom = (v: number, cx?: number, cy?: number) => { const was = z; z = Math.min(CLOSEST, Math.max(1, v)); if (cx !== undefined && cy !== undefined) { const r = box.getBoundingClientRect(); const [a, b] = [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; x = a - ((a - x) * z) / was; y = b - ((b - y) * z) / was; } put(); };
  const off = hands(box, { turn: (dx, dy) => { if (z >= 1.15) { x += dx; y += dy; put(); } }, pinch: (q, cx, cy) => zoom(z * q, cx, cy), pan: (dx, dy) => { x += dx; y += dy; put(); }, twice: (cx, cy) => { if (near) zoom(z > 1.6 ? 1 : 2.6, z > 1.6 ? undefined : cx, z > 1.6 ? undefined : cy); }, grab: () => near });
  const eye = new ResizeObserver(size); eye.observe(box);
  return { near(on) { near = on; z = 1; x = y = 0; size(); }, zoom: (v) => zoom(v), dispose() { off(); eye.disconnect(); } };
}
const CLOSEST = 6;
/** The display. Its small picture stands in until it's ready, and stays if this phone can't do 3D. The button gives it the whole screen. */
function Show({ g, who }: { g: Item; who: Who }) {
  const c = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const lens = useRef<Lens | null>(null);
  const free = useRef(true);
  const [state, setState] = useState<"" | "on" | "flat">("");
  const [near, setNear] = useState(false);
  const [z, setZ] = useState(1);
  const solid = SOLID.includes(g.slot) || LAND.includes(g.slot) || HOUSE.includes(g.slot);
  const now = useRef(who.look);
  now.current = who.look;
  useEffect(() => {
    if (!solid) { if (!box.current?.querySelector(".near5")) return; const l = flatLens(box.current, free, setZ); lens.current = l; return () => { l.dispose(); lens.current = null; }; }
    let dead = false;
    const { mini, kit, porch, sky, home } = now.current;
    void import("../scene/shelf.js").then((m) => (dead || !c.current ? null : m.makeShow(c.current, g.id, { look: mini, kit, porch, sky, home, onZoom: setZ, calm: matchMedia("(prefers-reduced-motion:reduce)").matches }))).then((s) => { if (dead) return s?.dispose(); lens.current = s; setState("on"); }).catch((e: unknown) => { console.error("[store]", e); if (!dead) setState("flat"); });
    return () => { dead = true; lens.current?.dispose(); lens.current = null; };
  }, [g.id, solid]);
  const look = (on: boolean) => { const d = box.current?.closest("dialog"); if (on && d) d.scrollTop = 0; setNear(on); };
  useEffect(() => {
    lens.current?.near(near);
    if (!near) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setNear(false); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [near]);
  if (g.slot === "backdrop") return <div className="window3 sky3"><Backdrop b={{ k: keyOf(g) }} /></div>;
  const ready = state === "on" || !solid;
  const step = (q: number) => lens.current?.zoom(z * q);
  return (
    <div ref={box} className={`window3${LAND.includes(g.slot) || HOUSE.includes(g.slot) ? " vista" : ""}${near ? " near4" : ""}`}>
      {solid ? <>{state !== "on" && <div className="standin"><Art g={g} who={who} /></div>}{state !== "flat" && <canvas ref={c} className={state === "on" ? "lit3" : undefined} role="img" aria-label={`${tr(g.name)}. ${tr("Drag to turn it.")}`} />}</> : <div className="near5"><Turner kind={g.slot} free={free}><Flat g={g} who={who} big /></Turner></div>}
      {ready && !near && <button type="button" className="peerin" onClick={() => look(true)}><Icon d={LOUPE} /><span>Look closer</span></button>}
      {near && <div className="nearbar">
        <p>{z < 1.05 ? "Pinch to zoom in. Drag to turn it." : "Two fingers move it about."}</p>
        <div><button type="button" aria-label="Further away" disabled={z <= 1.01} onClick={() => step(1 / 1.5)}><Icon d="M6 12h12" /></button><input type="range" min={0} max={100} aria-label="How close" value={Math.round((Math.log(z) / Math.log(CLOSEST)) * 100)} onChange={(e: { target: { value: string } }) => lens.current?.zoom(CLOSEST ** (Number(e.target.value) / 100))} /><button type="button" aria-label="Closer" disabled={z >= CLOSEST - 0.01} onClick={() => step(1.5)}><Icon d="M6 12h12M12 6v12" /></button><button type="button" className="b pri" onClick={() => look(false)}>Done</button></div>
      </div>}
    </div>
  );
}
const LOUPE = "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300L20 20M8 10.500h5M10.500 8v5";

/** Where to go for the ones dust won't buy. */
const EARN = (g: Item): [App, string] => { const n = g.need; return n.run || n.hop || n.trail || n.maps ? ["arcade", "Open Arcade"] : n.lives ? ["live", "Open Live"] : n.points ? ["board", "Open Standings"] : n.trips ? ["mini", "Open Georgie"] : ["club", "Open Moon Club"]; };
const ON: Partial<Record<Slot, string>> = { backdrop: "Put it on my home screen", prop: "Go and put it up", furn: "Go and find a spot for it", ...Object.fromEntries(HOUSE_SLOTS.map((s) => [s, "Build it now"])), base: "Go to my board", edge: "Go to my board", lights: "Go to my board", hold: "Go to my board", paper: "Go to my board", ink: "Go to my board", place: "Move there now", border: "Put it round my playground", air: "Turn it on now", panel: "Use it on my page", fx: "Use it on my page", plate: "Put my name on it", perch: "Put it on my picture", frame: "Put it on my card", scene: "Put it on my card", foil: "Put it on my card", title: "Put it on my card", finish: "Paint him now", eyes: "Give him these", pack: "Pack it now" };

type Props = Who & { stats: Stats; bag: Bag; act(a: Act): Promise<Gave | null>; buy(id: string): Promise<boolean>; refresh(): Promise<void>; go(p: string): void; earn(): void; /** Straight to one shelf. */ at?: Slot; /** Hands what they picked back to the screen that sent them here. */ use?(id: string): void };
/** Everything there is to get, in one place. Other screens only ever show what's already theirs. */
export function Store({ stats: real, bag, act, buy, refresh, go, earn, at, use, ...who }: Props) {
  useSpot("store");
  const [slot, setSlot] = useState<Slot | "" | typeof PLANTS>(at ?? "");
  const [open, setOpen] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  /** Brent owns the lot, so he'd never see a price. This shows him what everybody else gets. */
  const [guest, setGuest] = useState(false);
  const stats = useMemo(() => (guest ? { ...real, owner: false } : real), [real, guest]);
  const top = useRef<HTMLDivElement>(null);
  const plants = slot === PLANTS;
  const shelf = slot && !plants ? shelfOf(slot) : null;
  const to = (s: Slot | "" | typeof PLANTS) => { setSlot(s); setNote(""); const box = top.current?.closest(".page-in, dialog"); if (box) box.scrollTop = 0; };
  const list = useMemo(() => {
    if (!slot || slot === PLANTS) return [];
    const rank = (g: Item) => (owns(g.id, stats) ? 1e6 : g.need.dust !== undefined ? g.need.dust : 1e4 - toGet(g, stats).done * 1e3);
    return stock(slot).map((g, i) => ({ g, r: rank(g), i })).sort((a, b) => a.r - b.r || a.i - b.i).map((q) => q.g);
  }, [slot, stats]);
  const tally = (slots: Slot[]) => { const all = slots.flatMap(stock); return `${all.filter((g) => owns(g.id, stats)).length} of ${all.length} yours`; };

  const pay = async (g: Item) => { setBusy(true); setNote(""); const ok = await buy(g.id); setBusy(false); if (ok) sound("bought"); else setNote("That didn't go through. No dust was taken. Try again in a moment."); };
  const wear = async (g: Item) => {
    if (use) return use(g.id);
    const k = keyOf(g);
    const { look } = who;
    const is = (all: readonly string[]) => all.includes(g.slot);
    if (g.slot === "prop") return go("play");
    if (g.slot === "furn") { door.fit = k; return go("play"); }
    if (g.slot === "backdrop") { setBusy(true); const r = await change({ settings: { wallHome: { k } } }); if (r.ok) await refresh(); setBusy(false); return setNote(r.ok ? "Done. It's behind your home screen." : "That didn't save. Try again in a moment."); }
    if (is(shelfOf("base").slots)) { door.open = true; return go("play"); }
    const next: Look = is(MINI_SLOTS) ? { ...look, mini: { ...look.mini, [g.slot]: k } } : g.slot === "pack" ? { ...look, kit: { ...look.kit, pack: k } } : HOUSE.includes(g.slot) ? { ...look, home: { ...look.home, on: true, [g.slot]: k } } : is(CARD_SLOTS) ? { ...look, card: { ...look.card, [g.slot]: k } } : is(PAGE_SLOTS) ? { ...look, flair: { ...look.flair, [g.slot]: k } } : { ...look, porch: { ...look.porch, [g.slot]: k } };
    setBusy(true);
    setNote("");
    const r = await change({ look: next });
    if (r.ok) await refresh();
    setBusy(false);
    setNote(r.ok ? "Done. It's on." : "That didn't save. Try again in a moment.");
  };
  const using = (g: Item) => { const { look } = who; const k = keyOf(g); return [look.mini, look.card, look.flair, look.porch, look.home].some((o) => (o as unknown as Record<string, unknown>)[g.slot] === k) || (g.slot === "pack" && look.kit.pack === k); };
  const egg = async () => { setBusy(true); const g = await act({ do: "egg" }); setBusy(false); if (g) { sound("bought"); setNote("One egg, still warm. It's in your nest in Moon Club."); } else setNote("That didn't go through. No dust was taken. Try again in a moment."); };

  const got = open && owns(open.id, stats);
  const way = open && toGet(open, stats);
  const cost = open?.need.dust;
  return (
    <div className="store" ref={top}>
      <div className="dustbar">
        <span><img src="/icons/dust.webp" alt="" /><b translate="no">{num(bag.dust)}</b> Moon Dust</span>
        <button className="link" onClick={earn}>Get more</button>
      </div>
      {plants ? <>
        <div className="aisle"><button className="link" onClick={() => to("")}><Icon d="M15 5l-7 7 7 7" /><span>All shelves</span></button><h3>Garden</h3></div>
        <GardenShelf bag={bag} act={act} owner={stats.owner} earn={earn} go={go} />
      </> : !shelf ? <>
        <section className="eggshelf">
          <img src="/icons/egg.webp" alt="" />
          <div><h3>Moon Critter egg</h3><p>{bag.eggs === 1 ? "There's one waiting in your nest." : bag.eggs ? `${num(bag.eggs)} eggs are waiting in your nest.` : "One critter, and nobody knows which."}</p>
            <div className="row2"><button className="b pri" disabled={busy || bag.dust < EGG_PRICE} onClick={() => void egg()}>{bag.dust < EGG_PRICE ? `${EGG_PRICE - bag.dust} more dust` : `Get one for ${EGG_PRICE}`}</button>{bag.eggs > 0 && <button className="b sec" onClick={() => go("club")}>Go and hatch</button>}</div>
          </div>
        </section>
        {note && !open && <p className="fine" role="status">{note}</p>}
        <ul className="aisles">
          {SHELVES.map((s) => <li key={s.id}><button onClick={() => to(s.slots[0])}>{s.id === "wall" ? <BoardBit g={item("lights:bulbs")!} look={who.look} /> : s.id === "georgie" ? <MiniPic mini={{ ...who.look.mini, aura: "none" }} /> : <img src={{ play: "/icons/play.webp", house: "/house/icon.webp", inside: "/house/furn-armchair.webp", backs: "/camp/looks.webp", page: "/icons/you.webp", cards: "/icons/cards.webp" }[s.id]} alt="" />}<span><b>{s.name}</b><small>{s.what}</small><em>{tally(s.slots)}</em></span><Icon d="M9 5l7 7-7 7" /></button></li>)}
          <li><button onClick={() => to(PLANTS)}><img src="/icons/garden.webp" alt="" /><span><b>Garden</b><small>A plot of your own, seeds, berries and trees</small><em>{bag.garden.own ? `${Object.keys(bag.garden.book).length} of ${GROWS.length} grown` : "Not yours yet"}</em></span><Icon d="M9 5l7 7-7 7" /></button></li>
        </ul>
        <p className="fine">Nothing here costs real money. Some things can't be bought with dust at all. Tap one and it says how to earn it.</p>
        {real.owner && <label className="guest"><input type="checkbox" checked={guest} onChange={() => setGuest(!guest)} /><span>You're the owner, so all of it's yours. Tick this to see it like everybody else.</span></label>}
      </> : <>
        <div className="aisle"><button className="link" onClick={() => to("")}><Icon d="M15 5l-7 7 7 7" /><span>All shelves</span></button><h3>{shelf.name}</h3></div>
        <div className="chips" role="group" aria-label={shelf.name}>{shelf.slots.map((s) => <button key={s} aria-pressed={s === slot} onClick={() => to(s)}>{SLOT_NAME[s]}</button>)}</div>
        <div className={`racks wares s-${slot}`} key={slot}>
          {list.map((g) => { const own = owns(g.id, stats); const w = toGet(g, stats); return (
            <button key={g.id} className={own ? "gotten" : undefined} onClick={() => { setNote(""); setOpen(g); }}>
              <Art g={g} who={who} /><b>{g.name}</b>
              {own ? <small className="owned3">Yours</small> : g.need.dust !== undefined ? <small className={bag.dust < g.need.dust ? "tag dear3" : "tag"}><img src="/icons/dust.webp" alt="Moon Dust" /><span translate="no">{g.need.dust}</span></small> : <small>{w.how}</small>}
              {!own && w.done > 0 && w.done < 1 && <i className="far"><u style={{ width: `${w.done * 100}%` }} /></i>}
            </button>
          ); })}
        </div>
      </>}
      {open && way && <Sheet title={tr(open.name)} className="ware" close={() => { setOpen(null); setNote(""); }}>
        <Show key={open.id} g={open} who={who} />
        <p className="kindof">{SLOT_NAME[open.slot]}</p>
        {got ? <>
          <p className="fine" role="status">{note || (!use && using(open) ? "Yours, and you're using it right now." : "This one's yours.")}</p>
          {(use || !using(open)) && <button className="b pri" disabled={busy} onClick={() => void wear(open)}>{use ? "Use it" : ON[open.slot] ?? "Put it on him"}</button>}
        </> : cost !== undefined ? <>
          <p className="fine" role="status">{note || (bag.dust < cost ? `It's ${cost} Moon Dust, and you have ${num(bag.dust)}.` : `You have ${num(bag.dust)} Moon Dust. This leaves you ${num(bag.dust - cost)}.`)}</p>
          {bag.dust < cost ? <button className="b sec" onClick={earn}>Ways to get dust</button> : <button className="b pri" disabled={busy || (guest && owns(open.id, real))} onClick={() => void pay(open)}>{guest && owns(open.id, real) ? "Already yours, Brent" : `Get it for ${cost}`}</button>}
        </> : <>
          <p className="fine">{way.how}</p>
          <i className="meter"><u style={{ width: `${Math.max(4, way.done * 100)}%` }} /></i>
          <button className="b sec" onClick={() => go(EARN(open)[0])}>{EARN(open)[1]}</button>
        </>}
      </Sheet>}
    </div>
  );
}
export const StorePage = (p: Props) => <Page className="storep"><Store {...p} /></Page>;
/** The same Store, over the top of something they're in the middle of. */
export function StoreSheet({ close, ...p }: Props & { close(): void }) {
  const leave = (f: () => void) => { close(); f(); };
  return <Sheet title="Store" className="storesheet" close={close}><Store {...p} go={(to) => leave(() => p.go(to))} earn={() => leave(p.earn)} use={p.use && ((id) => leave(() => p.use!(id)))} /></Sheet>;
}
