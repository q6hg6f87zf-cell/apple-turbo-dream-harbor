import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { goesWith, partOf, stock, wayTo, type Door, type Part } from "../lib/home/aisles";
import { dayOf, type Bag } from "../lib/home/bag";
import { CARD_SLOTS, HOUSE_SLOTS, item, MINI_SLOTS, owns, PAGE_SLOTS, toGet, type Item, type Slot, type Stats } from "../lib/home/goods";
import { MOST_PIECES } from "../lib/home/house";
import { dressedIn, pickFor, priceOf, WORN } from "../lib/home/shop";
import { MAX_THINGS, type Look, type Mini } from "../lib/home/shape";
import type { Home } from "../lib/home/shape";
import type { Stage } from "../scene/mini.js";
import type { Tryout } from "../scene/tryout.js";
import { change } from "./api";
import { Backdrop } from "./Backdrop";
import { Face, Icon, num, Pick, plate } from "./bits";
import { SquadCard } from "./cards";
import { sound, speak } from "./chirps";
import type { App } from "./content";
import { Air } from "./Flair";
import { tr } from "./lang";
import { roughly } from "./rough";
import { useSpot } from "./spot";
import { Paint } from "./Wall";
import { FH, FW, paintWall } from "./wallpaint";
import { door as latch, poolOf, useArt, useWall } from "./walls";
import { Art, BoardBit, Closer, keyOf, type Who } from "./wares";
import { Bar } from "./Win";
import { MiniStage, Voice } from "./Workshop";

const rough = roughly("tryout");
type In = Extract<Home, { state: "in" }>;
export type Till = Who & { home: In; stats: Stats; bag: Bag; still: boolean; buy(id: string): Promise<boolean>; refresh(): Promise<void>; go(p: string): void; /** The ways there are to get dust. */ earn(): void; /** Something to save up for, or "" for nothing. */ save(id: string): void };
export const RIBBON = "M7 4h10v16l-5-4-5 4z";
const LOUPE = "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300L20 20M8 10.500h5M10.500 8v5";

/** Brent owns the lot, so left to itself this would never show him a price. It shows him what everybody else sees, and he can still put it all on. */
export const asSeen = (s: Stats): Stats => (s.owner ? { ...s, owner: false } : s);
/** Everything about what things cost them today. */
export function useTill({ stats, bag }: Pick<Till, "stats" | "bag">) {
  const day = dayOf(Date.now());
  return useMemo(() => {
    const seen = asSeen(stats);
    const pick = pickFor(day, seen, bag.picked);
    return { day, seen, pick, taken: bag.picked.day === day, yours: (id: string) => owns(id, seen), price: (g: Item) => priceOf(g, day, seen, bag.picked) };
  }, [day, stats, bag]);
}
export type Counter = ReturnType<typeof useTill>;

/** Their dust, and the way to more of it. */
export const DustPill = ({ bag, earn }: { bag: Bag; earn(): void }) => <button type="button" className="mkdust" onClick={earn} aria-label={`${tr("Moon Dust")}: ${num(bag.dust)}. ${tr("Get more")}`}><img src="/icons/dust.webp" alt="" /><b translate="no">{num(bag.dust)}</b></button>;

