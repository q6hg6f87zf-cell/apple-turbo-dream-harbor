import { useState, type ReactNode } from "react";
import { keepsOf, patchesOf, type Act, type Bag, type Gave } from "../lib/home/bag";
import { CHARMS, FIND_IDS, FINDS, gearLevel, legDone, LEGS, mayBuild, ROAD, STORY, TOP_GEAR } from "../lib/home/journey";
import { allDone, LAST, letterFor, LETTERS } from "../lib/home/letters";
import type { Kit, Mini } from "../lib/home/shape";
import { CARDS, charmLine, PLACES, placeName } from "../lib/home/trips";
import { Icon, num, Sheet } from "./bits";
import { sound, speak } from "./chirps";
import { DiaryCover } from "./Diary";
import { Bench, gearName, Notches } from "./Gear";
import { Seals, TICK } from "./Road";
import { buzz } from "./sound";
import { Front, Full, Keepsake, Letterpaper, Told } from "./Trips";

/** The things he's kept, each in a place of its own. */
export type Shelf = "letters" | "cards" | "gifts" | "finds" | "patches" | "tales";
export const SHELF_NAME: Record<Shelf, string> = { letters: "Letters", cards: "Postcards", gifts: "Gifts", finds: "What he's found", patches: "Patches", tales: "Stories from the road" };
type Do = (a: Act) => Promise<Gave | null>;

/** Two of the moon's letters, sealed. The top one's addressed to somebody, in the moon's own hand. */
const Post = () => (
  <svg className="hqpost" viewBox="0 0 190 132" aria-hidden="true">
    <defs>
      <linearGradient id="hqa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6df" /><stop offset="1" stopColor="#ead3a2" /></linearGradient>
      <linearGradient id="hqb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e9d4a8" /><stop offset="1" stopColor="#c7a56c" /></linearGradient>
      <radialGradient id="hqc" cx=".36" cy=".3" r=".8"><stop offset="0" stopColor="#ff8f8a" /><stop offset=".5" stopColor="#cb2a42" /><stop offset="1" stopColor="#76102c" /></radialGradient>
    </defs>
    <g transform="rotate(-10 95 66)"><rect x="22" y="18" width="138" height="88" rx="5" fill="url(#hqb)" /><path d="M22 23l69 47 69-47" fill="none" stroke="#a98549" strokeWidth="2" /></g>
    <g transform="rotate(5 95 66)">
      <rect x="28" y="26" width="138" height="88" rx="5" fill="url(#hqa)" /><path d="M29 113l53-43M165 113l-53-43" stroke="#d3b67c" strokeWidth="1.600" fill="none" />
      <path d="M28 30q69 52 138 0v-1a4 4 0 0 0-4-3H32a4 4 0 0 0-4 3z" fill="#fff9e8" /><path d="M28 30q69 52 138 0" fill="none" stroke="#c9a867" strokeWidth="1.800" />
      <path d="M97 45c8-2 14 1 17 7 3 7 0 13-4 17-5 4-13 6-20 2-7-3-10-10-8-16 2-6 8-9 15-10z" fill="url(#hqc)" /><path d="M103 51a9.500 9.500 0 1 0 1 13 7.500 7.500 0 0 1-1-13z" fill="#ffc9b8" opacity=".92" />
    </g>
  </svg>
);
const Tile = ({ name, side, go, className = "", dot = "", children }: { name: string; side: ReactNode; go(): void; className?: string; dot?: string; children: ReactNode }) => (
  <button className={`hqtile ${className}`} onClick={go}><span className="hqart" aria-hidden="true">{children}</span><b>{name}</b><small>{side}</small>{dot && <i className="hqdot" role="img" aria-label={dot} />}</button>
);

