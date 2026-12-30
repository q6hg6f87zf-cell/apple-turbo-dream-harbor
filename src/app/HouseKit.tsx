import { useRef, useState, type CSSProperties } from "react";
import { critter, item, type HouseSlot, type Stats } from "../lib/home/goods";
import { flower } from "../lib/home/garden";
import { fitOf, FREE_PIECES, freeSpot, GROUPS, INDOORS, MOST_PIECES, onShow, PAINTS, takes, treasures, type House, type Paint, type Piece } from "../lib/home/house";
import { ROAD } from "../lib/home/journey";
import { letterFor } from "../lib/home/letters";
import { nameOf } from "../lib/home/play";
import type { Kit, Mini } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import { owns } from "../lib/home/goods";
import { Icon, PetPic, Pick, Sheet } from "./bits";
import { sound } from "./chirps";
import { Bloom } from "./Garden";
import { tr } from "./lang";
import { Ware } from "./Road";
import { mine as theirs, More } from "./till";

/** Doing up the house: every part of the outside, every part of the inside, the furniture, and what's out on show. */

type Set = (c: Partial<House>) => void;
const X = "M5 5l14 14M19 5L5 19";
/** Paint that looks good on a house, light to dark, with every colour of the rainbow somewhere in the middle. */
const SHADES = ["#fff8ec", "#f4e8d4", "#d9b382", "#c98a52", "#8a5a3a", "#4a2e20", "#f4c04a", "#e8843a", "#c8503a", "#a8322e", "#e0668a", "#b87ac8", "#6a4aa8", "#3a4a9a", "#4a8ac8", "#8ac4e0", "#3a8a8a", "#5aa87a", "#7a9a5a", "#2e5a3e", "#c8d0dc", "#7a8498", "#2a2e3a"];
/** A row of paint pots. The last one opens the phone's own colour picker, for anybody fussy. */
export function Shades({ label, value, pick, plain }: { label: string; value: string; pick(c: string): void; /** Puts it back how it came. */ plain?(): void }) {
  const late = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // A finger dragged round the phone's own colours says a new one every few milliseconds. It's painted when it settles.
  const settle = (c: string) => { clearTimeout(late.current); late.current = setTimeout(() => pick(c), 160); };
  const odd = Boolean(value) && !SHADES.includes(value);
  return <div className="shades" role="group" aria-label={label}><h4>{label}</h4><div>{SHADES.map((c) => <button key={c} aria-label={c} aria-pressed={c === value} style={{ "--c": c } as CSSProperties} onClick={() => pick(c)} />)}<label className={odd ? "hue4 on" : "hue4"} style={{ "--c": odd ? value : "#fff" } as CSSProperties}><input type="color" value={value || "#ffffff"} aria-label={`${tr(label)}: ${tr("any colour")}`} onChange={(e: { target: { value: string } }) => (plain ? settle : pick)(e.target.value)} /></label>{plain && <button className="asmade" aria-label="How it comes" aria-pressed={!value} onClick={plain}><Icon d="M4 9l4-4M4 9l4 4M4 9h9a6 6 0 0 1 0 12H9" /></button>}</div></div>;
}
const pieceName = (k: string) => (k.startsWith("@") ? nameOf(k.slice(1)) : item(`furn:${k}`)?.name ?? "");
const piecePic = (k: string) => (k.startsWith("@") ? `/things/${k.slice(1)}.webp` : `/house/furn-${k}.webp`);

/** Every kind of one part that they've got, as pictures. */
function Parts({ slot, house, set, stats }: { slot: HouseSlot; house: House; set: Set; stats: Stats }) {
  const put = (k: string) => { sound("pop"); set({ [slot]: k }); };
  return <div className="racks spots parts">{theirs(slot, stats).map((g) => { const k = g.id.slice(slot.length + 1); return <button key={k} aria-pressed={house[slot] === k} onClick={() => put(k)}><span className="spot shot4"><img src={`/house/${slot}-${k}.webp`} alt="" loading="lazy" /></span><b>{g.name}</b></button>; })}<More slot={slot} stats={stats} use={(id) => put(id.slice(slot.length + 1))} /></div>;
}
/** Which surfaces take paint. The rest come in their own colours. */
const PAINTED: Partial<Record<Paint, [HouseSlot, string[]]>> = { wallpaint: ["siding", ["logs", "planks", "clap", "shakes", "plaster", "panels"]], roofpaint: ["roof", ["shingle", "scale", "tin"]], paperpaint: ["wallpaper", ["board", "plain", "logs", "stripe", "tiles", "damask"]], floorpaint: ["floor", ["painted", "carpet"]] };
function Coat({ of, label, house, set }: { of: Paint; label?: string; house: House; set: Set }) {
  const [slot, ks] = PAINTED[of] ?? [];
  if (slot && !ks!.includes(house[slot])) return <p className="fine">{"This one comes in its own colours."}</p>;
  return <Shades label={label ?? PAINTS[of]} value={house[of]} pick={(c) => set({ [of]: c })} />;
}

