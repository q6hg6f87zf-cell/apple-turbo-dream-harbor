import { useEffect, useRef, useState, type ReactNode } from "react";
import { type Act, type Bag, type Gave } from "../lib/home/bag";
import { critter, type Stats } from "../lib/home/goods";
import { kinOf, spare } from "../lib/home/growth";
import { news } from "../lib/home/habits";
import type { Fit } from "../lib/home/outfits";
import type { Look, Mini } from "../lib/home/shape";
import { change } from "./api";
import { calledIn, MiniPic, PetPic } from "./bits";
import { sound, speak } from "./chirps";
import { DiaryCover } from "./Diary";
import type { Engine } from "./engine";
import { Growing } from "./Growing";
import { Journey, wasAll } from "./Journey";
import { Keepsakes, SHELF_NAME, ShelfPage, type Shelf } from "./Keeps";
import { keepLoad, packedFor, whoCame, type Load } from "./packing";
import { DustChip } from "./Roam";
import { Ware } from "./Road";
import { buzz } from "./sound";
import { useSpot } from "./spot";
import { Gone, Homecoming, Ready } from "./Trips";
import { Bar } from "./Win";
import { DressUp, type Bit } from "./Workshop";

/** His front page, the four doors off it, and the shelves in Keepsakes. */
export type Room = "front" | "dress" | "journey" | "grow" | "keep" | Shelf;
const isRoom = (v: unknown): v is Room => typeof v === "string" && (["front", "dress", "journey", "grow", "keep"].includes(v) || v in SHELF_NAME);
/** Which one they're in is kept in the browser's own history, so Back, and a swipe from the edge, do what they do everywhere else. */
type Spot = { deep?: number; him?: Room } | null;
const roomNow = (): Room => { const r = (history.state as Spot)?.him; return isRoom(r) ? r : "front"; };
const deepNow = () => Number((history.state as Spot)?.deep ?? 0);
const NAMES: Record<Exclude<Room, "front">, string> = { dress: "Dress up", journey: "Journey", grow: "Growing up", keep: "Keepsakes", ...SHELF_NAME };