/** Everything he's brought home, on one page, each thing in its own spot. */
export function Keepsakes({ bag, mini, kit, penned, diary, open }: { bag: Bag; mini: Mini; kit: Kit; penned: boolean; diary(): void; open(s: Shelf): void }) {
  const told = LETTERS.filter((x) => (bag.been[x.place] ?? 0) >= STORY).length;
  const cards = CARDS.filter((c) => c.id in bag.cards);
  const keeps = keepsOf(bag);
  const sewn = patchesOf(bag);
  const found = FIND_IDS.filter((k) => bag.finds[k]);
  const show = <T,>(a: T[], n: number) => a.slice(-n);
  return (
    <div className="hqkeeps">
      <Tile className="hqdiary" name="Diary" side={penned ? "A new page" : "A page a night"} dot={penned ? "new" : ""} go={diary}><DiaryCover mini={mini} /></Tile>
      <Tile className="hqletters" name="Letters" side={`${told} of ${LETTERS.length} delivered`} go={() => open("letters")}><Post /></Tile>
      <Tile className="hqcards" name="Postcards" side={`${cards.length} of ${CARDS.length}`} go={() => open("cards")}>
        {cards.length ? show(cards, 2).map((c) => <Front key={c.id} card={c} mini={mini} kit={kit} pal={bag.cards[c.id]} />) : <><i className="hqblank" /><i className="hqblank" /></>}
      </Tile>
      <Tile className="hqgifts" name="Gifts" side={`${keeps.length} of ${ROAD.length}`} go={() => open("gifts")}>{show(keeps, 2).map((k) => <img key={k} src={`/keeps/${k}.webp`} alt="" />)}{keeps.length < 2 && Array.from({ length: 2 - keeps.length }, (_, i) => <i key={i} className="hqgap" />)}</Tile>
      <Tile className="hqfinds" name="Finds" side={found.length ? "To build with" : "Nothing yet"} go={() => open("finds")}>{(found.length ? show(found, 3) : FIND_IDS.slice(0, 3)).map((k) => <img key={k} className={bag.finds[k] ? undefined : "hqnone"} src={`/finds/${k}.webp`} alt="" />)}</Tile>
      <Tile className="hqpatches" name="Patches" side={`${sewn.length} of ${PLACES.length}`} go={() => open("patches")}>{show(sewn, 3).map((k) => <img key={k} src={`/far/s/${k}.webp`} alt="" />)}{!sewn.length && <><i className="hqgap" /><i className="hqgap" /></>}</Tile>
      <Tile className="hqtales" name="Stories" side="From the road" go={() => open("tales")}>{bag.tales.length ? show([...new Set(bag.tales.map((t) => t.to))], 2).map((k) => <img key={k} src={`/places/${k}.webp`} alt="" />) : <><i className="hqgap" /><i className="hqgap" /></>}</Tile>
    </div>
  );
}

const Tally = ({ line, n, of }: { line: string; n: number; of: number }) => <div className="tally"><h3>{line}</h3><i className="meter"><u style={{ width: `${Math.max(3, (n / of) * 100)}%` }} /></i></div>;

/** One shelf, opened up. */
export function ShelfPage({ at, bag, mini, kit, act, sew, out, front }: { at: Shelf; bag: Bag; mini: Mini; kit: Kit; act: Do; /** Puts a patch on his pack, there and then. */ sew(place: string): Promise<boolean>; out: boolean; front(): void }) {
  if (at === "letters") return <Letters bag={bag} />;
  if (at === "cards") return <Postcards {...{ bag, mini, kit, out, front }} />;
  if (at === "gifts") return <Gifts {...{ bag, kit, act }} />;
  if (at === "finds") return <Treasure bag={bag} />;
  if (at === "patches") return <Patches {...{ bag, kit, sew }} />;
  return <Tales bag={bag} />;
}