const OUT = [["house", "House"], ["walls", "Walls"], ["roof", "Roof"], ["door", "Door"], ["windows", "Windows"], ["porch", "Porch"]] as const;
/** The outside of it. */
export function Outside({ house, set, stats }: { house: House; set: Set; stats: Stats }) {
  const [tab, setTab] = useState<(typeof OUT)[number][0]>("house");
  const p = { house, set, stats };
  if (!house.on) return <div className="none"><img src="/house/house-cabin.webp" alt="" /><p>There's no house up right now. Everything in it's packed away safe.</p><button className="b pri" onClick={() => set({ on: true })}>Put the house up</button></div>;
  return (
    <>
      <div className="chips" role="group" aria-label="Part of the house">{OUT.map(([t, n]) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{n}</button>)}</div>
      <div key={tab}>
        {tab === "house" && <><Parts slot="house" {...p} /><Coat of="trim" label="Trim" {...p} /><p className="fine"><button className="link" onClick={() => set({ on: false })}>Take the house down for now</button></p></>}
        {tab === "walls" && <><Coat of="wallpaint" label="Paint" {...p} /><Parts slot="siding" {...p} /></>}
        {tab === "roof" && <><Coat of="roofpaint" label="Paint" {...p} /><Parts slot="roof" {...p} /><h3>On the roof</h3><Parts slot="topper" {...p} /></>}
        {tab === "door" && <><Coat of="doorpaint" label="Paint" {...p} /><Parts slot="door" {...p} /></>}
        {tab === "windows" && <><div className="chips" role="group" aria-label="How many windows"><button aria-pressed={house.many === 2} onClick={() => set({ many: 2 })}>Plenty of windows</button><button aria-pressed={house.many === 1} onClick={() => set({ many: 1 })}>Just a few</button></div><Parts slot="window" {...p} /><h3>Under the windows</h3><Parts slot="sill" {...p} /></>}
        {tab === "porch" && <><Parts slot="stoop" {...p} /><h3>Lights outside</h3><Parts slot="glow" {...p} /></>}
      </div>
    </>
  );
}
const IN = [["furn", "Furniture"], ["walls", "Walls"], ["floor", "Floor"], ["light", "Light"], ["drape", "Curtains"]] as const;
/** The inside of it. While they're holding a piece, this is all about that piece. */
export function Inside({ house, set, stats, at, hold, mini, kit, say }: { house: House; set: Set; stats: Stats; /** Which piece they're holding, or -1. */ at: number; hold(i: number): void; mini: Mini; kit: Kit; say(line: string): void }) {
  const [tab, setTab] = useState<(typeof IN)[number][0]>("furn");
  const p = { house, set, stats };
  const add = (k: string) => {
    if (house.items.length >= MOST_PIECES) return say("That's a full house, partner. Put something away first.");
    sound("knock", 0.3);
    set({ items: [...house.items, freeSpot(house.items, k)] });
    setTimeout(() => hold(house.items.length), 160);
  };
  const held = house.items[at];
  if (held) return <Held key={`${at}${held.k}`} p={held} i={at} {...p} hold={hold} mini={mini} kit={kit} />;
  const yard = INDOORS.filter((k) => owns(`prop:${k}`, stats) || ["lantern", "barrel", "chair"].includes(k));
  return (
    <>
      <div className="chips" role="group" aria-label="Part of the room">{IN.map(([t, n]) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{n}</button>)}</div>
      <div key={tab}>
        {tab === "furn" && <>
          <p className="fine">{`${house.items.length} of ${MOST_PIECES} pieces in. Tap one to add it, or tap something in the room to move it.`}</p>
          {GROUPS.map((g) => { const ks = g.ks.filter((k) => FREE_PIECES.includes(k) || owns(`furn:${k}`, stats)); return ks.length > 0 && <section key={g.name}><h3>{g.name}</h3><div className="racks spots furn">{ks.map((k) => <button key={k} onClick={() => add(k)}><img src={piecePic(k)} alt="" loading="lazy" /><b>{pieceName(k)}</b></button>)}</div></section>; })}
          <div className="racks spots furn"><More slot="furn" stats={stats} use={(id) => add(id.slice(5))} /></div>
          {yard.length > 0 && <section><h3>In from the yard</h3><div className="racks spots furn">{yard.map((k) => <button key={k} onClick={() => add(`@${k}`)}><img src={`/things/${k}.webp`} alt="" loading="lazy" /><b>{nameOf(k)}</b></button>)}</div></section>}
        </>}
        {tab === "walls" && <><Coat of="paperpaint" label="Paint" {...p} /><Parts slot="wallpaper" {...p} /><h3>Panelling</h3><Parts slot="dado" {...p} /></>}
        {tab === "floor" && <><Coat of="floorpaint" label="Paint" {...p} /><Parts slot="floor" {...p} /></>}
        {tab === "light" && <Parts slot="ceiling" {...p} />}
        {tab === "drape" && <>{house.drape !== "none" && <Coat of="drapepaint" label="Cloth" {...p} />}<Parts slot="drape" {...p} /></>}
      </div>
    </>
  );
}
const swap = (items: Piece[], i: number, p: Piece) => items.map((q, k) => (k === i ? p : q));
/** Everything there is to say about one piece: its colour, its picture, what's on it, or away with it. */
function Held({ p, i, house, set, stats, hold, mini, kit }: { p: Piece; i: number; house: House; set: Set; stats: Stats; hold(i: number): void; mini: Mini; kit: Kit }) {
  const f = fitOf(p.k)!;
  const change = (c: Partial<Piece>) => set({ items: swap(house.items, i, { ...p, ...c }) });
  return (
    <div className="held">
      <div className="aisle"><img src={piecePic(p.k)} alt="" /><h3>{pieceName(p.k)}</h3><button className="b sec" onClick={() => hold(-1)}>Leave it there</button></div>
      <p className="fine">{f.wall ? "Drag it along the wall, or onto another one. The arrows take it to the next wall." : f.rug ? "Drag it where you like. The arrows turn it." : "Drag it where you like. Near a wall it backs up against it by itself."}</p>
      {f.spots && <Shelf p={p} i={i} house={house} set={set} stats={stats} mini={mini} kit={kit} />}
      {f.pic && <><h4>What's in it</h4><div className="racks spots parts">{ROAD.filter((k) => k === "peaks" || stats.owner || stats.patches?.includes(k)).map((k) => <button key={k} aria-pressed={p.pic === k} onClick={() => change({ pic: k })}><span className="spot shot4"><img src={`/far/s/${k}.webp`} alt="" loading="lazy" /></span><b>{placeName(k)}</b></button>)}</div><p className="fine">Everywhere Georgie's been goes in here.</p></>}
      {f.tint && <Shades label={f.tint} value={p.c ?? ""} pick={(c) => change({ c })} />}
    </div>
  );
}

