import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { critter, CRITTERS, inSlot, item, owns, toGet, type PorchSlot, type Stats } from "../lib/home/goods";
import { kinLevels, kinOf } from "../lib/home/growth";
import { clockFace, hourNow, PRESETS, type Clock } from "../lib/home/hours";
import { CLOSE, closeness, COMMANDS, meant, nameOf, understand } from "../lib/home/play";
import { FREE_THINGS, MAX_HERD, MAX_THINGS, outside, SHOP_PROPS, SKIES, type Look, type Mini, type Sky } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import type { Playground as World, Told } from "../scene/play.js";
import { change, oops } from "./api";
import { Icon, num, PetPic } from "./bits";
import { hush, hushed, sound, speak, wake, type Mood } from "./chirps";
import type { Engine } from "./engine";
import { giveFile } from "./framing";
import { tr } from "./lang";
import { useSpot } from "./spot";
import { until } from "./Trips";
import { WallScreen } from "./Wall";
import { boardPicture, door, useWall } from "./walls";
import { MOON, pick } from "./voice";
import { Price } from "./Workshop";

const SKY_NAME: Record<Sky, string> = { aurora: "Aurora", ember: "Ember", violet: "Violet", neon: "Neon", frost: "Frost", dawn: "Dawn", deep: "Deep water", storm: "Storm" };
/**
 * Whether this phone has had trouble with the playground. If a visit starts and never gets going (the browser gave up on the page),
 * or the graphics are taken away, the next one is built lighter. It tries the full thing again a day later.
 */
const rough = {
  is() { try { const at = Number(localStorage.getItem("play-rough") ?? 0); return Date.now() - at < 86_400_000; } catch { return false; } },
  on() { try { localStorage.setItem("play-rough", String(Date.now())); } catch { /* It just tries the full one next time. */ } },
  start() { try { if (localStorage.getItem("play-starting")) rough.on(); localStorage.setItem("play-starting", "1"); } catch { /* Same. */ } },
  done() { try { localStorage.removeItem("play-starting"); } catch { /* Same. */ } },
};
type Spoken = { line: string; mood: Mood; at: number };
/** What floats over his head: a little sign for how he sounds. The words are Tyrone's, underneath. */
const PUFF: Partial<Record<Mood, string>> = { what: "?", wow: "!", oops: "!", love: "♥", hum: "♪", proud: "★", sleepy: "z", look: "?" };

