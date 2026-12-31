import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { glowOf } from "../lib/home/dust";
import { critter, CRITTERS, owns, type PorchSlot, type Stats } from "../lib/home/goods";
import { kinLevels, kinOf } from "../lib/home/growth";
import { clockFace, hourNow, PRESETS, type Clock } from "../lib/home/hours";
import { CLOSE, closeness, COMMANDS, meant, nameOf, understand } from "../lib/home/play";
import { freeSpot, type House } from "../lib/home/house";
import { FREE_THINGS, MAX_HERD, MAX_THINGS, outside, SHOP_PROPS, SKIES, type Look, type Mini, type Sky } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import type { Playground as World, Told } from "../scene/play.js";
import { change, isPractice, oops } from "./api";
import { Called, calledIn, EYE, Gazing, Icon, MiniPic, PetPic } from "./bits";
import { arm, rolling, sound, speak, still as shush, wake, type Mood } from "./chirps";
import type { Engine } from "./engine";
import { CAMERA, Photo } from "./Photo";
import { tr } from "./lang";
import { DustJar } from "./Roam";
import { useSpot } from "./spot";
import { until } from "./Trips";
import { Chest, Inside, Outside, ShelfSheet, Where } from "./HouseKit";
import { Duo, useCompany } from "./Together";
import { WallScreen } from "./Wall";
import { boardPicture, door, useWall } from "./walls";
import { MOON, pick } from "./voice";
import { mine as theirs, More, useStore } from "./till";
import { Driving, trackName, useDriving, WHEEL } from "./Drive";
import { BIN, OneThing, Paths } from "./LandKit";
import { Voice } from "./Workshop";
import { habitsShown, type Quirk } from "../lib/home/habits";
import { homeDay } from "../lib/home/zone";
import { roughly } from "./rough";

const SKY_NAME: Record<Sky, string> = { aurora: "Aurora", ember: "Ember", violet: "Violet", neon: "Neon", frost: "Frost", dawn: "Dawn", deep: "Deep water", storm: "Storm" };
const rough = roughly("play");
type Spoken = { line: string; mood: Mood; at: number };
/** What floats over his head: a little sign for how he sounds. The words are Tyrone's, underneath. */
const PUFF: Partial<Record<Mood, string>> = { what: "?", wow: "!", oops: "!", love: "♥", hum: "♪", proud: "★", sleepy: "z", look: "?" };