/** What it costs, or how far along they are. */
export function Cost({ g, t }: { g: Item; t: Counter }) {
  const [full, now] = [g.need.dust, t.price(g)];
  if (t.yours(g.id)) return <small className="mkmine">Yours</small>;
  if (now === undefined) { const w = toGet(g, t.seen); return w.done > 0 ? <i className="mkway"><u style={{ width: `${Math.max(6, w.done * 100)}%` }} /></i> : <small className="mkhow">To earn</small>; }
  return <small className="mkcost"><img src="/icons/dust.webp" alt="Moon Dust" /><span translate="no">{now}</span>{now !== full && <s translate="no">{full}</s>}</small>;
}
/** One thing on a shelf. */
export const Ware = ({ g, who, t, on, tap }: { g: Item; who: Who; t: Counter; on?: boolean; tap(): void }) => (
  <button type="button" className={`mkware s-${g.slot}`} aria-pressed={on} onClick={tap}>{g.id === t.pick.id && !t.taken && <em>Today's pick</em>}<span aria-hidden="true"><Art g={g} who={who} /></span><b>{g.name}</b><Cost g={g} t={t} /></button>
);

// ---- the stages: their own things, with the one they're thinking about in place ----
/** How much of the top of a stage has buttons over it. A plain variable comes back as the sum that was typed, so it's written as a padding, which comes back worked out. */
const above = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).scrollPaddingTop) || 0 : 0);
/** Which way he stands so what's behind him can be seen, and his face as well. */
const SIDEWAYS: Partial<Record<Slot, number>> = { back: -0.62, pack: -0.98, wheel: -0.6 };
function OnHim({ look, id, still }: { look: Look; id: string; still: boolean }) {
  const stage = useRef<Stage | null>(null);
  const mini = useMemo(() => dressedIn(look.mini, look.kit, id), [look, id]);
  const slot = id.split(":")[0] as Slot;
  const pose = (s: Stage | null) => { stage.current = s; s?.stand(SIDEWAYS[slot] ?? -0.32); };
  const first = useRef(true);
  useEffect(() => { pose(stage.current); if (first.current) { first.current = false; return; } if (!id) return; if (slot === "back" || slot === "pack") stage.current?.round(); else stage.current?.act("hop"); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="booth mkfill"><MiniStage mini={mini} still={still} onStage={pose} /><Voice /></div>;
}
/** Their own yard, house and room, in 3D. One of these stays up the whole time they're on the page. */
function AtHome({ look, id, still, price, hidden, hold }: { look: Look; id: string; still: boolean; price?: number; hidden: boolean; hold(t: Tryout | null): void }) {
  const box = useRef<HTMLDivElement>(null);
  const c = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLSpanElement>(null);
  const world = useRef<Tryout | null>(null);
  const [state, setState] = useState<"" | "on" | "flat">("");
  const now = useRef({ look, id });
  now.current = { look, id };
  useEffect(() => {
    let dead = false;
    rough.start();
    void import("../scene/tryout.js").then((m) => (dead || !c.current ? null : m.makeTryout(c.current, { tag: tag.current, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, easy: rough.is(), broke: () => rough.on(), pad: () => above(box.current) }))).then(async (w) => {
      if (!w) return;
      if (dead) return w.dispose();
      world.current = w;
      hold(w);
      // Whatever they've tapped while it was getting ready is what it opens on.
      for (let was = ""; !dead && was !== JSON.stringify(now.current);) { was = JSON.stringify(now.current); await w.show(now.current.look, now.current.id); }
      rough.done();
      if (!dead) setState("on");
    }).catch((e: unknown) => { console.error("[tryout]", e); if (!dead) setState("flat"); });
    return () => { dead = true; rough.done(); world.current?.dispose(); world.current = null; hold(null); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (state === "on") void world.current?.show(look, id); }, [look, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { world.current?.setStill(still); }, [still, state]);
  const g = item(id);
  return (
    <div ref={box} className={`mkfill mkworld${state === "on" ? " mkup" : ""}`} hidden={hidden}>
      {state !== "flat" && <canvas ref={c} role="img" aria-label="Your own place. Drag to look round it, pinch to come closer." />}
      {state !== "on" && <div className="mkwait"><img src={`/far/s/${look.porch.place}.webp`} alt="" /><span>{g ? <img src={g.slot === "place" ? `/far/s/${keyOf(g)}.webp` : g.slot === "border" ? `/things/b-${keyOf(g)}.webp` : g.slot === "prop" ? `/things/${keyOf(g)}.webp` : g.slot === "line" ? `/things/l-${keyOf(g)}.webp` : g.slot === "air" ? "/icons/play.webp" : `/house/${g.slot}-${keyOf(g)}.webp`} alt="" /> : <img src={["house", "furn"].includes(id.split(":")[0]) ? "/house/icon.webp" : "/icons/play.webp"} alt="" />}</span>{state === "" && <p role="status">Nearly there</p>}</div>}
      <span ref={tag} className="mktag" hidden={price === undefined} aria-hidden="true"><img src="/icons/dust.webp" alt="" /><b translate="no">{price}</b></span>
    </div>
  );
}
/** Their own bulletin board, with a new frame round it, say. Paper and pens go on it, so those are shown up close. */
function OnBoard({ look, g }: { look: Look; g: Item | null }) {
  const wall = useWall("");
  const real = wall && wall !== "stuck" ? wall : null;
  const n = useArt(real, real?.board ?? null);
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => { const el = box.current!; const fit = () => setW(Math.floor(Math.min(el.clientWidth - 40, (el.clientHeight - above(el) - 24) * (FW / FH)))); fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect(); }, []);
  const small = g?.slot === "paper" || g?.slot === "ink";
  const h = Math.round((w * FH) / FW);
  return (
    <div ref={box} className="mkfill mkboard">
      {small ? <div className="mkslip"><BoardBit g={g!} look={look} big /></div> : real && w > 40 && n > 0 ? <div className="mkhung" style={{ width: w, height: h }}><Paint w={w} h={h} on={`${g?.id}${n}${w}${real.rev}`} label="Your bulletin board" draw={(x) => { const s = document.createElement("canvas"); s.width = w * 2; s.height = h * 2; paintWall(s.getContext("2d")!, { wall: real, board: g ? { ...real.board, [g.slot]: keyOf(g) } : real.board, pics: poolOf(real), say: tr }); x.drawImage(s, 0, 0, w, h); }} /></div>
        : g ? <div className="mkslip"><BoardBit g={g} look={look} big /></div> : <img src="/things/board.webp" alt="" />}
    </div>
  );
}
/** Their squad card, their page, or their own screen, with it on. */
function OnYou({ t, g, part }: { t: Till; g: Item | null; part: Part }) {
  const { look, home, name, username, face } = t;
  const slot = (g?.slot ?? part.slots[0]) as Slot;
  const k = g ? keyOf(g) : "";
  if ((CARD_SLOTS as readonly string[]).includes(slot)) {
    const p = home.profile;
    return <div className="mkfill mkcard" key="card"><div><SquadCard spin name={name} look={{ ...look, card: { ...look.card, ...(g && { [slot]: k }) } }} standing={home.standing} seed={home.starKey ?? username} birthday={p.show.includes("birthday") && p.birth.month ? p.birth : null} stars={p.show.includes("stars") ? home.stars : null} /></div></div>;
  }
  if (slot === "backdrop") return <div className="mkfill mkscreen" key="screen"><div>{g ? <Backdrop b={{ k }} /> : <img src="/camp/looks.webp" alt="" />}{g && <span>{["live", "play", "club", "store", "mini", "stories", "arcade", "draws"].map((a) => <img key={a} src={a === "club" ? "/critters/face/alley-fox.webp" : `/icons/${a === "mini" ? "you" : a}.webp`} alt="" />)}</span>}</div></div>;
  const f = { ...look.flair, ...(g && { [slot]: k }) };
  const mini: Mini = { ...look.mini, perch: f.perch === "none" ? undefined : f.perch, plate: f.plate === "none" ? undefined : f.plate };
  return (
    <div className="mkfill mkpage" key="page"><div className={`tryon p-${f.panel}`} data-sky={look.sky}><Air fx={f.fx} few /><div className="slab"><Face u={username} face={face} mini={mini} /><div><b className={plate(look.ink, mini)} translate="no">{name}</b><span translate="no">@{username}</span>{look.motto && <p translate="no">{look.motto}</p>}</div></div><div className="slab"><p>{look.about ? <span translate="no">{look.about.slice(0, 110)}</span> : "Everything on your page sits on one of these."}</p></div></div></div>
  );
}

// ---- the page ----
type Sift = "now" | "earn" | "mine" | "all";
const SIFTS: [Sift, string][] = [["now", "Can get now"], ["earn", "Earn"], ["mine", "Mine"], ["all", "All"]];
const EMPTY: Record<Sift, string> = { now: "Nothing on this shelf for what you've got right now.", earn: "Nothing to earn here. All of it's for Moon Dust.", mine: "Nothing from this shelf is yours yet.", all: "" };
/** Where to go for the ones dust won't buy. */
const EARN = (g: Item): [App, string] => { const n = g.need; return n.run || n.hop || n.jars || n.trail || n.maps ? ["arcade", "Open Arcade"] : n.lives ? ["live", "Open Live"] : n.points ? ["board", "Open Standings"] : n.trips || n.chapter ? ["mini", "Open Georgie"] : n.streak ? ["club", "Open Moon Club"] : ["club", "Open Moon Club"]; };
const BOARDS: Slot[] = ["base", "edge", "lights", "hold", "paper", "ink"];
const ON: Partial<Record<Slot, string>> = { finish: "Paint him now", eyes: "Give him these", pack: "Pack it now", prop: "Put it there", line: "Go and draw it", furn: "Put it there", place: "Move there now", border: "Put it up", air: "Turn it on now", backdrop: "Put it on my home screen", panel: "Use it on my page", fx: "Use it on my page", plate: "Put my name on it", perch: "Put it on my picture", ...Object.fromEntries(CARD_SLOTS.map((s) => [s, "Put it on my card"])), ...Object.fromEntries(HOUSE_SLOTS.map((s) => [s, "Build it now"])), ...Object.fromEntries(BOARDS.map((s) => [s, "Go to my board"])) };
const DOING: Record<Door["id"], [string, string]> = { georgie: ["Trying it on", "Tap one and he'll try it on."], house: ["Trying it out", "Tap one to try it here."], yard: ["Trying it out", "Tap one to try it here."], you: ["Trying it on", "Tap one to see it on yours."] };

/** One round picture along the middle. It shows what they're trying if that's what it's for, and what they've got if it isn't. */
function PartPic({ p, t, g }: { p: Part; t: Till; g: Item | null }) {
  const { mini, porch, home, flair, card, kit } = t.look;
  const [slot] = p.slots;
  const mine = ({ ...mini, ...porch, ...home, ...flair, ...card } as unknown as Record<string, string>)[slot];
  const own = p.id === "back" && mini.back === "none" ? `pack:${kit.pack}` : mine && !p.ks && !["none", "clear", "moon", "night"].includes(mine) ? `${slot}:${mine}` : "";
  const show = (g && partOf(g).id === p.id ? g : null) ?? item(own) ?? stock(p)[slot === "prop" ? 7 : slot === "air" ? 2 : 0];
  return p.id === "finish" ? <i className="hqpaint" style={{ "--a": mini.paint, "--b": mini.trim, "--c": mini.metal } as Record<string, string>} /> : <Art g={show} who={t} />;
}

/** One door of the Store: their own things on top, and everything that could go with them underneath. */
export function TryOn({ t, at, up, onHome, onHelp, onSaving, moved, use, garden }: { t: Till; /** A thing, or a kind of thing. */ at: string; up(): void; onHome(): void; onHelp(): void; /** The ribbon. */ onSaving(id: string): void; /** What they're looking at now, so Back can come back to it. */ moved?(at: string): void; /** Hands what they picked back to the screen that sent them here. */ use?(id: string): void; garden?(): void }) {
  const from = useMemo(() => wayTo(at)!, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { door } = from;
  const [part, setPart] = useState(from.part);
  const [id, setId] = useState(from.id);
  const [asked, setAsked] = useState<Sift | "">("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [close, setClose] = useState(false);
  const world = useRef<Tryout | null>(null);
  const bits = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const till = useTill(t);
  const { stats, bag, look } = t;
  const g = id ? item(id)! : null;
  useSpot("store.try");

  const shelf = useMemo(() => {
    const rank = (x: Item) => (till.yours(x.id) ? 1e6 : x.need.dust ?? 1e4 - toGet(x, till.seen).done * 1e3);
    return stock(part).map((x, i) => ({ x, r: rank(x), i })).sort((a, b) => a.r - b.r || a.i - b.i).map((q) => q.x);
  }, [part, till]);
  const fits: Record<Sift, (x: Item) => boolean> = { now: (x) => !till.yours(x.id) && (till.price(x) ?? Infinity) <= bag.dust, earn: (x) => !till.yours(x.id) && x.need.dust === undefined, mine: (x) => till.yours(x.id), all: () => true };
  // Until they choose, it's whatever they could walk out with, or the whole shelf if that's nothing.
  const sift: Sift = asked || (shelf.some(fits.now) && (!g || fits.now(g) || note) ? "now" : "all");
  const list = shelf.filter((x) => fits[sift](x) || (x.id === id && sift === "now" && Boolean(note)));
  const inn = Boolean(part.inn);
  const parts = door.id === "house" ? door.parts.filter((p) => Boolean(p.inn) === inn) : door.parts;

  const turnTo = (p: Part) => { setPart(p); setId(""); setNote(""); sound("pop"); if (rail.current) rail.current.scrollTop = 0; moved?.(p.ks ? `furn:${p.ks[0]}` : p.slots[0]); };
  const tryIt = (x: Item) => { setId(x.id); setNote(""); sound("latch"); if (door.id === "georgie") speak("wow"); moved?.(x.id); };
  useEffect(() => { bits.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" }); }, [part]);
  // The price comes up from the bottom, and it mustn't cover the thing they've just tapped.
  useEffect(() => { if (id) rail.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }); }, [id]);

  const mineToWear = Boolean(g && owns(g.id, stats));
  const using = g && [look.mini, look.card, look.flair, look.porch, look.home].some((o) => (o as unknown as Record<string, unknown>)[g.slot] === keyOf(g)) || (g?.slot === "pack" && look.kit.pack === keyOf(g));
  const cost = g ? till.price(g) : undefined;
  const pay = async () => {
    if (!g) return;
    setBusy(true); setNote("");
    const ok = await t.buy(g.id);
    setBusy(false);
    if (!ok) return setNote("That didn't go through. No dust was taken. Try again in a moment.");
    sound("bought"); if (door.id === "georgie") speak("love");
    setNote("It's yours.");
    if (t.home.settings.goal === g.id) t.save("");
  };
  /** Puts it where it goes, the same place it's been standing while they looked. */
  const wear = async () => {
    if (!g) return;
    if (use) return use(g.id);
    const k = keyOf(g);
    const is = (all: readonly string[]) => all.includes(g.slot);
    if (BOARDS.includes(g.slot)) { latch.open = true; return t.go("play"); }
    if (g.slot === "line") { latch.land = k; return t.go("play"); }
    if (g.slot === "backdrop") { setBusy(true); const r = await change({ settings: { wallHome: { k } } }); if (r.ok) await t.refresh(); setBusy(false); return setNote(r.ok ? "Done. It's behind your home screen." : "That didn't save. Try again in a moment."); }
    let next: Look;
    if (g.slot === "prop") {
      const spot = world.current?.now === g.id ? world.current.spot() : null;
      if (!spot || look.things.filter((q) => q.k !== "board").length >= MAX_THINGS) return t.go("play");
      next = { ...look, things: [...look.things, { k, ...spot, r: 0, s: 1 }] };
    } else if (g.slot === "furn") {
      const piece = world.current?.now === g.id ? world.current.piece() : null;
      if (!piece || look.home.items.length >= MOST_PIECES) { latch.fit = k; return t.go("play"); }
      next = { ...look, home: { ...look.home, on: true, items: [...look.home.items, piece] } };
    } else next = is(MINI_SLOTS) ? { ...look, mini: { ...look.mini, [g.slot]: k } } : g.slot === "pack" ? { ...look, kit: { ...look.kit, pack: k } } : is(HOUSE_SLOTS) ? { ...look, home: { ...look.home, on: true, [g.slot]: k } } : is(CARD_SLOTS) ? { ...look, card: { ...look.card, [g.slot]: k } } : is(PAGE_SLOTS) ? { ...look, flair: { ...look.flair, [g.slot]: k } } : { ...look, porch: { ...look.porch, [g.slot]: k } };
    setBusy(true); setNote("");
    const r = await change({ look: next });
    setBusy(false);
    if (!r.ok) return setNote("That didn't save. Try again in a moment.");
    sound("knock", 0.4);
    await t.refresh();
    setNote(g.slot === "prop" || g.slot === "furn" ? "Done. It's right where you saw it." : "Done. It's on.");
    // It's in there for real now, so it stops being the one they're trying.
    if (g.slot === "prop" || g.slot === "furn") setId("");
  };
  const way = g ? toGet(g, till.seen) : null;
  const with4 = useMemo(() => (g?.slot === "furn" ? goesWith(g, till.yours) : []), [g, till]);
  const goal = t.home.settings.goal;
  const placed = part.slots[0] === "prop" || part.slots[0] === "furn";
  const barred = g && !use && !placed && using;

  let main: ReactNode = null;
  if (g && mineToWear) main = barred ? <p className="mkset" role="status"><b>{note || "That's the one you've got on now."}</b></p> : <button type="button" className="b pri" disabled={busy} onClick={() => void wear()}><span>{use ? "Use it" : ON[g.slot] ?? "Put it on him"}</span>{stats.owner && g.need.dust !== undefined ? <small>{`Yours already. It's ${cost} for everybody else.`}</small> : note === "It's yours." ? <small>It's yours.</small> : null}</button>;
  else if (g && cost !== undefined) main = bag.dust >= cost ? <button type="button" className="b pri" disabled={busy} onClick={() => void pay()}><span>{`Get it for ${cost}`}</span><small>{`Leaves you ${num(bag.dust - cost)}`}</small></button> : <button type="button" className="b sec" onClick={goal === g.id ? t.earn : () => onSaving(g.id)}><span>{goal === g.id ? "Ways to get dust" : "Save up for it"}</span><small>{`${num(cost - bag.dust)} more to go`}</small></button>;
  else if (g && way) main = <button type="button" className="b sec mkearn" onClick={() => t.go(EARN(g)[0])}><span>{way.how}</span>{way.done > 0 && <i><u style={{ width: `${Math.max(4, way.done * 100)}%` }} /></i>}<small>{EARN(g)[1]}</small></button>;
  const [doing, idle] = DOING[door.id];
  const board = BOARDS.includes(part.slots[0]);
  return (
    <div className="mktry">
      <Bar app="store" title={door.name} quiet up={up} onHome={onHome} onHelp={onHelp} extra={<DustPill bag={bag} earn={t.earn} />} />
      <div className={`mkstage mk-${door.id}`}>
        {door.id === "georgie" ? <OnHim look={look} id={id} still={t.still || close} /> : door.id === "you" ? <OnYou t={t} g={g} part={part} /> : <><AtHome look={look} id={board ? "" : id || `${part.slots[0]}:`} still={t.still || close} price={g && !till.yours(g.id) && !board ? cost : undefined} hidden={board} hold={(w) => { world.current = w; }} />{board && <OnBoard look={look} g={g} />}</>}
        <div className="mkname" key={id || part.id}><h3>{g ? g.name : part.name}</h3><p>{!g ? idle : g.id === till.pick.id && cost !== g.need.dust ? "Today's pick, a fifth off" : till.yours(g.id) ? "This one's yours" : doing}</p></div>
        {door.id === "house" && <Pick label="Which side of the door" value={inn ? "in" : "out"} options={[["out", "Outside"], ["in", "Inside"]]} onPick={(v) => turnTo(door.parts.find((p) => Boolean(p.inn) === (v === "in"))!)} />}
        {g && (WORN.includes(g.slot) || g.slot === "prop" || g.slot === "furn" || (door.id === "you" && g.slot !== "backdrop")) && <button type="button" className="mkloupe" aria-label="Look closer" onClick={() => setClose(true)}><Icon d={LOUPE} /></button>}
      </div>
      <div className="mkrack">
        <div className="hqbits mkbits" ref={bits} role="group" aria-label="What to look at">
          {parts.map((p) => <button key={p.id} type="button" aria-pressed={p.id === part.id} onClick={() => p.id !== part.id && turnTo(p)}><span aria-hidden="true"><PartPic p={p} t={t} g={g} /></span>{p.name}</button>)}
          {garden && door.id === "yard" && <button type="button" onClick={garden}><span><img className="warepic" src="/icons/garden.webp" alt="" /></span>Garden</button>}
        </div>
        <div className="chips mkchips" role="group" aria-label="Which ones">{SIFTS.map(([k, name]) => <button key={k} type="button" aria-pressed={k === sift} onClick={() => { setAsked(k); if (rail.current) rail.current.scrollTop = 0; }}>{name}</button>)}</div>
        <div className="rail mkrail" ref={rail} key={part.id}>
          {list.length ? <div className="mkwares">{list.map((x) => <Ware key={x.id} g={x} who={t} t={till} on={x.id === id} tap={() => tryIt(x)} />)}</div> : <div className="mknone"><p>{EMPTY[sift]}</p><button type="button" className="b sec" onClick={() => setAsked("all")}>Show me all of them</button></div>}
          {with4.length > 0 && <><h3 className="mkwith">Goes well with it</h3><div className="mkwares">{with4.map((x) => <Ware key={x.id} g={x} who={t} t={till} tap={() => { setPart(partOf(x)); tryIt(x); }} />)}</div></>}
        </div>
      </div>
      {(g || note) && <div className="mkbuy" key={g ? "g" : "n"}>
        {note && note !== "It's yours." && !(barred && mineToWear) && <p role="status">{note}</p>}
        {g ? <div>{!mineToWear && <button type="button" className="mkribbon" aria-pressed={goal === g.id} aria-label={goal === g.id ? "You're saving up for this" : "Save up for it"} onClick={() => onSaving(g.id)}><Icon d={RIBBON} /></button>}{main}</div> : placed && <div><button type="button" className="b sec" onClick={() => t.go("play")}><span>Go and see it</span></button></div>}
      </div>}
      {close && g && <Closer g={g} who={t} close={() => setClose(false)} />}
    </div>
  );
}