type P = { bag: Bag; act(a: Act): Promise<Gave | null>; look: Look; stats: Stats; onSaved(): Promise<void>; say: Engine["say"]; still: boolean; /** Moon Dust on his antenna. */ pour(): void; /** His diary. */ diary(): void; penned: boolean; fits: Fit[]; home(): void; back?: () => void; help(): void };
/** Everything Georgie. He's the first thing you see, standing where he's headed or where he's got to, and the rest is one tap off that. */
export function Georgie({ bag, act: doIt, look, stats, onSaved, say, still, pour, diary, penned, fits, home, back, help }: P) {
  const [room, setRoom] = useState<Room>(roomNow);
  const [way, setWay] = useState<"" | "in" | "out">("");
  const [bit, setBit] = useState<Bit>("paint");
  const [all, setAll] = useState(() => stats.owner && wasAll());
  const [load, setLoad] = useState<Load>(() => packedFor(bag, stats, look.kit, stats.owner && wasAll()));
  const [fresh, setFresh] = useState("");
  const [got, setGot] = useState<Gave | null>(null);
  const { mini, kit } = look;
  const { trip } = bag;
  useSpot(room === "front" ? "mini.trips" : room === "dress" ? "mini.dress" : room === "journey" ? "mini.map" : room === "grow" ? "mini.skills" : "mini.cards");

  const deep = useRef(deepNow());
  useEffect(() => {
    const moved = () => { const d = deepNow(); setWay(d < deep.current ? "out" : "in"); deep.current = d; setRoom(roomNow()); };
    addEventListener("popstate", moved);
    return () => removeEventListener("popstate", moved);
  }, []);
  const enter = (r: Room) => { deep.current = deepNow() + 1; history.pushState({ deep: deep.current, him: r }, "", "#mini"); setWay("in"); setRoom(r); sound("page"); };
  const leave = () => history.back();
  /** Straight back to his front page, however far in they are. */
  const front = () => { if (deepNow() > 0) history.back(); else { history.replaceState({ deep: 0 }, "", "#mini"); setWay("out"); setRoom("front"); } };

  const pack = (l: Partial<Load>) => setLoad((was) => { const next = { ...was, ...l }; keepLoad(next, bag.trips); return next; });
  /** Whoever it is rides along next. If he's out, they're first in line for when he's home. */
  const bring = (pal: string) => {
    if (!bag.critters[pal]) return;
    pack({ pal });
    if (trip) { if (trip.pal !== pal) say(`He's out just now, partner. ${calledIn(pal, bag.named)} is first in line for the next one.`); return; }
    setFresh(pal);
    speak("happy");
    buzz([8, 30, 12]);
  };
  useEffect(() => { const p = whoCame(); if (p) bring(p); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The glow round whoever's just climbed on is for saying hello, so it doesn't stay.
  useEffect(() => { if (!fresh) return; const t = setTimeout(() => setFresh(""), 6000); return () => clearTimeout(t); }, [fresh]);

  const save = async (next: Look) => { const r = await change({ look: next }); if (r.ok) await onSaved(); else say("That didn't save. Try again in a moment, partner."); return r.ok; };
  const wear = (m: Mini) => save({ ...look, mini: m });
  const sew = (patch: string) => save({ ...look, kit: { ...kit, patch } });
  const keepFits = async (list: Fit[]) => { const r = await change({ settings: { fits: list } }); if (r.ok) await onSaved(); return r.ok; };
  // The pack he wears around the house looks as built up as it is, as soon as it is.
  const act = async (a: Act) => { const g = await doIt(a); if (g?.built === `pack:${kit.pack}` && kit.home) { await change({ look }); void onSaved(); } return g; };
  const welcome = (g: Gave) => {
    speak(g.chapter || g.part === 3 ? "love" : g.card || g.eggs ? "wow" : "happy");
    setTimeout(() => sound("bells"), 520);
    buzz(g.chapter ? [14, 40, 14, 40, 40] : [12, 40, 12]);
    setGot(g);
    // On to the next place if that one's done, back to the same one if it isn't. And if his pocket was empty, what he's just been given goes in it.
    setLoad((l) => { const next = { ...l, to: g.opened ?? g.to ?? l.to, ...(g.part === 3 && !l.charm && g.to && { charm: g.to }) }; keepLoad(next, bag.trips + 1); return next; });
  };

  const slide = way ? ` hq${way}` : "";
  if (room === "dress") return <div className={`hqroom${slide}`} key="dress"><DressUp {...{ look, stats, onSaved, say, still, fits, keepFits, leave, help }} first={bit} place={trip ? "" : load.to} /></div>;
  if (room !== "front") return (
    <Inside key={room} title={NAMES[room]} slide={slide} leave={leave} home={home} help={help}>
      {room === "journey" ? <Journey {...{ bag, mini, kit, all, setAll }} owner={stats.owner} to={trip ? trip.to : load.to} out={Boolean(trip)} choose={(to) => { pack({ to }); front(); }} />
        : room === "grow" ? <Growing {...{ bag, mini, act, still }} take={(pal) => { bring(pal); front(); }} />
        : room === "keep" ? <Keepsakes {...{ bag, mini, kit, penned, diary }} open={enter} />
        : <ShelfPage at={room} {...{ bag, mini, kit, act, sew }} out={Boolean(trip)} front={() => history.go(-2)} />}
    </Inside>
  );
  const points = spare(bag.xp, bag.skills);
  // Whichever of his critters has come the furthest is the face of growing up.
  const eldest = Object.keys(bag.critters).map((id) => ({ id, kin: bag.kin[id] ?? 0, level: kinOf(bag.kin[id] ?? 0).level })).sort((a, b) => b.kin - a.kin)[0];
  const doors: [Room, string, ReactNode, string][] = [
    ["dress", "Dress up", mini.hat === "none" ? <MiniPic mini={mini} px={160} /> : <Ware id={`hat:${mini.hat}`} mini={mini} kit={kit} />, ""],
    ["journey", "Journey", <img key="j" className="hqmap" src={`/places/${trip ? trip.to : load.to}.webp`} alt="" />, ""],
    ["grow", "Growing up", eldest ? <PetPic key="g" id={eldest.id} level={eldest.level} /> : <MiniPic key="g" mini={{ ...mini, eyes: "happy" }} px={160} />, news(bag.habits) ? "He's got a new habit" : points ? `${points} to spend` : ""],
    ["keep", "Keepsakes", <DiaryCover key="k" mini={mini} />, penned ? "new" : ""],
  ];
  return (
    <div className={`hqroom hqfront${slide}`} key="front">
      <Bar app="mini" title="Georgie" quiet onHome={home} onBack={back} onHelp={help} extra={trip ? undefined : <DustChip fuel={bag.fuel} pour={pour} />} />
      <div className={`hqstage${trip ? " hqaway" : ""}`}>
        {trip ? <Gone key="gone" {...{ trip, bag, mini, kit, act, say, still }} map={() => enter("journey")} home={welcome} />
          : <Ready key="ready" {...{ bag, stats, mini, kit, act, say, still, load, fresh, wear }} set={pack} map={() => enter("journey")} paint={() => { setBit("back"); enter("dress"); }} dress={() => { setBit("hat"); enter("dress"); }} />}
      </div>
      <nav className="hqdoors" aria-label="Georgie">{doors.map(([r, name, pic, dot]) => <button key={r} onClick={() => { if (r === "dress") setBit("paint"); enter(r); }}><span>{pic}{dot && <i className="hqdot" role="img" aria-label={dot} />}</span>{name}</button>)}</nav>
      {got && <Homecoming got={got} bag={bag} mini={mini} kit={kit} close={() => setGot(null)} />}
    </div>
  );
}
/** A page off the front one. Its name's written large at the top, and moves up into the bar once you've scrolled past it. */
function Inside({ title, slide, leave, home, help, children }: { title: string; slide: string; leave(): void; home(): void; help(): void; children: ReactNode }) {
  const [past, setPast] = useState(false);
  return (
    <div className={`hqroom${slide}`}>
      <Bar app="mini" title={title} quiet={!past} up={leave} onHome={home} onHelp={help} />
      <div className="page-in georgie hqpage" onScroll={(e: { currentTarget: { scrollTop: number } }) => setPast(e.currentTarget.scrollTop > 40)}><div className="col"><p className="hqname" aria-hidden="true">{title}</p>{children}</div></div>
    </div>
  );
}