/** The island and everybody on it. Used full screen in the app, and smaller at the top of somebody's page. */
export function Ground({ who, look, herd, kin, named, glow, visitors, pals, habits, away = false, mine = true, scrolls = false, still = false, covered = false, dist, up, onWorld, onTold, onSpoken, children }: {
  /** Whose bulletin board stands in it. */ who: string; look: Look; herd: string[]; kin?: Record<string, number>; /** What they've been called. */ named?: Record<string, string>; /** How much Moon Dust he's got, if he's yours. */ glow?: number; visitors?: { u: string; mini: Mini; name?: string; habits?: Quirk[] }[]; pals?: string[]; /** What he's picked up. */ habits?: Quirk[]; away?: boolean; mine?: boolean; /** On a page that scrolls, up and down belongs to the page. */ scrolls?: boolean; still?: boolean; /** Something else has the whole screen. */ covered?: boolean; dist?: number; up?: number;
  onWorld?(w: World | null): void; onTold?(e: Told): void; onSpoken?(s: Spoken): void; children?: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const puff = useRef<HTMLElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [state, setState] = useState<"" | "ready" | "flat">("");
  /** Phones take the graphics back when they're short of room. Each time that happens this goes up, and the place is built again. */
  const [round, setRound] = useState(0);
  const tell = useRef({ onWorld, onTold, onSpoken });
  tell.current = { onWorld, onTold, onSpoken };
  const now = useRef({ look, herd, visitors, pals, habits, away, kin, named, glow });
  now.current = { look, herd, visitors, pals, habits, away, kin, named, glow };
  useEffect(() => {
    let dead = false;
    const told = (e: Told) => {
      if (e.broke) oops("play", e.broke);
      if (e.lost) {
        oops("play", "The phone took the graphics back.");
        rough.on();
        tell.current.onTold?.({ hiding: false, busy: "" });
        if (round < 3) { setState(""); setTimeout(() => !dead && setRound(round + 1), 400); } else setState("flat");
        return;
      }
      // A sound that won't play is never worth losing the rest of what happened.
      if (e.hear) try { sound(e.hear, e.how); } catch (x) { oops("sound", x); }
      if (e.mood) {
        try { speak(e.mood); } catch (x) { oops("sound", x); }
        const p = puff.current;
        if (p) { p.textContent = PUFF[e.mood] ?? ""; p.className = ""; void p.offsetWidth; p.className = `up m-${e.mood}`; }
        const line = e.say ? meant(e.say) : "";
        if (line) tell.current.onSpoken?.({ line, mood: e.mood, at: Date.now() });
      }
      tell.current.onTold?.(e);
    };
    rough.start();
    arm();
    void import("../scene/play.js").then((m) => m.makePlayground(canvas.current!, { on: told, bubble: bubble.current, tags: tags.current, stick: stick.current, rolling, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, mine, scrolls, dist, up, light: round > 0 || rough.is() })).then(async (w) => {
      if (dead) return w.dispose();
      world.current = w;
      if (isPractice()) (window as unknown as { yard: World }).yard = w;
      await w.set(now.current);
      if (dead) return;
      setState("ready");
      setTimeout(rough.done, 4000);
      tell.current.onWorld?.(w);
    }).catch((e: unknown) => { console.error("[playground]", e); if (!dead) setState("flat"); });
    return () => { dead = true; shush(); rough.done(); world.current?.dispose(); world.current = null; tell.current.onWorld?.(null); };
    // Once, unless the phone drops it. Everything after that is a change to the same place.
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = JSON.stringify([look.sky, look.porch, look.clock, look.things, look.lines, look.home, look.mini, herd, kin, named, visitors, pals, habits, away, glow]);
  useEffect(() => { if (state === "ready") void world.current?.set(now.current); }, [all, state]);
  useEffect(() => { world.current?.setStill(still); }, [still, state]);
  useEffect(() => { world.current?.rest(covered); }, [covered, state]);
  // Whatever's on the real board is on this one. It's painted again whenever that changes.
  const wall = useWall(who, state === "ready");
  const page = wall && wall !== "stuck" ? wall : null;
  useEffect(() => { if (state !== "ready" || !page) return; let old = false; void boardPicture(page, page.board, 672).then((c) => !old && world.current?.board(c)).catch((e: unknown) => oops("wall", e)); return () => { old = true; }; }, [page, state]);
  return (
    <div className={`ground${state === "ready" ? " awake" : ""}`} data-sky={look.sky} onPointerDown={wake}>
      <img className="far" src={`/far/${look.porch.place}.webp`} alt="" />
      {state !== "flat" && <canvas key={round} ref={canvas} className={scrolls ? "scrolls" : undefined} role="img" aria-label={mine ? "Your playground. Drag to look around, pinch to come closer, tap anything and Georgie goes to it." : "Their playground. Drag to look around, tap things to see what happens."} />}
      <div ref={bubble} className="puff" aria-hidden="true"><i ref={puff} /></div>
      <div ref={tags} className="tags2" aria-hidden="true" />
      <div ref={stick} className="thumb" aria-hidden="true"><i /></div>
      {state === "" && <p className="wait" role="status">Rolling out the grass.</p>}
      {state === "flat" && <p className="wait">This device can't draw the playground, partner. Everything you've put in it is safe.</p>}
      {children}
    </div>
  );
}
/** What he meant, from the only one who understands him. */
export function Meaning({ s }: { s: Spoken | null }) {
  const [show, setShow] = useState(false);
  useEffect(() => { if (!s) return; setShow(true); const t = setTimeout(() => setShow(false), 2800 + s.line.length * 55); return () => clearTimeout(t); }, [s]);
  return <p className={`meaning${show && s ? " on" : ""}`} role="status"><img src="/icons/tyrone.webp" alt="Tyrone" />{s && show && <b>{s.line}</b>}</p>;
}

const TOOLS = [["things", "Things"], ["paths", "Paths"], ["critters", "Critters"], ["place", "Place"], ["sky", "Sky"], ["border", "Border"]] as const;
type Tool = (typeof TOOLS)[number][0];
export function Playground({ look: first, bag, stats, act, say, onSaved, still, go, pour, pouring }: { /** Moon Dust on his antenna. */ pour(): void; pouring: boolean; look: Look; bag: Bag; stats: Stats; act(a: Act): Promise<Gave | null>; say: Engine["say"]; onSaved(): Promise<void>; still: boolean; go(p: string): void }) {
  const [look, setLook] = useState(first);
  const [world, setWorld] = useState<World | null>(null);
  /** What they asked for before he was ready to hear it. He does it as soon as he is. */
  const early = useRef<((w: World) => void) | null>(null);
  const ask = (f: (w: World) => void) => { wake(); if (world) f(world); else early.current = f; };
  const ready = useCallback((w: World | null) => { setWorld(w); if (w && early.current) { const f = early.current; early.current = null; setTimeout(() => f(w), 700); } }, []);
  const [spoken, setSpoken] = useState<Spoken | null>(null);
  /** What they're doing up right now, if anything: the yard, the outside of the house, or the inside. */
  const [mode, setMode] = useState<"" | "yard" | "out" | "in">("");
  const build = mode !== "";
  const [indoors, setIndoors] = useState(false);
  const [gazing, setGazing] = useState(false);
  const gaze = (on: boolean) => { setGazing(on); ask((w) => w.gaze(on)); };
  /** Which piece of furniture they're holding, which one's shelves are open, and whether the chest is. */
  const [held, setHeld] = useState(-1);
  const [shelf, setShelf] = useState(-1);
  const [chest, setChest] = useState(false);
  const [tool, setTool] = useState<Tool>("things");
  const [picked, setPicked] = useState({ i: -1, k: "" });
  /** What a finger draws on the ground next, which path they've picked up, and which note a tap gives a stone. */
  const [pen, setPen] = useState("");
  const [held2, setHeld2] = useState(-1);
  const [note, setNote] = useState(-1);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [hiding, setHiding] = useState(false);
  const [doing, setDoing] = useState("");
  const [state, setState] = useState<"" | "saving" | "saved" | "stuck">("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [wall, setWall] = useState(door.open);
  useEffect(() => { door.open = false; }, []);
  const [close, setClose] = useState<{ id: string; days: number; up: boolean; dust: number } | null>(null);
  // ---- whoever's come over ----
  const { all: company, start: playWith } = useCompany("", true, world);
  const callers = company?.callers ?? [];
  const visitors = useMemo(() => callers.slice(0, 3).map((x) => ({ u: x.u, mini: x.mini, name: x.name, habits: x.habits })), [JSON.stringify(callers.map((x) => [x.u, x.mini, x.habits]))]); // eslint-disable-line react-hooks/exhaustive-deps
  const [withU, setWithU] = useState("");
  const [won, setWon] = useState("");
  const mate = callers.find((x) => x.u === withU);
  const habits = useMemo(() => habitsShown(bag.habits, bag.bond, homeDay()), [bag.habits, bag.bond]);
  const trip = bag.trip && bag.trip.back > Date.now() ? bag.trip : null;

  // ---- saving, a moment after they stop ----
  const rest = useRef(first);
  rest.current = first;
  const waiting = useRef<Look | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saved = useRef(onSaved);
  saved.current = onSaved;
  const flush = useCallback(async () => {
    const l = waiting.current;
    if (!l) return;
    waiting.current = null;
    const r = await change({ look: l });
    if (!r.ok) { waiting.current ??= l; return setState("stuck"); }
    setState("saved");
    await saved.current();
  }, []);
  useEffect(() => () => { clearTimeout(timer.current); void flush(); }, [flush]);
  const latest = useRef(look);
  const set = useCallback((c: Partial<Look>) => {
    // Only ever what's in the playground. His paint, their card and their words are changed somewhere else.
    const { mini, card, show, motto, about, song, font, ink } = rest.current;
    const l = { ...latest.current, ...c, mini, card, show, motto, about, song, font, ink };
    latest.current = l;
    setLook(l);
    waiting.current = l;
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }, [flush]);
  const shown: Look = { ...look, mini: first.mini };
  const { up } = useStore();
  const herd = outside(look, stats);
  const kin = useMemo(() => kinLevels(bag.kin, herd), [bag.kin, herd.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = CRITTERS.filter((c) => stats.owner || stats.critters.includes(c.id));
  const pals = useMemo(() => [look.pet, ...Object.keys(bag.bond).filter((k) => closeness(bag.bond[k]) === 3)].filter(Boolean), [bag.bond, look.pet]);

  // ---- driving ----
  const wheel = useDriving((i) => trackName("me", latest.current.lines[i]?.p));
  const { hear } = wheel;
  useSpot(wheel.on ? "play.drive" : mode === "yard" ? "play.build" : build || indoors ? "play.house" : "play");
  const drive = (on: boolean) => ask((w) => w.drive(on));

  // ---- him ----
  const days = useRef(bag);
  days.current = bag;
  const wants = useRef(pour);
  wants.current = pour;
  const told = useCallback((e: Told) => {
    hear(e);
    if (e.board) setWall(true);
    if (e.asleep) wants.current();
    if (e.caller) { setWithU(e.caller); setWon(""); }
    if (e.won) setWon(e.won);
    if (e.busy?.startsWith("romp:")) setWon("");
    if (e.plot) set({ things: e.plot });
    if (e.lines) set({ lines: e.lines });
    if (e.line !== undefined) { setHeld2(e.line); setNote(-1); if (e.line >= 0) { setTool("paths"); setPen(""); } }
    if (e.stroke === "done") setPen("");
    if (e.stroke === "short") say("Hold your finger down and draw it a bit further, partner.");
    if (e.stroke === "full") say("That's as much path as the ground will take, partner. Take one away first.");
    if (e.items) set({ home: { ...latest.current.home, items: e.items } });
    if (e.piece !== undefined) setHeld(e.piece);
    if (e.shelf !== undefined) setShelf(e.shelf);
    if (e.chest) setChest(true);
    if (e.inside !== undefined) setIndoors(e.inside);
    if (e.pick !== undefined) { setPicked({ i: e.pick, k: e.k ?? "" }); if (e.pick >= 0) { setTool("things"); setPen(""); } }
    if (e.hiding !== undefined) setHiding(e.hiding);
    if (e.busy !== undefined) setDoing(e.busy);
    if (e.met) {
      const id = e.met;
      const b = days.current;
      const today = homeDay();
      if (b.mates.day === today && b.mates.who.includes(id)) return;
      void act({ do: "play", critter: id }).then((g) => { if (g) setClose({ id, days: (b.bond[id] ?? 0) + 1, up: closeness((b.bond[id] ?? 0) + 1) > closeness(b.bond[id] ?? 0), dust: g.dust ?? 0 }); });
    }
  }, [act, set, hear, say]);
  useEffect(() => { if (!close) return; const t = setTimeout(() => setClose(null), 5200); return () => clearTimeout(t); }, [close]);
  const listen = () => {
    const said = text.trim();
    if (!said) return;
    const names = [...herd.flatMap((id) => (bag.named[id] ? [{ id, kind: "meet" as const, name: bag.named[id], own: true }] : [])), ...herd.map((id) => ({ id, kind: "meet" as const, name: tr(critter(id)?.name ?? "") })), ...[...new Set(look.things.map((t) => t.k))].map((id) => ({ id, kind: "use" as const, name: tr(nameOf(id)) }))];
    const r = understand(said, names, habits.map((q) => q.id));
    ask((w) => { if (r.do === "tell") w.tell(r.id); else if (r.do === "habit") w.habit(r.id || undefined); else w[r.do](r.id); });
    setText("");
  };
  const snap = async () => { await world?.pose(); const b = await world?.shot(); if (b) { sound("shutter"); setPhoto(b); } };

  // ---- building ----
  const setHouse = useCallback((c: Partial<House>) => set({ home: { ...latest.current.home, ...c } }), [set]);
  const start = (to: "" | "yard" | "out" | "in") => {
    setPicked({ i: -1, k: "" });
    setHeld(-1);
    setPen("");
    setHeld2(-1);
    ask((w) => { if (mode === "yard" && to !== "yard") w.edit(false); if (to === "yard") { if (mode !== "yard") w.doUp(""); w.edit(true); } else w.doUp(to); });
    setMode(to);
    if (!to) { void flush(); say(pick("saved", MOON.saved)); }
  };
  const hold = (i: number) => { setHeld(i); world?.hold(i); };
  // Something they just got in the Store, on its way in.
  useEffect(() => { const k = door.fit; if (!k || !world) return; door.fit = undefined; start("in"); setHouse({ on: true, items: [...latest.current.home.items, freeSpot(latest.current.home.items, k)] }); setTimeout(() => hold(latest.current.home.items.length - 1), 900); }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  const draw = (k: string) => { setPen(k); setNote(-1); world?.draw(k); };
  // A path they just got in the Store, ready to draw with.
  useEffect(() => { const k = door.land; if (!k || !world) return; door.land = undefined; start("yard"); setTool("paths"); setTimeout(() => draw(k), 60); }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = (k: string) => { setPen(""); if (look.things.filter((t) => t.k !== "board").length >= MAX_THINGS) return say("That's a full yard, partner. Take something away first."); world?.add(k); };
  const wear = (slot: PorchSlot, k: string) => set({ porch: { ...latest.current.porch, [slot]: k } });
  const rack = (slot: PorchSlot, art: (k: string) => string) => (
    <div className="racks spots">{theirs(slot, stats).map((g) => { const k = g.id.split(":")[1]; return (
      <button key={k} aria-pressed={shown.porch[slot] === k} onClick={() => wear(slot, k)}><span className={`spot${slot === "air" ? " skyish" : ""}`} data-sky={look.sky}>{slot === "air" ? <i className={`w-${k}`} /> : <img src={art(k)} alt="" loading="lazy" />}</span><b>{g.name}</b></button>
    ); })}<More slot={slot} stats={stats} use={(id) => wear(slot, id.split(":")[1])} /></div>
  );
  const out = (id: string) => {
    const now = look.herd[0] === "none" ? [] : herd;
    if (now.includes(id)) { const left = now.filter((k) => k !== id); return set({ herd: left.length ? left : ["none"], pet: look.pet === id ? "" : look.pet }); }
    if (now.length >= MAX_HERD) return say("Six at a time, partner. Send somebody in first.");
    set({ herd: [...now, id] });
  };
  const c = close && critter(close.id);
  return (
    <div className={`play${build ? " building" : ""}${wheel.on ? " wheeling" : ""}`}>
      <Ground who="" look={shown} herd={herd} kin={kin} named={bag.named} glow={Math.ceil(glowOf(bag.fuel, Date.now()) * 40) / 40} pals={pals} habits={habits} visitors={visitors} away={Boolean(trip)} still={still} covered={wall || up || pouring} onWorld={ready} onTold={told} onSpoken={setSpoken}>
        {wheel.on && world && <Driving world={world} state={wheel} done={() => drive(false)} />}
        {!wheel.on && <div className="pkeys">
          {!build && !indoors && <button aria-label="Look around" aria-pressed={gazing} onClick={() => gaze(!gazing)}><Icon d={EYE} /></button>}
          {!build && !gazing && <button aria-label="Decorate" onClick={() => start(indoors ? "in" : "yard")}><Icon d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3" /></button>}
          {!build && !gazing && !indoors && <button aria-label="See the whole place" onClick={() => ask((w) => w.whole())}><Icon d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></button>}
          {!build && !gazing && look.home.on && <button className={indoors ? "homekey on" : "homekey"} aria-label={indoors ? "Go outside" : "Go in the house"} aria-pressed={indoors} onClick={() => ask((w) => w.inside(!indoors))}><Icon d="M4 11.500L12 4.500l8 7M6 10v10h12V10M10 20v-6h4v6" /></button>}
          {!build && !gazing && <button aria-label="Bulletin board" onClick={() => setWall(true)}><Icon d="M4 5h16v12H4zM8 17l-1.500 4M16 17l1.500 4M8 9h4v4H8zM15 9h1.500M15 12h1.500" /></button>}
          {!build && !gazing && <button aria-label="Go to the garden" onClick={() => go("garden")}><Icon d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2.500-5 7-5 0 4-3 5-7 5z" /></button>}
          {!build && <button aria-label="Take a photo" onClick={() => void snap()}><Icon d={CAMERA} /></button>}
          <Voice />
        </div>}
        {gazing && !build && <Gazing done={() => gaze(false)} />}
        {!build && !trip && !wheel.on && glowOf(bag.fuel, Date.now()) <= 0 && <button className="wakeme inplay" onClick={pour}><DustJar glow={1} size={22} />{bag.fuel.at ? "He's out of dust" : "Wake him up"}</button>}
        {c && close && <div className="closer" role="status"><PetPic id={close.id} level={kin[close.id] ?? 1} px={128} /><div><b>{close.up ? CLOSE[closeness(close.days)] : <Called id={close.id} named={bag.named} />}</b><span>{close.up && closeness(close.days) > 1 ? (bag.named[close.id] ? `Georgie and ${bag.named[close.id]}` : `Georgie and the ${tr(c.name)}`) : close.days === 1 ? "First day together" : `${close.days} days together`}</span></div>{close.dust > 0 && <em>{`+${close.dust} dust`}</em>}</div>}
        {mode === "in" && held >= 0 && look.home.items[held] && (
          <div className="tools" role="group" aria-label="Furniture">
            <button aria-label={look.home.items[held].w ? "The wall to the left" : "Turn left"} onClick={() => world?.nudge(look.home.items[held].w ? -1 : 45)}><Icon d="M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12H9" /></button>
            <button aria-label={look.home.items[held].w ? "The wall to the right" : "Turn right"} onClick={() => world?.nudge(look.home.items[held].w ? 1 : -45)}><Icon d="M16 5l4 4-4 4M20 9h-9a6 6 0 0 0 0 12h4" /></button>
            {look.home.items[held].k !== "trunk" && <button className="bad" aria-label="Put it away" onClick={() => { const items = look.home.items.filter((_, i) => i !== held); hold(-1); setHouse({ items }); sound("fold"); }}><Icon d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13" /></button>}
          </div>
        )}
        {(mode === "out" || (mode === "in" && held < 0)) && <p className="hint" role="status">{{ "": mode === "out" ? "Drag to look round it." : "Tap a piece to pick it up. Drag anywhere else to look round.", saving: "Saving.", saved: "Saved.", stuck: "That didn't save. Change anything to try again." }[state]}</p>}
        {mode === "yard" && (picked.i >= 0 ? (
          <div className="tools" role="group" aria-label={nameOf(picked.k)}>
            <button aria-label="Turn left" onClick={() => world?.tweak({ turn: 30 })}><Icon d="M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12H9" /></button>
            <button aria-label="Turn right" onClick={() => world?.tweak({ turn: -30 })}><Icon d="M16 5l4 4-4 4M20 9h-9a6 6 0 0 0 0 12h4" /></button>
            <button aria-label="Smaller" onClick={() => world?.tweak({ size: -0.12 })}><Icon d="M5 12h14" /></button>
            <button aria-label="Bigger" onClick={() => world?.tweak({ size: 0.12 })}><Icon d="M12 5v14M5 12h14" /></button>
            {picked.k !== "board" && <button className="bad" aria-label="Take it away" onClick={() => world?.tweak({ gone: true })}><Icon d={BIN} /></button>}
          </div>
        ) : held2 >= 0 && look.lines[held2] ? (
          <div className="tools" role="group" aria-label="Path"><button className="bad" aria-label="Take it away" onClick={() => world?.line({ gone: true })}><Icon d={BIN} /></button></div>
        ) : pen ? <p className="hint" role="status">Draw it on the ground. Two fingers move the view.</p> : <p className="hint" role="status">{{ "": "Tap a thing to pick it, then drag it.", saving: "Saving.", saved: "Saved.", stuck: "That didn't save. Change anything to try again." }[state]}</p>)}
      </Ground>

      {build ? (
        <div className="crate">
          <div className="cratebar"><Where value={mode} house={look.home.on} pick={start} /><button className="b pri" onClick={() => start("")}>Done</button></div>
          {mode !== "yard" ? <div className="cratein" key={`${mode}${held >= 0}`}>{mode === "out" ? <Outside house={look.home} set={setHouse} stats={stats} /> : <Inside house={look.home} set={setHouse} stats={stats} at={held} hold={hold} mini={first.mini} kit={look.kit} say={say} />}</div> : <div className="cratein" key={`${tool}${picked.i >= 0 || held2 >= 0}`}>
            <div className="chips" role="group" aria-label="What to change">{TOOLS.map(([t, n]) => <button key={t} aria-pressed={t === tool} onClick={() => { setTool(t); if (pen || held2 >= 0) draw(""); if (picked.i >= 0) world?.draw(""); }}>{n}</button>)}</div>
            {tool === "things" && picked.i >= 0 && <OneThing k={picked.k} c={look.things[picked.i]?.c ?? ""} world={world} leave={() => world?.draw("")} />}
            {tool === "paths" && <Paths look={look} stats={stats} pen={pen} held={held2} note={note} world={world} draw={draw} brush={(n) => { setNote(n); world?.line({ brush: n }); }} />}
            {tool === "things" && picked.i < 0 && <>
              <p className="fine">{`${look.things.filter((x) => x.k !== "board").length} of ${MAX_THINGS} out. Tap one that's there to move it, turn it or paint it.`}</p>
              <div className="racks spots">{[...SHOP_PROPS.filter((k) => owns(`prop:${k}`, stats)), ...FREE_THINGS].map((k) => <button key={k} onClick={() => add(k)}><img src={`/things/${k}.webp`} alt="" loading="lazy" /><b>{nameOf(k)}</b></button>)}<More slot="prop" stats={stats} use={(id) => add(id.split(":")[1])} /></div>
            </>}
            {tool === "critters" && (found.length ? <>
              <p className="fine">Up to six out at a time. The one with the heart is Georgie's best friend and stays close.</p>
              <div className="racks spots herd">{found.map((k) => { const n = bag.bond[k.id] ?? 0; return <div key={k.id}><button aria-pressed={herd.includes(k.id)} onClick={() => out(k.id)}><PetPic id={k.id} level={kinOf(bag.kin[k.id] ?? 0).level} /><b><Called id={k.id} named={bag.named} /></b><small>{CLOSE[closeness(n)]}</small></button><button className="heart" aria-label={`Best friend: ${calledIn(k.id, bag.named)}`} aria-pressed={look.pet === k.id} onClick={() => set(look.pet === k.id ? { pet: "" } : { pet: k.id, herd: herd.includes(k.id) ? herd : [...herd.slice(0, MAX_HERD - 1), k.id] })}><Icon d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z" /></button></div>; })}</div>
            </> : <div className="none"><img src="/critters/face/alley-fox.webp" alt="" /><p>Nobody's moved in yet. Hatch an egg or follow the tracks in Moon Club, and whoever you find can live here.</p><button className="b sec" onClick={() => go("club")}>Open Moon Club</button></div>)}
            {tool === "place" && rack("place", (k) => `/far/s/${k}.webp`)}
            {tool === "border" && rack("border", (k) => `/things/b-${k}.webp`)}
            {tool === "sky" && <><Hours clock={look.clock} world={world} set={(clock) => set({ clock })} /><h3>Night sky</h3><div className="swatches">{SKIES.map((k) => <button key={k} data-sky={k} aria-pressed={look.sky === k} onClick={() => set({ sky: k })}><i /><span>{SKY_NAME[k]}</span></button>)}</div><h3>Weather</h3>{rack("air", () => "")}</>}
          </div>}
        </div>
      ) : gazing || wheel.on ? null : trip ? (
        <div className="pad isout"><p><b>{`Georgie's out: ${tr(placeName(trip.to))}`}</b><span>{until(trip.back - Date.now())}</span></p><button className="b sec" onClick={() => go("mini")}>See his trip</button><button className="b pri" onClick={async () => { if (await act({ do: "recall" })) say("He turned right around, partner. No hard feelings."); }}>Call him home</button></div>
      ) : (
        <div className="pad">
          <Meaning s={spoken} />
          {herd.length + visitors.length > 0 && <div className="visits" role="group" aria-label="Go and see">{callers.slice(0, 3).map((x) => <button key={x.u} className={x.here ? "caller on" : "caller"} aria-label={`${x.name}'s Georgie`} aria-pressed={withU === x.u} onClick={() => { setWon(""); setWithU(withU === x.u ? "" : x.u); }}><MiniPic mini={x.mini} px={176} /></button>)}{herd.map((id) => <button key={id} aria-label={`Go and see: ${calledIn(id, bag.named)}`} title={bag.named[id]} aria-pressed={doing === id} onClick={() => ask((w) => w.meet(id))}><PetPic id={id} level={kin[id] ?? 1} px={128} />{closeness(bag.bond[id] ?? 0) > 1 && <i className={`h${closeness(bag.bond[id] ?? 0)}`}><Icon d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z" /></i>}</button>)}</div>}
          {mate && !typing ? (
            <Duo c={mate} name={mate.name} title={`${mate.name}'s Georgie`} watching={mate.here} doing={doing} won={won === "host" ? "Your Georgie won." : won ? `${callers.find((x) => x.u === won)?.name ?? ""}'s Georgie won.` : ""} start={(k) => playWith(mate.u, k)} close={() => setWithU("")} page={() => go(`@${mate.u}`)} />
          ) : typing ? (
            <form className="hey" onSubmit={(e) => { e.preventDefault(); listen(); }}><input autoFocus value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} maxLength={80} placeholder="Fetch, dance, go see the fox" aria-label="Say something to Georgie" enterKeyHint="send" autoComplete="off" /><button className="b pri" disabled={!text.trim()}>Say it</button><button type="button" className="x" aria-label="Close" onClick={() => setTyping(false)}><Icon d="M5 5l14 14M19 5L5 19" /></button></form>
          ) : (
            <div className="cmds" key={hiding ? "hiding" : "free"} role="group" aria-label="Tell Georgie">
              {hiding && <button className="hot" onClick={() => ask((w) => w.tell("come"))}><Icon d="M5 5l14 14M19 5L5 19" /><span>I give up</span></button>}
              {!hiding && <button className="wheelkey" onClick={() => drive(true)}><Icon d={WHEEL} /><span>Drive</span></button>}
              {look.lines.some((l) => l.k === "chime") && <button aria-pressed={doing === "ride" || undefined} onClick={() => ask((w) => w.ride())}><Icon d="M9 18V6l10-2.500v12M9 18a2.600 2.600 0 1 1-2.600-2.600A2.600 2.600 0 0 1 9 18zM19 15.500a2.600 2.600 0 1 1-2.600-2.600 2.600 2.600 0 0 1 2.600 2.600z" /><span>Play my stones</span></button>}
              <button onClick={() => { wake(); setTyping(true); }}><Icon d="M4 5h16v11H10l-4.500 4v-4H4z" /><span>Say something</span></button>
              {habits.length > 0 && <button aria-pressed={doing.startsWith("habit:") || undefined} onClick={() => ask((w) => w.habit())}><Icon d="M12 3.500l2.300 5 5.200.6-3.900 3.600 1.100 5.300-4.700-2.700L7.300 18l1.100-5.300L4.500 9.100l5.200-.6z" /><span>One of his habits</span></button>}
              {COMMANDS.map((x) => <button key={x.id} aria-pressed={doing === x.id || undefined} onClick={() => ask((w) => w.tell(doing === "follow" && x.id === "follow" ? "stay" : x.id))}><Icon d={x.d} /><span>{x.name}</span></button>)}
            </div>
          )}
        </div>
      )}
      {wall && <WallScreen mine={{ bag, stats, act }} say={say} go={go} close={() => setWall(false)} />}
      {shelf >= 0 && !build && <ShelfSheet i={shelf} house={look.home} set={setHouse} stats={stats} mini={first.mini} kit={look.kit} close={() => setShelf(-1)} />}
      {chest && !build && <Chest house={look.home} set={setHouse} stats={stats} mini={first.mini} kit={look.kit} close={() => setChest(false)} />}
      {photo && <Photo blob={photo} name="georgie.jpg" alt="Georgie's playground" close={() => setPhoto(null)} />}
    </div>
  );
}
const tongue = () => document.documentElement.lang || "en";
/**
 * What time it is out there. The slider moves the light as fast as a finger does, straight in the scene, and only what
 * they settle on is saved. While the day's going round by itself, the slider goes round with it.
 */
function Hours({ clock, world, set }: { clock: Clock; world: World | null; set(c: Clock): void }) {
  const bar = useRef<HTMLInputElement>(null);
  const face = useRef<HTMLElement>(null);
  const held = useRef(false);
  const now = useRef(clock);
  now.current = clock;
  const show = useCallback((h: number) => { const at = clockFace(h, tongue()); if (face.current) face.current.textContent = at; bar.current?.setAttribute("aria-valuetext", at); }, []);
  useEffect(() => {
    const follow = () => { if (held.current) return; const h = world?.hour() ?? (now.current.mode === "real" ? hourNow() : now.current.hour); if (bar.current) bar.current.value = String(h); show(h); };
    follow();
    const t = setInterval(follow, 200);
    return () => clearInterval(t);
  }, [world, show]);
  const slide = (e: { currentTarget: HTMLInputElement }) => { held.current = true; const hour = Number(e.currentTarget.value) % 24; world?.time({ ...clock, mode: "still", hour }); show(hour); };
  const settle = () => { if (!held.current) return; held.current = false; set({ ...clock, mode: "still", hour: Math.round((Number(bar.current!.value) % 24) * 100) / 100 }); };
  const near = clock.mode === "still" ? PRESETS.find((p) => Math.abs(p.hour - clock.hour) < 0.26)?.id : undefined;
  return (
    <section className="hours">
      <div className="hourtop"><h3>Time of day</h3><b ref={face} translate="no" /></div>
      <div className="suns" role="group" aria-label="Time of day">{PRESETS.map((p) => <button key={p.id} className={`sun-${p.id}`} aria-pressed={near === p.id} onClick={() => set({ ...clock, mode: "still", hour: p.hour })}><i /><span>{p.name}</span></button>)}</div>
      <input ref={bar} className="dial" type="range" min={0} max={24} step={0.05} defaultValue={clock.hour} aria-label="What time it is" onInput={slide} onPointerUp={settle} onKeyUp={settle} onBlur={settle} onPointerCancel={settle} />
      <div className="chips" role="group" aria-label="Does time pass?">
        <button aria-pressed={clock.mode === "still"} onClick={() => set({ ...clock, mode: "still", hour: Math.round((world?.hour() ?? clock.hour) * 100) / 100 })}>Hold it there</button>
        <button aria-pressed={clock.mode === "loop" && clock.pace === "slow"} onClick={() => set({ ...clock, mode: "loop", pace: "slow" })}>Slow days</button>
        <button aria-pressed={clock.mode === "loop" && clock.pace === "quick"} onClick={() => set({ ...clock, mode: "loop", pace: "quick" })}>Quick days</button>
        <button aria-pressed={clock.mode === "real"} onClick={() => set({ ...clock, mode: "real" })}>Same as outside</button>
      </div>
      <p className="fine">{clock.mode === "real" ? "It's morning in there when it's morning where you are." : clock.mode === "loop" ? "The day goes round by itself. Lamps come on when it gets dark." : "It stays like this until you change it."}</p>
    </section>
  );
}