function Letters({ bag }: { bag: Bag }) {
  const [read, setRead] = useState("");
  const l = read === "last" ? null : letterFor(read);
  const told = LETTERS.filter((x) => (bag.been[x.place] ?? 0) >= STORY).length;
  return (
    <>
      <Tally line={told === LETTERS.length ? "Every letter's delivered" : `${told} of ${LETTERS.length} letters delivered`} n={told} of={LETTERS.length} />
      <p className="soft">People say things to the moon at night. It wrote back to twenty-four of them, and Georgie dropped the bag on his way down. Every trip, he's looking for whoever one belongs to.</p>
      {allDone(bag.been) && <button className="lastone" onClick={() => setRead("last")}><img src="/keeps/moon.webp" alt="" loading="lazy" /><span><b>{LAST.title}</b><small>It's got your name on it</small></span></button>}
      {LEGS.filter((g) => g.n === 1 || g.places.some((p) => bag.been[p]) || legDone(LEGS[g.n - 2], bag.been)).map((g) => { const all = legDone(g, bag.been); return <section key={g.n} className="albumleg" style={{ "--c": g.tint } as Record<string, string>}>
        <header><small>{`Chapter ${g.n}`}</small><h3>{g.name}</h3>{all && <Icon d={TICK} />}</header>
        <ul className="post">{g.places.map((p) => { const x = letterFor(p)!; const n = bag.been[p] ?? 0; return <li key={p}><button disabled={!n} onClick={() => setRead(p)}><img src={`/far/s/${p}.webp`} className={`patch${n ? "" : " unmet"}`} alt="" loading="lazy" /><b translate={n && p !== "moon" ? "no" : undefined}>{n ? x.who : "Somebody"}</b><small>{n ? placeName(p) : "Not found yet"}</small><Seals n={n} /></button></li>; })}</ul>
      </section>; })}
      {l && <Sheet title={placeName(l.place)} close={() => setRead("")}><div className="haul">{l.chapters.slice(0, Math.min(STORY, bag.been[l.place] ?? 0)).map((c) => <section key={c.title} className="chapter"><h3>{c.title}</h3><p>{c.why}</p><p>{c.end}</p></section>)}{(bag.been[l.place] ?? 0) >= STORY ? <><Letterpaper>{l.letter}</Letterpaper><Keepsake l={l} lv={gearLevel(bag.gear, `keep:${l.place}`)} /></> : <p className="soft">There's more to this one. Send him back to find out.</p>}</div></Sheet>}
      {read === "last" && <Sheet title={LAST.title} close={() => setRead("")}><div className="haul"><p>{LAST.why}</p><Letterpaper>{LAST.letter}</Letterpaper></div></Sheet>}
    </>
  );
}
function Postcards({ bag, mini, kit, out, front }: { bag: Bag; mini: Mini; kit: Kit; out: boolean; front(): void }) {
  const [open, setOpen] = useState("");
  const all = CARDS.filter((c) => c.id in bag.cards);
  const card = CARDS.find((c) => c.id === open);
  return (
    <>
      <Tally line={all.length === CARDS.length ? "Every postcard there is" : `${all.length} of ${CARDS.length} postcards`} n={all.length} of={CARDS.length} />
      {!all.length && <><p className="soft">He hasn't written yet. Mostly because he hasn't been anywhere.</p>{!out && <div className="stack"><button className="b pri" onClick={front}>Send him somewhere</button></div>}</>}
      <ul className="album">{all.map((c) => <li key={c.id}><button aria-label={`Read the postcard from ${placeName(c.place)}`} onClick={() => setOpen(c.id)}><Front card={c} mini={mini} kit={kit} pal={bag.cards[c.id]} /></button></li>)}</ul>
      {all.length > 0 && all.length < CARDS.length && <p className="fine">There are two from every place. Go back somewhere for the one you're missing.</p>}
      {card && <Sheet title={placeName(card.place)} close={() => setOpen("")}><Full card={card} mini={mini} kit={kit} pal={bag.cards[card.id]} /></Sheet>}
    </>
  );
}
/** What people gave him for bringing their letter. Each one's good for something, and can be built up. */
function Gifts({ bag, kit, act }: { bag: Bag; kit: Kit; act: Do }) {
  const [bench, setBench] = useState("");
  const keeps = keepsOf(bag);
  return (
    <>
      <Tally line={`${keeps.length} of ${ROAD.length} gifts`} n={keeps.length} of={ROAD.length} />
      <p className="soft">Everybody he brings a letter to gives him something. Each one helps in its own way, and one at a time can go along in his pocket.</p>
      <ul className="hqshelf">{ROAD.map((p) => { const id = `keep:${p}`; const has = keeps.includes(p); const lv = gearLevel(bag.gear, id); return (
        <li key={p}>{has ? <button onClick={() => { setBench(id); sound("pop"); }}><img src={`/keeps/${p}.webp`} alt="" loading="lazy" /><b>{gearName(id)}</b><small>{charmLine(p, lv)}</small><Notches n={lv} />{lv < TOP_GEAR && mayBuild(lv, bag.dust, bag.finds) && <i className="ready" role="img" aria-label="Ready to build up" />}</button>
          : <div><i className="hqgap" /><small>{bag.been[p] ? placeName(p) : "Not found yet"}</small></div>}</li>
      ); })}</ul>
      {bench && bench.slice(5) in CHARMS && <Bench id={bench} bag={bag} kit={kit} act={act} close={() => setBench("")} />}
    </>
  );
}
/** What he's picked up off the road, how much of it there is, and where the rest of it's lying about. */
function Treasure({ bag }: { bag: Bag }) {
  return (
    <>
      <p className="soft">He finds these on the road, one kind to a chapter. They build up his packs and his gifts, and critters like them too.</p>
      <ul className="hqfound">{FIND_IDS.map((k) => { const leg = LEGS.find((l) => l.find === k)!; return <li key={k} className={bag.finds[k] ? undefined : "hqnone"} style={{ "--c": FINDS[k].colour } as Record<string, string>}><img src={`/finds/${k}.webp`} alt="" loading="lazy" /><div><b>{FINDS[k].name}</b><small>{FINDS[k].about}</small><em>{leg.name}</em></div><strong translate="no">{num(bag.finds[k] ?? 0)}</strong></li>; })}</ul>
      <p className="fine">To use them, tap his pack or his pocket before a trip and press Build, or give a critter something shiny under Growing up.</p>
    </>
  );
}
/** Tap one and it's on his pack. */
function Patches({ bag, kit, sew }: { bag: Bag; kit: Kit; sew(place: string): Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const sewn = patchesOf(bag);
  const put = async (p: string) => { setBusy(true); if (await sew(kit.patch === p ? "" : p)) { sound("latch"); speak("proud"); buzz([8, 30, 12]); } setBusy(false); };
  return (
    <>
      <Tally line={`${sewn.length} of ${PLACES.length} patches`} n={sewn.length} of={PLACES.length} />
      <p className="soft">{sewn.length ? "Two parts of a place's story earn its patch. Tap one to sew it on his pack." : "Two parts of a place's story earn its patch, and then it can go on his pack."}</p>
      <ul className="patches hqsew">{PLACES.map((p) => sewn.includes(p.id) ? <li key={p.id}><button disabled={busy} aria-pressed={kit.patch === p.id} onClick={() => void put(p.id)}><img src={`/far/s/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b></button></li> : <li key={p.id} className="notyet"><img src={`/far/s/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b></li>)}</ul>
    </>
  );
}
function Tales({ bag }: { bag: Bag }) {
  if (!bag.tales.length) return <p className="soft">Nothing to tell yet. Send him somewhere and he'll come back with one.</p>;
  return (
    <>
      <p className="soft">His last twelve trips, what he ran into, and how it went.</p>
      {[...bag.tales].reverse().map((t, i) => <details key={t.at} className="quiet trek" open={i === 0}><summary><img src={`/places/${t.to}.webp`} alt="" loading="lazy" /><span><b>{placeName(t.to)}</b><small translate="no">{new Date(t.at).toLocaleDateString(document.documentElement.lang || "en", { month: "short", day: "numeric" })}</small></span></summary><ul className="told">{t.stops.map((s) => <Told key={s.m} s={s} />)}</ul></details>)}
    </>
  );
}
