import type { CSSProperties } from "react";
import type { Stats } from "../lib/home/goods";
import { item } from "../lib/home/goods";
import { long, LONGEST, MAX_LINES, NOTES, type Line } from "../lib/home/land";
import { nameOf } from "../lib/home/play";
import type { Look } from "../lib/home/shape";
import type { Playground as World } from "../scene/play.js";
import { Icon } from "./bits";
import { Shades } from "./HouseKit";
import { mine as theirs, More } from "./till";

export const BIN = "M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13";
const PLAY = "M8 5.500v13l10.500-6.500z";
const lineName = (k: string) => item(`line:${k}`)?.name ?? "";
/** Things that are whatever colour the ground is, or that come in one only. */
const PLAIN = ["hill"];
const HOW: Record<string, string> = {
  stones: "One every step, sat into the grass.",
  chime: "Every stone's a note. Roll over them and they play, and so can anybody who visits.",
  planks: "Take it over a creek and it builds you a bridge.",
  bed: "It leans out of his way when he goes past.",
  cobble: "Rattles his bolts, in a good way.",
  festoon: "Posts and bulbs. They come on when it gets dark.",
  glow: "Lights up under him after dark.",
  track: "Join the ends up and it times your laps.",
  creek: "Finish it near the fence and it runs right off the edge.",
};
/** Drawing on the ground: which path's in their hand, or the one they've picked up. */
export function Paths({ look, stats, pen, held, note, world, draw, brush }: { look: Look; stats: Stats; /** What a finger draws next. */ pen: string; /** The line they're holding, or -1. */ held: number; /** Which note a tap gives a stone. */ note: number; world: World | null; draw(k: string): void; brush(n: number): void }) {
  const line = held >= 0 ? look.lines[held] : undefined;
  if (line) return <OneLine l={line} i={held} note={note} world={world} brush={brush} />;
  const used = look.lines.reduce((n, l) => n + long(l.p), 0);
  const full = look.lines.length >= MAX_LINES || used > LONGEST - 1;
  return (
    <>
      <p className="fine">{full ? "That's as much as the ground will take. Tap a path to pick it up, and take one away first." : pen ? HOW[pen] : "Pick one, then draw it on the ground with your finger. Tap one that's there to change it."}</p>
      <div className="racks spots">{theirs("line", stats).map((g) => { const k = g.id.slice(5); return <button key={k} aria-pressed={pen === k} disabled={full} onClick={() => draw(pen === k ? "" : k)}><img src={`/things/l-${k}.webp`} alt="" loading="lazy" /><b>{g.name}</b></button>; })}<More slot="line" stats={stats} use={(id) => draw(id.slice(5))} /></div>
    </>
  );
}
function OneLine({ l, i, note, world, brush }: { l: Line; i: number; note: number; world: World | null; brush(n: number): void }) {
  return (
    <div className="held">
      <div className="aisle"><img src={`/things/l-${l.k}.webp`} alt="" /><h3>{lineName(l.k)}</h3><button className="b sec" onClick={() => world?.draw("")}>Leave it there</button></div>
      <p className="fine">{l.k === "chime" ? "Pick a note, then tap a stone to give it that one. Drag the whole path to move it." : "Drag it to move it."}</p>
      {l.k === "chime" ? <>
        <div className="notes8" role="group" aria-label="Which note">{NOTES.map((c, n) => <button key={c} aria-label={`Note ${n + 1}`} aria-pressed={note === n} style={{ "--c": c } as CSSProperties} onClick={() => brush(note === n ? -1 : n)}>{n + 1}</button>)}</div>
        <button className="b pri hearit" onClick={() => world?.ride(i)}><Icon d={PLAY} />Hear it</button>
      </> : <Shades label="Colour" value={l.c ?? ""} pick={(c) => world?.line({ paint: c })} plain={() => world?.line({ paint: "" })} />}
    </div>
  );
}
/** One of their things, picked up: any colour they like. */
export function OneThing({ k, c, world, leave }: { k: string; c: string; world: World | null; leave(): void }) {
  return (
    <div className="held">
      <div className="aisle"><img src={`/things/${k}.webp`} alt="" /><h3>{nameOf(k)}</h3><button className="b sec" onClick={leave}>Leave it there</button></div>
      {PLAIN.includes(k) ? <p className="fine">Drag it about and make it bigger or smaller. Two close together make a ridge, and things can stand on top.</p> : <Shades label="Colour" value={c} pick={(x) => world?.tweak({ paint: x })} plain={() => world?.tweak({ paint: "" })} />}
    </div>
  );
}