/** The island and everybody on it. Used full screen in the app, and smaller at the top of somebody's page. */
export function Ground({ who, look, herd, kin, visitors, pals, away = false, mine = true, scrolls = false, still = false, dist, up, onWorld, onTold, onSpoken, children }: {
  /** Whose bulletin board stands in it. */ who: string; look: Look; herd: string[]; kin?: Record<string, number>; visitors?: { u: string; mini: Mini }[]; pals?: string[]; away?: boolean; mine?: boolean; /** On a page that scrolls, up and down belongs to the page. */ scrolls?: boolean; still?: boolean; dist?: number; up?: number;
  onWorld?(w: World | null): void; onTold?(e: Told): void; onSpoken?(s: Spoken): void; children?: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const puff = useRef<HTMLElement>(null);
  const world = useRef<World | null>(null);
  const [state, setState] = useState<"" | "ready" | "flat">("");
  /** Phones take the graphics back when they're short of room. Each time that happens this goes up, and the place is built again. */
  const [round, setRound] = useState(0);
  const tell = useRef({ onWorld, onTold, onSpoken });
  tell.current = { onWorld, onTold, onSpoken };
  const now = useRef({ look, herd, visitors, pals, away, kin });
  now.current = { look, herd, visitors, pals, away, kin };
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
      if (e.hear) sound(e.hear);
      if (e.mood) {
        speak(e.mood);
        const p = puff.current;
        if (p) { p.textContent = PUFF[e.mood] ?? ""; p.className = ""; void p.offsetWidth; p.className = `up m-${e.mood}`; }
        const line = e.say ? meant(e.say) : "";
        if (line) tell.current.onSpoken?.({ line, mood: e.mood, at: Date.now() });
      }
      tell.current.onTold?.(e);
    };
    rough.start();
    void import("../scene/play.js").then((m) => m.makePlayground(canvas.current!, { on: told, bubble: bubble.current, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, mine, scrolls, dist, up, light: round > 0 || rough.is() })).then(async (w) => {
      if (dead) return w.dispose();
      world.current = w;
      await w.set(now.current);
      if (dead) return;
      setState("ready");
      setTimeout(rough.done, 4000);
      tell.current.onWorld?.(w);
    }).catch((e: unknown) => { console.error("[playground]", e); if (!dead) setState("flat"); });
    return () => { dead = true; rough.done(); world.current?.dispose(); world.current = null; tell.current.onWorld?.(null); };
    // Once, unless the phone drops it. Everything after that is a change to the same place.
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = JSON.stringify([look.sky, look.porch, look.clock, look.things, look.mini, herd, kin, visitors?.map((v) => v.u), pals, away]);
  useEffect(() => { if (state === "ready") void world.current?.set(now.current); }, [all, state]);
  useEffect(() => { world.current?.setStill(still); }, [still, state]);
  // Whatever's on the real board is on this one. It's painted again whenever that changes.
  const wall = useWall(who, state === "ready");
  const page = wall && wall !== "stuck" ? wall : null;
  useEffect(() => { if (state !== "ready" || !page) return; let old = false; void boardPicture(page, page.board, 672).then((c) => !old && world.current?.board(c)).catch((e: unknown) => oops("wall", e)); return () => { old = true; }; }, [page, state]);
  return (
    <div className={`ground${state === "ready" ? " ready" : ""}`} data-sky={look.sky} onPointerDown={wake}>
      <img className="far" src={`/far/${look.porch.place}.webp`} alt="" />
      {state !== "flat" && <canvas key={round} ref={canvas} className={scrolls ? "scrolls" : undefined} role="img" aria-label={mine ? "Your playground. Drag to look around, pinch to come closer, tap anything and Georgie goes to it." : "Their playground. Drag to look around, tap things to see what happens."} />}
      <div ref={bubble} className="puff" aria-hidden="true"><i ref={puff} /></div>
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

const TOOLS = [["things", "Things"], ["critters", "Critters"], ["place", "Place"], ["sky", "Sky"], ["border", "Border"]] as const;
type Tool = (typeof TOOLS)[number][0];
export function Playground({ look: first, bag, stats, dust, act, buy, say, onSaved, still, go }: { look: Look; bag: Bag; stats: Stats; dust: number; act(a: Act): Promise<Gave | null>; buy(id: string): Promise<boolean>; say: Engine["say"]; onSaved(): Promise<void>; still: boolean; go(p: string): void }) {
  const [look, setLook] = useState(first);
  const [world, setWorld] = useState<World | null>(null);
  /** What they asked for before he was ready to hear it. He does it as soon as he is. */
  const early = useRef<((w: World) => void) | null>(null);
  const ask = (f: (w: World) => void) => { wake(); if (world) f(world); else early.current = f; };
  const ready = useCallback((w: World | null) => { setWorld(w); if (w && early.current) { const f = early.current; early.current = null; setTimeout(() => f(w), 700); } }, []);
  const [spoken, setSpoken] = useState<Spoken | null>(null);
  const [build, setBuild] = useState(false);
  const [tool, setTool] = useState<Tool>("things");
  const [picked, setPicked] = useState({ i: -1, k: "" });
  /** Something they're trying out but don't own. It shows here and nowhere else until it's theirs. */
  const [want, setWant] = useState("");
  const [buying, setBuying] = useState(false);
  const [quiet, setQuiet] = useState(hushed());
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [hiding, setHiding] = useState(false);
  const [doing, setDoing] = useState("");
  const [state, setState] = useState<"" | "saving" | "saved" | "stuck">("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [wall, setWall] = useState(door.open);
  useEffect(() => { door.open = false; }, []);
  const [close, setClose] = useState<{ id: string; days: number; up: boolean; dust: number } | null>(null);
  const trip = bag.trip && bag.trip.back > Date.now() ? bag.trip : null;
  useSpot(build ? "play.build" : "play");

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
  const [slotOf, wanted] = want.split(":") as [PorchSlot | "prop", string];
  const shown: Look = want && slotOf !== "prop" ? { ...look, mini: first.mini, porch: { ...look.porch, [slotOf]: wanted } } : { ...look, mini: first.mini };
  const herd = outside(look, stats);
  const kin = useMemo(() => kinLevels(bag.kin, herd), [bag.kin, herd.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = CRITTERS.filter((c) => stats.owner || stats.critters.includes(c.id));
  const pals = useMemo(() => [look.pet, ...Object.keys(bag.bond).filter((k) => closeness(bag.bond[k]) === 3)].filter(Boolean), [bag.bond, look.pet]);

  // ---- him ----
  const days = useRef(bag);
  days.current = bag;
  const told = useCallback((e: Told) => {
    if (e.board) setWall(true);
    if (e.plot) set({ things: e.plot });
    if (e.pick !== undefined) setPicked({ i: e.pick, k: e.k ?? "" });
    if (e.hiding !== undefined) setHiding(e.hiding);
    if (e.busy !== undefined) setDoing(e.busy);
    if (e.met) {
      const id = e.met;
      const b = days.current;
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      if (b.mates.day === today && b.mates.who.includes(id)) return;
      void act({ do: "play", critter: id }).then((g) => { if (g) setClose({ id, days: (b.bond[id] ?? 0) + 1, up: closeness((b.bond[id] ?? 0) + 1) > closeness(b.bond[id] ?? 0), dust: g.dust ?? 0 }); });
    }
  }, [act, set]);
  useEffect(() => { if (!close) return; const t = setTimeout(() => setClose(null), 5200); return () => clearTimeout(t); }, [close]);
  const listen = () => {
    const said = text.trim();
    if (!said) return;
    const names = [...herd.map((id) => ({ id, kind: "meet" as const, name: tr(critter(id)?.name ?? "") })), ...[...new Set(look.things.map((t) => t.k))].map((id) => ({ id, kind: "use" as const, name: tr(nameOf(id)) }))];
    const r = understand(said, names);
    ask((w) => { if (r.do === "tell") w.tell(r.id); else w[r.do](r.id); });
    setText("");
  };
  const snap = async () => { await world?.pose(); const b = await world?.shot(); if (b) { sound("pop"); setPhoto(b); } };

  // ---- building ----
  const start = (on: boolean) => { setBuild(on); setWant(""); setPicked({ i: -1, k: "" }); ask((w) => w.edit(on)); if (!on) { void flush(); say(pick("saved", MOON.saved)); } };
  const add = (k: string) => { if (look.things.filter((t) => t.k !== "board").length >= MAX_THINGS) return say("That's a full yard, partner. Take something away first."); setWant(""); world?.add(k); };
  const wear = (slot: PorchSlot, k: string) => { const id = `${slot}:${k}`; if (owns(id, stats)) { setWant(""); set({ porch: { ...look.porch, [slot]: k } }); } else setWant(id); };
  const pay = async (id: string) => {
    setBuying(true);
    const ok = await buy(id);
    setBuying(false);
    if (!ok) return;
    setWant("");
    const [slot, k] = id.split(":");
    if (slot === "prop") add(k); else set({ porch: { ...look.porch, [slot]: k } });
  };
  const rack = (slot: PorchSlot, art: (k: string) => string) => (
    <div className="racks spots">{inSlot(slot).map((g) => { const k = g.id.split(":")[1]; const got = owns(g.id, stats); return (
      <button key={k} className={got ? undefined : "locked"} aria-pressed={shown.porch[slot] === k} onClick={() => wear(slot, k)}><span className={`spot${slot === "air" ? " skyish" : ""}`} data-sky={look.sky}>{slot === "air" ? <i className={`w-${k}`} /> : <img src={art(k)} alt="" loading="lazy" />}</span><b>{g.name}</b>{!got && <small>{g.need.dust !== undefined ? `${g.need.dust} dust` : toGet(g, stats).how}</small>}</button>
    ); })}</div>
  );
  const shop = inSlot("prop").filter((g) => !owns(g.id, stats));
  const out = (id: string) => {
    const now = look.herd[0] === "none" ? [] : herd;
    if (now.includes(id)) { const left = now.filter((k) => k !== id); return set({ herd: left.length ? left : ["none"], pet: look.pet === id ? "" : look.pet }); }
    if (now.length >= MAX_HERD) return say("Six at a time, partner. Send somebody in first.");
    set({ herd: [...now, id] });
  };
  const c = close && critter(close.id);
  return (
    <div className={`play${build ? " building" : ""}`}>
      <Ground who="" look={shown} herd={herd} kin={kin} pals={pals} away={Boolean(trip)} still={still} onWorld={ready} onTold={told} onSpoken={setSpoken}>
        <div className="pkeys">
          {!build && <button aria-label="Decorate" onClick={() => start(true)}><Icon d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3" /></button>}
          {!build && <button aria-label="Bulletin board" onClick={() => setWall(true)}><Icon d="M4 5h16v12H4zM8 17l-1.500 4M16 17l1.500 4M8 9h4v4H8zM15 9h1.500M15 12h1.500" /></button>}
          {!build && <button aria-label="Take a photo" onClick={() => void snap()}><Icon d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.2a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" /></button>}
          <button aria-label={quiet ? "Turn his voice on" : "Turn his voice off"} aria-pressed={quiet} onClick={() => { wake(); hush(!quiet); setQuiet(!quiet); }}><Icon d={quiet ? "M4 10v4h3.5L12 18V6L7.500 10zM16 9.500l5 5M21 9.500l-5 5" : "M4 10v4h3.5L12 18V6L7.500 10zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"} /></button>
        </div>
        {c && close && <div className="closer" role="status"><PetPic id={close.id} level={kin[close.id] ?? 1} px={128} /><div><b>{close.up ? CLOSE[closeness(close.days)] : c.name}</b><span>{close.up && closeness(close.days) > 1 ? `Georgie and the ${tr(c.name)}` : close.days === 1 ? "First day together" : `${close.days} days together`}</span></div>{close.dust > 0 && <em>{`+${close.dust} dust`}</em>}</div>}
        {build && (picked.i >= 0 ? (
          <div className="tools" role="group" aria-label={nameOf(picked.k)}>
            <button aria-label="Turn left" onClick={() => world?.tweak({ turn: 30 })}><Icon d="M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12H9" /></button>
            <button aria-label="Turn right" onClick={() => world?.tweak({ turn: -30 })}><Icon d="M16 5l4 4-4 4M20 9h-9a6 6 0 0 0 0 12h4" /></button>
            <button aria-label="Smaller" onClick={() => world?.tweak({ size: -0.12 })}><Icon d="M5 12h14" /></button>
            <button aria-label="Bigger" onClick={() => world?.tweak({ size: 0.12 })}><Icon d="M12 5v14M5 12h14" /></button>
            {picked.k !== "board" && <button className="bad" aria-label="Take it away" onClick={() => world?.tweak({ gone: true })}><Icon d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13" /></button>}
          </div>
        ) : <p className="hint" role="status">{{ "": "Tap a thing to pick it, then drag it.", saving: "Saving.", saved: "Saved.", stuck: "That didn't save. Change anything to try again." }[state]}</p>)}
      </Ground>

      {build ? (
        <div className="crate">
          <div className="cratebar"><div className="pick" role="group" aria-label="What to change">{TOOLS.map(([t, n]) => <button key={t} aria-pressed={t === tool} onClick={() => { setTool(t); setWant(""); }}>{n}</button>)}</div><button className="b pri" onClick={() => start(false)}>Done</button></div>
          <div className="cratein" key={tool}>
            {tool === "things" && <>
              <div className="racks spots">{[...SHOP_PROPS.filter((k) => owns(`prop:${k}`, stats)), ...FREE_THINGS].map((k) => <button key={k} onClick={() => add(k)}><img src={`/things/${k}.webp`} alt="" loading="lazy" /><b>{nameOf(k)}</b></button>)}</div>
              {shop.length > 0 && <><h3>In the shop</h3><p className="fine">You have <b translate="no">{num(dust)}</b> Moon Dust. Buy it once, put up as many as you like.</p><div className="racks spots">{shop.map((g) => <button key={g.id} className="locked" aria-pressed={want === g.id} onClick={() => setWant(g.id)}><img src={`/things/${g.id.split(":")[1]}.webp`} alt="" loading="lazy" /><b>{g.name}</b><small>{g.need.dust !== undefined ? `${g.need.dust} dust` : toGet(g, stats).how}</small></button>)}</div></>}
            </>}
            {tool === "critters" && (found.length ? <>
              <p className="fine">Up to six out at a time. The one with the heart is Georgie's best friend and stays close.</p>
              <div className="racks spots herd">{found.map((k) => { const n = bag.bond[k.id] ?? 0; return <div key={k.id}><button aria-pressed={herd.includes(k.id)} onClick={() => out(k.id)}><PetPic id={k.id} level={kinOf(bag.kin[k.id] ?? 0).level} /><b>{k.name}</b><small>{CLOSE[closeness(n)]}</small></button><button className="heart" aria-label={`Best friend: ${tr(k.name)}`} aria-pressed={look.pet === k.id} onClick={() => set(look.pet === k.id ? { pet: "" } : { pet: k.id, herd: herd.includes(k.id) ? herd : [...herd.slice(0, MAX_HERD - 1), k.id] })}><Icon d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z" /></button></div>; })}</div>
            </> : <div className="none"><img src="/critters/face/alley-fox.webp" alt="" /><p>Nobody's moved in yet. Hatch an egg or follow the tracks in Moon Club, and whoever you find can live here.</p><button className="b sec" onClick={() => go("club")}>Open Moon Club</button></div>)}
            {tool === "place" && rack("place", (k) => `/far/s/${k}.webp`)}
            {tool === "border" && rack("border", (k) => `/things/b-${k}.webp`)}
            {tool === "sky" && <><Hours clock={look.clock} world={world} set={(clock) => set({ clock })} /><h3>Night sky</h3><div className="swatches">{SKIES.map((k) => <button key={k} data-sky={k} aria-pressed={look.sky === k} onClick={() => set({ sky: k })}><i /><span>{SKY_NAME[k]}</span></button>)}</div><h3>Weather</h3>{rack("air", () => "")}</>}
          </div>
          {want && <div className="wanted">{slotOf === "prop" && <img src={`/things/${wanted}.webp`} alt="" />}<Price g={item(want)!} stats={stats} dust={dust} busy={buying} buy={(id) => void pay(id)} /><button className="link" onClick={() => setWant("")}>{slotOf === "prop" ? "Never mind" : "Put it back how it was"}</button></div>}
        </div>
      ) : trip ? (
        <div className="pad gone"><p><b>{`Georgie's out: ${tr(placeName(trip.to))}`}</b><span>{until(trip.back - Date.now())}</span></p><button className="b sec" onClick={() => go("mini")}>See his trip</button><button className="b pri" onClick={async () => { if (await act({ do: "recall" })) say("He turned right around, partner. No hard feelings."); }}>Call him home</button></div>
      ) : (
        <div className="pad">
          <Meaning s={spoken} />
          {herd.length > 0 && <div className="visits" role="group" aria-label="Go and see">{herd.map((id) => <button key={id} aria-label={`Go and see: ${tr(critter(id)?.name ?? "")}`} aria-pressed={doing === id} onClick={() => ask((w) => w.meet(id))}><PetPic id={id} level={kin[id] ?? 1} px={128} />{closeness(bag.bond[id] ?? 0) > 1 && <i className={`h${closeness(bag.bond[id] ?? 0)}`}><Icon d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z" /></i>}</button>)}</div>}
          {typing ? (
            <form className="hey" onSubmit={(e) => { e.preventDefault(); listen(); }}><input autoFocus value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} maxLength={80} placeholder="Fetch, dance, go see the fox" aria-label="Say something to Georgie" enterKeyHint="send" autoComplete="off" /><button className="b pri" disabled={!text.trim()}>Say it</button><button type="button" className="x" aria-label="Close" onClick={() => setTyping(false)}><Icon d="M5 5l14 14M19 5L5 19" /></button></form>
          ) : (
            <div className="cmds" key={hiding ? "hiding" : "free"} role="group" aria-label="Tell Georgie">
              {hiding && <button className="hot" onClick={() => ask((w) => w.tell("come"))}><Icon d="M5 5l14 14M19 5L5 19" /><span>I give up</span></button>}
              <button onClick={() => { wake(); setTyping(true); }}><Icon d="M4 5h16v11H10l-4.500 4v-4H4z" /><span>Say something</span></button>
              {COMMANDS.map((x) => <button key={x.id} aria-pressed={doing === x.id || undefined} onClick={() => ask((w) => w.tell(doing === "follow" && x.id === "follow" ? "stay" : x.id))}><Icon d={x.d} /><span>{x.name}</span></button>)}
            </div>
          )}
        </div>
      )}
      {wall && <WallScreen mine={{ bag, stats, dust, act, buy }} say={say} go={go} close={() => setWall(false)} />}
      {photo && <Photo blob={photo} close={() => setPhoto(null)} />}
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
function Photo({ blob, close }: { blob: Blob; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState("");
  useEffect(() => { box.current?.showModal(); const u = URL.createObjectURL(blob); setSrc(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return <dialog ref={box} className="lore sheet photo2" aria-label="Your photo" onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>{src && <img src={src} alt="Georgie's playground" />}<div className="row2"><button className="b pri" onClick={() => void giveFile(blob, "georgie.jpg")}>Save or share</button><button className="b sec" onClick={() => box.current?.close()}>Done</button></div></dialog>;
}
