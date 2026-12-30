import { useState, type ReactNode } from "react";
import type { Bag } from "../lib/home/bag";
import { item } from "../lib/home/goods";
import { FINDS, legDone, legOf, legPrize, LEGS, nextStop, openTo, ROAD, STORY, type Leg } from "../lib/home/journey";
import { letterFor } from "../lib/home/letters";
import type { Kit, Mini } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import { BLANK, Icon, MiniPic, useShot } from "./bits";
import { sound } from "./chirps";

export const LOCK = "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z";
export const TICK = "M5 12.500l4.500 4.500L19 7.500";
/** Three wax seals, one broken for each part of the story that's been told. */
export const Seals = ({ n }: { n: number }) => <span className="seals" role="img" aria-label={`Part ${Math.min(3, n)} of 3`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? "open" : undefined} />)}</span>;
/** Something from the shop, by itself, in his colours. */
export function Ware({ id, mini, kit }: { id: string; mini: Mini; kit: Kit }) {
  const { perch: _p, plate: _q, kit: _k, rider: _r, grown: _g, ...look } = mini;
  const [el, src] = useShot(`item${id}${JSON.stringify([look.paint, look.trim, look.metal, look.glow])}${kit.main}${kit.flap}`, (_, wanted) => import("../scene/shelf.js").then((m) => m.shootItem(id, look as Mini, { ...kit, lv: 1 }, 220, wanted)));
  return <img ref={el} className={`mini${src ? "" : " soon"}`} src={src || BLANK} alt="" draggable={false} />;
}
/** What a chapter gives, whether or not it's been won yet. */
export function Prize({ leg, mini, kit, won = false }: { leg: Leg; mini: Mini; kit: Kit; won?: boolean }) {
  const p = legPrize(leg.n);
  return (
    <div className={`legprize${won ? " gotit" : ""}`}>
      <Ware id={leg.prize} mini={mini} kit={kit} />
      <div><small>{won ? "Yours, for finishing it" : "For finishing the chapter"}</small><b>{item(leg.prize)!.name}</b>
        <p><span><img src="/icons/egg.webp" alt="" /><b translate="no">{p.eggs}</b></span><span><img src="/icons/dust.webp" alt="" /><b translate="no">{p.dust}</b></span><span><img src={`/finds/${leg.find}.webp`} alt="" /><b translate="no">{p.finds}</b></span></p>
      </div>
      {won && <Icon d={TICK} />}
    </div>
  );
}
/** Where the four stops sit, as parts of the map. The road runs through them, and off the edge to the next chapter. */
const AT = [[15, 34], [38, 70], [62, 34], [85, 70]] as const;
const WAY = ["M-4 60C2 34 8 32 15 34", "S28 70 38 70", "S52 34 62 34", "S76 70 85 70", "S99 46 104 40"];

/** His journey, a chapter at a time. Four stops to a chapter, and each one opens when the letter before it's been delivered. */
export function Road({ bag, all, to, mini, kit, pick, story }: { /** What's waiting at the place they've picked, shown under its own chapter. */ story?: ReactNode; bag: Bag; /** The boss, having a look round. */ all: boolean; to: string; mini: Mini; kit: Kit; pick(id: string): void }) {
  const [n, setN] = useState(legOf(to).n);
  const [told, setTold] = useState("");
  const { been } = bag;
  const leg = LEGS[n - 1];
  const next = nextStop(been);
  const got = leg.places.filter((p) => (been[p] ?? 0) >= STORY).length;
  const shut = !openTo(leg.places[0], been, all);
  const turn = (k: number) => { setN(k); setTold(""); sound("page"); };
  const tap = (id: string) => {
    if (openTo(id, been, all)) { setTold(""); return pick(id); }
    sound("thud");
    const before = ROAD[ROAD.indexOf(id) - 1];
    setTold(openTo(before, been, all) ? `Deliver ${letterFor(before)!.who}'s letter, and the road opens up to here.` : "That's further on. The letters go in order, so one stop at a time.");
  };
  return (
    <div className={`road${shut ? " shut" : ""}`} style={{ "--c": leg.tint } as Record<string, string>}>
      <div className="legs" role="group" aria-label="Chapters">
        {LEGS.map((l) => { const done = legDone(l, been); const open = openTo(l.places[0], been, all); return <button key={l.n} aria-pressed={l.n === n} aria-label={`Chapter ${l.n}`} className={done ? "done" : open ? "now" : "later"} style={{ "--c": l.tint } as Record<string, string>} onClick={() => turn(l.n)}>{done ? <Icon d={TICK} /> : open ? <b translate="no">{l.n}</b> : <Icon d={LOCK} />}</button>; })}
      </div>
      <div className="leghead" key={n}><small>{`Chapter ${n}`}</small><h3>{leg.name}</h3><p>{shut ? `It opens when chapter ${n - 1} is done.` : leg.why}</p></div>
      <div className="map">
        <img className="mapart" src={`/places/${leg.places[Math.min(3, got)]}.webp`} alt="" loading="lazy" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={WAY.join("")} className="way0" />{!shut && <path d={WAY.slice(0, got + 1).join("")} className="way1" />}</svg>
        {leg.places.map((id, i) => { const open = openTo(id, been, all); const done = (been[id] ?? 0) >= STORY; return (
          <button key={id} className={`stop ${done ? "done" : open ? "open" : "locked"}${id === next && open ? " next" : ""}`} aria-pressed={to === id} style={{ left: `${AT[i][0]}%`, top: `${AT[i][1]}%` }} onClick={() => tap(id)} aria-label={open ? placeName(id) : "Not yet"}>
            <span className="disc"><img src={`/places/${id}.webp`} alt="" loading="lazy" />{!open && <Icon d={LOCK} />}{done && <em><Icon d={TICK} /></em>}</span>
            {to === id && <MiniPic mini={mini} px={96} />}
            <b>{shut ? "???" : placeName(id)}</b>{open && !done && <Seals n={been[id] ?? 0} />}
          </button>
        ); })}
      </div>
      <p className="roadsay" role="status">{told || (shut ? "" : got === 4 ? leg.end : `${got} of 4 letters delivered. Lying about here: ${FINDS[leg.find].name}.`)}</p>
      {!shut && legOf(to).n === n && story}
      <Prize leg={leg} mini={mini} kit={kit} won={got === 4} />
    </div>
  );
}