/** What one of their own things looks like, small. */
export function Treasure({ id, mini, kit }: { id: string; mini: Mini; kit: Kit }) {
  const [kind, k] = id.split(":");
  if (kind === "keep") return <img src={`/keeps/${k}.webp`} alt="" loading="lazy" />;
  if (kind === "critter") return <PetPic id={k} level={6} />;
  if (kind === "flower") return <Bloom id={k} />;
  if (kind === "prop") return <img src={`/things/${k}.webp`} alt="" loading="lazy" />;
  return <Ware id={id} mini={mini} kit={kit} />;
}
export function treasureName(id: string) {
  const [kind, k] = id.split(":");
  return (kind === "keep" ? letterFor(k)?.keep.name : kind === "critter" ? critter(k)?.name : kind === "flower" ? flower(k)?.name : item(id)?.name) ?? "";
}
/** The places on one piece, and everything they could put there. Tap a place, then tap a thing. */
export function Shelf({ p, i, house, set, stats, mini, kit }: { p: Piece; i: number; house: House; set: Set; stats: Stats; mini: Mini; kit: Kit }) {
  const n = fitOf(p.k)!.spots!;
  const on = Array.from({ length: n }, (_, k) => p.on?.[k] ?? "");
  const [at, setAt] = useState(Math.max(0, on.indexOf("")));
  const out = onShow(house);
  const put = (id: string) => {
    sound(id ? "knock" : "rustle", 0.6);
    // If it's out somewhere else, it moves here.
    const items = house.items.map((q, k) => { const list = k === i ? on.map((x, j) => (j === at ? id : x === id ? "" : x)) : (q.on ?? []).map((x) => (id && x === id ? "" : x)); while (list.length && !list[list.length - 1]) list.pop(); const { on: _, ...rest } = q; return list.length ? { ...rest, on: list } : rest; });
    set({ items });
    if (id) { const next = on.findIndex((x, j) => j !== at && !x); if (next >= 0) setAt(next); }
  };
  const groups = treasures(stats).map((g) => ({ ...g, ids: g.ids.filter((id) => takes(p.k, id)) })).filter((g) => g.ids.length);
  return (
    <div className="shelfset">
      <h4>On show</h4>
      <div className="slots2" role="group" aria-label="Places on it">{on.map((id, k) => <div key={k}><button aria-pressed={k === at} aria-label={id ? treasureName(id) : `${tr("Empty place")} ${k + 1}`} onClick={() => setAt(k)}>{id ? <Treasure id={id} mini={mini} kit={kit} /> : <Icon d="M12 5v14M5 12h14" />}</button>{id && <button className="off" aria-label={`${tr("Put away")}: ${tr(treasureName(id))}`} onClick={() => { setAt(k); const items = house.items.map((q, j) => { if (j !== i) return q; const list = on.map((x, m) => (m === k ? "" : x)); while (list.length && !list[list.length - 1]) list.pop(); const { on: _, ...rest } = q; return list.length ? { ...rest, on: list } : rest; }); sound("rustle"); set({ items }); }}><Icon d={X} /></button>}</div>)}</div>
      {groups.length ? groups.map((g) => <section key={g.name}><h3>{g.name}</h3><div className="racks keeps4">{g.ids.map((id) => <button key={id} aria-pressed={on[at] === id} className={out.has(id) && !on.includes(id) ? "out4" : undefined} onClick={() => put(id)}><Treasure id={id} mini={mini} kit={kit} /><b>{treasureName(id)}</b>{out.has(id) && <small>Already out</small>}</button>)}</div></section>)
        : <p className="fine">Nothing to put here yet. Hats, packs, critters, flowers and what Georgie brings home from his trips can all go on show.</p>}
    </div>
  );
}
/** Tapping a shelf when they're just visiting their own house. */
export const ShelfSheet = ({ i, close, ...q }: { i: number; close(): void; house: House; set: Set; stats: Stats; mini: Mini; kit: Kit }) => { const p = q.house.items[i]; return p && fitOf(p.k)?.spots ? <Sheet title={tr(pieceName(p.k))} className="shelfsheet" close={close}><Shelf p={p} i={i} {...q} /></Sheet> : null; };
/** The chest. Everything he owns that isn't out, all in one place. One tap finds it a spot. */
export function Chest({ house, set, stats, mini, kit, close }: { house: House; set: Set; stats: Stats; mini: Mini; kit: Kit; close(): void }) {
  const [note, setNote] = useState("");
  const out = onShow(house);
  const all = treasures(stats).map((g) => ({ ...g, ids: g.ids.filter((id) => !out.has(id)) })).filter((g) => g.ids.length);
  const n = all.reduce((k, g) => k + g.ids.length, 0);
  const put = (id: string) => {
    for (let i = 0; i < house.items.length; i++) {
      const p = house.items[i];
      const spots = fitOf(p.k)?.spots ?? 0;
      if (!spots || !takes(p.k, id)) continue;
      const on = Array.from({ length: spots }, (_, k) => p.on?.[k] ?? "");
      const k = on.indexOf("");
      if (k < 0) continue;
      on[k] = id;
      while (on.length && !on[on.length - 1]) on.pop();
      sound("knock", 0.6);
      set({ items: swap(house.items, i, { ...p, on }) });
      return setNote(`${tr(treasureName(id))}: ${tr(pieceName(p.k))}`);
    }
    setNote("Every place that'd take it is full. Another shelf would fix that.");
  };
  return (
    <Sheet title="The chest" className="shelfsheet" close={close}>
      <p className="fine" role="status">{note || (n ? "Everything he's got that isn't out on show. Tap something and it goes on the first free shelf." : out.size ? "It's empty. Everything he owns is out on show." : "Nothing in it yet. It fills up by itself as he collects things.")}</p>
      {all.map((g) => <section key={g.name}><h3>{g.name}</h3><div className="racks keeps4">{g.ids.map((id) => <button key={id} onClick={() => put(id)}><Treasure id={id} mini={mini} kit={kit} /><b>{treasureName(id)}</b></button>)}</div></section>)}
    </Sheet>
  );
}
/** Yard, house or indoors. */
export const Where = ({ value, pick, house }: { value: "yard" | "out" | "in"; pick(v: "yard" | "out" | "in"): void; house: boolean }) => <Pick label="What to do up" value={value} options={house ? [["yard", "Yard"], ["out", "House"], ["in", "Inside"]] : [["yard", "Yard"], ["out", "House"]]} onPick={pick} />;
