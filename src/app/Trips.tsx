import { useEffect, useMemo, useRef, useState } from "react";
import { crewOf, patchesOf, type Act, type Bag, type Gave } from "../lib/home/bag";
import { critter, CRITTERS, inSlot, item, owns, type Stats } from "../lib/home/goods";
import { grown, kinOf, SKILL, type Skill } from "../lib/home/growth";
import { allDone, LAST, letterFor, LETTERS, nextPart, type Letter } from "../lib/home/letters";
import { momentOf } from "../lib/home/moments";
import type { Kit, Mini } from "../lib/home/shape";
import { perkLine, TALES } from "../lib/home/tales";
import { away, CARDS, chance, FIRST, LENGTHS, oddsOf, openTo, PACKS, PATCH_AFTER, PLACES, placeName, PRIZE, STOPS, stopAt, type Card, type Hours, type Stop, type Trip } from "../lib/home/trips";
import type { Move, Stage } from "../scene/mini.js";
import { isPractice } from "./api";
import { BagPic, Icon, MiniPic, num, PetPic, Sheet } from "./bits";
import { sound, speak, type Mood, type Noise } from "./chirps";
import type { Engine } from "./engine";
import { buzz } from "./sound";
import { MiniStage, Voice } from "./Workshop";

type Do = (a: Act) => Promise<Gave | null>;
/** What each place sounds like for a second, when he's standing in front of it. */
const AIR: Record<string, Noise> = { peaks: "wind", pines: "birds", lake: "splash", village: "bells", desert: "wind", city: "ding", station: "whoosh", falls: "splash", beach: "splash", farm: "birds", moon: "bells", harbour: "bells" };
const hearPlace = (id: string) => sound(AIR[id] ?? "wind");
/** Him, packed, with whoever's riding. */
export const packed = (mini: Mini, kit: Kit, pack: string, rider = "", grown = 1): Mini => ({ ...mini, kit: { ...kit, pack, home: true }, ...(rider && { rider, grown }) });

/** The front of a postcard: where he went, him, and who came along. */
export function Front({ card, mini, kit, pack, pal }: { card: { place: string }; mini: Mini; kit: Kit; pack?: string; pal: string }) {
  return <span className="front"><img src={`/places/${card.place}.webp`} alt="" loading="lazy" /><MiniPic mini={packed(mini, kit, pack ?? kit.pack, pal)} kind="full" px={320} /><b>{placeName(card.place)}</b></span>;
}
export const until = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m >= 60 ? `Home in ${Math.floor(m / 60)} h ${m % 60} min` : `Home in ${m} min`; };
const Way = ({ k }: { k: Skill }) => <em className="sk" style={{ color: SKILL[k].colour }}><Icon d={SKILL[k].icon} /><span>{SKILL[k].name}</span></em>;

/** Three wax seals, one broken for each part of the story that's been told. */
const Seals = ({ n }: { n: number }) => <span className="seals" role="img" aria-label={`Part ${Math.min(3, n)} of 3`}>{[0, 1, 2].map((i) => <i key={i} className={i < n ? "open" : undefined} />)}</span>;
/** Why he's going: the next part of the story there, or what he goes back for once it's told. */
function Why({ place, been }: { place: string; been: Record<string, number> }) {
  const l = letterFor(place)!;
  const part = nextPart(been, place);
  return <div className="why" key={place}><Seals n={been[place] ?? 0} /><h3>{part === null ? <span translate={l.place === "moon" ? undefined : "no"}>{l.who}</span> : l.chapters[part].title}</h3><p>{part === null ? l.after : l.chapters[part].why}</p></div>;
}
/** What the moon wrote. */
const Letterpaper = ({ children }: { children: string }) => <blockquote className="moonmail"><p>{children}</p><cite>The Moon</cite></blockquote>;
const Keepsake = ({ l }: { l: Letter }) => <p className="keepsake"><img src={`/keeps/${l.place}.webp`} alt="" loading="lazy" /><span><b>{l.keep.name}</b><small>{l.keep.about}</small></span></p>;

/** Him, live, standing in front of wherever he's off to. He turns to show off what he's carrying, and always comes back round to face you. */
function Scene({ place, look, again }: { place: string; look: Mini; /** Changes when there's something new to show off. */ again: string }) {
  const stage = useRef<Stage | null>(null);
  useEffect(() => { stage.current?.round(); }, [again]);
  return <div className="tripstage"><img src={`/places/${place}.webp`} alt="" /><MiniStage mini={look} onStage={(s) => { stage.current = s; }} /><Voice /></div>;
}
/** The same look for as long as nothing's changed, so a ticking clock never makes him get dressed again. */
const usePacked = (mini: Mini, kit: Kit, pack: string, pal: string, level: number) => { const key = JSON.stringify([mini, kit]); return useMemo(() => packed(mini, kit, pack, pal, level), [key, pack, pal, level]); };

type P = { bag: Bag; stats: Stats; mini: Mini; kit: Kit; act: Do; say: Engine["say"]; /** Straight to his pack in Dress up. */ paint(): void };
export function Trips({ bag, stats, mini, kit, act, say, paint }: P) {
  const [to, setTo] = useState(PLACES[0].id);
  const [pal, setPal] = useState("");
  const [pack, setPack] = useState(kit.pack);
  const [h, setH] = useState<Hours>(4);
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<Gave | null>(null);
  const [now, setNow] = useState(Date.now());
  const { trip } = bag;
  const owner = stats.owner;
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), isPractice() ? 1000 : 10_000); return () => clearInterval(t); }, []);
  // Sending him off swaps the whole page, so start it from the top.
  const out = Boolean(trip);
  useEffect(() => { document.querySelector(".georgie.page-in")?.scrollTo(0, 0); }, [out]);
  const crew = crewOf(bag, pal, pack);
  const look = usePacked(mini, kit, pack, pal, crew.kin);
  const run = async (a: Act) => { setBusy(true); const g = await act(a); setNow(Date.now()); setBusy(false); return g; };
  if (trip) return <Away {...{ trip, bag, mini, kit, now, busy }} run={run} home={(g) => { speak(g.part === 3 ? "love" : g.card || g.eggs ? "wow" : "happy"); setTimeout(() => sound("bells"), 520); buzz([12, 40, 12]); setGot(g); }} say={say} />;
  const mine = CRITTERS.filter((c) => bag.critters[c.id]).sort((a, b) => (bag.kin[b.id] ?? 0) - (bag.kin[a.id] ?? 0));
  const o = oddsOf(h, crew);
  const long = Math.round(away(h, crew) / 60_000);
  const next = PLACES.find((p) => !openTo(p.id, bag.trips, owner));
  const been = bag.been[to] ?? 0;
  return (
    <section className="outing">
      <Scene place={to} look={look} again={pack + pal} />
      <Why place={to} been={bag.been} />
      <h3>Where to?</h3>
      <div className="spots2">
        {PLACES.filter((p) => openTo(p.id, bag.trips, owner)).map((p) => (
          <button key={p.id} aria-pressed={to === p.id} onClick={() => { setTo(p.id); hearPlace(p.id); setTimeout(() => speak("look"), 260); }}><img src={`/places/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b><Seals n={bag.been[p.id] ?? 0} /></button>
        ))}
      </div>
      <p className="fine">{been < PATCH_AFTER && !owner ? (been ? "One more trip here and he earns its patch." : "Two trips here earn its patch for his pack.") : next ? `Every trip he comes back from opens another place. ${PLACES.length - FIRST - bag.trips} to go.` : "He's got this one's patch."}</p>
      <h3>Who's riding along?</h3>
      {mine.length ? (
        <div className="pals">
          <button aria-pressed={!pal} onClick={() => { setPal(""); speak("yes"); }}><MiniPic mini={mini} px={160} /><b>Just him</b></button>
          {mine.map((c) => <button key={c.id} aria-pressed={pal === c.id} onClick={() => { setPal(c.id); speak("happy"); }}><PetPic id={c.id} level={kinOf(bag.kin[c.id] ?? 0).level} /><i className="lvl" translate="no">{kinOf(bag.kin[c.id] ?? 0).level}</i><b>{c.name}</b></button>)}
        </div>
      ) : <p className="soft">Nobody yet. Hatch a critter in Moon Club and it can ride in his pack.</p>}
      {pal && <p className="helper"><b>{TALES[pal].job}.</b> <span>{perkLine(pal, grown(crew.kin))}</span></p>}
      <h3>Which pack?</h3>
      <div className="pals packs">{inSlot("pack").filter((g) => owns(g.id, stats)).map((g) => { const k = g.id.split(":")[1]; return <button key={k} aria-pressed={pack === k} onClick={() => { setPack(k); sound("thud"); setTimeout(() => speak("yes"), 180); }}><BagPic kit={{ ...kit, pack: k }} /><b>{g.name}</b></button>; })}</div>
      <p className="helper"><span>{PACKS[pack].about}.</span> <button className="link" onClick={paint}>Paint it, or get another</button></p>
      <h3>How long?</h3>
      <div className="chips">{LENGTHS.map((l) => <button key={l.h} aria-pressed={h === l.h} onClick={() => { setH(l.h); sound("pop"); }}>{l.name}</button>)}</div>
      <dl className="facts">
        <div><dt>Gone for</dt><dd>{long >= 60 ? `${Math.floor(long / 60)} h ${long % 60} min` : `${long} min`}</dd></div>
        <div><dt>Moon Dust</dt><dd>{o.dust}</dd></div>
        <div><dt>Chance of a postcard</dt><dd>{CARDS.some((c) => c.place === to && !(c.id in bag.cards)) ? `${Math.round(o.card * 100)}%` : "You have them all"}</dd></div>
        <div><dt>Chance of an egg</dt><dd>{Math.round(o.egg * 1000) / 10}%</dd></div>
      </dl>
      <p className="fine">{STOPS[h] === 1 ? "He'll run into something on the way. You can tell him what to do, or let him work it out." : `He'll run into ${STOPS[h]} things on the way. You can tell him what to do, or let him work it out.`}</p>
      <button className="b pri wide-b" disabled={busy} onClick={async () => { if (await run({ do: "trip", to, pal, h, pack })) { speak("proud"); setTimeout(() => sound("whoosh"), 480); say("Off he goes, partner. He packed a sandwich and he can't eat.", "wave"); } }}>Send him off</button>
      {got && <Back got={got} bag={bag} mini={mini} kit={kit} close={() => setGot(null)} />}
    </section>
  );
}
/** While he's gone: how far he's got, and whatever he's run into. */
function Away({ trip, bag, mini, kit, now, busy, run, home, say }: { trip: Trip; bag: Bag; mini: Mini; kit: Kit; now: number; busy: boolean; run: Do; home(g: Gave): void; say: Engine["say"] }) {
  const back = trip.back <= now;
  const far = Math.min(1, Math.max(0.02, (now - trip.at) / (trip.back - trip.at)));
  const crew = crewOf(bag, trip.pal, trip.pack);
  const look = usePacked(mini, kit, trip.pack, trip.pal, crew.kin);
  const wait = back ? -1 : trip.stops.findIndex((s, i) => s.pick === undefined && stopAt(trip, i) <= now);
  const m = wait >= 0 ? momentOf(trip.stops[wait].m) : null;
  const told = trip.stops.filter((s) => s.pick !== undefined);
  const next = trip.stops.findIndex((_, i) => stopAt(trip, i) > now);
  return (
    <section className="outing">
      <Scene place={trip.to} look={look} again={String(back)} />
      <h3>{back ? "Georgie's home" : `He's at: ${placeName(trip.to)}`}</h3>
      <div className="trail" role="img" aria-label={back ? "Georgie's home" : until(trip.back - now)}><u style={{ width: `${far * 100}%` }} />{trip.stops.map((s, i) => <i key={i} style={{ left: `${((i + 1) / (trip.stops.length + 1)) * 100}%` }} className={s.pick !== undefined ? (s.ok ? "ok" : "eh") : stopAt(trip, i) <= now && !back ? "ask" : undefined} />)}<b style={{ left: `${far * 100}%` }}><MiniPic mini={mini} px={96} /></b></div>
      {back ? <p>He's on the step with something behind his back.</p> : <p>{until(trip.back - now)}{isPractice() && <><br /><span>Practice trips only take a minute.</span></>}</p>}
      {!back && !m && <Why place={trip.to} been={bag.been} />}
      {m && (
        <div className="moment" key={m.id}>
          <p>{m.text}</p>
          {m.ways.map((w, i) => <button key={i} disabled={busy} onClick={async () => { const g = await run({ do: "way", i: wait, pick: i as 0 | 1 }); if (g?.stop) { speak(g.stop.ok ? "wow" : "oops"); buzz(g.stop.ok ? [10, 30, 10] : 14); } }}><b>{w.say}</b><span><Way k={w.skill} /><small>{PRIZE[w.skill]}</small></span><strong translate="no">{Math.round(chance(w.skill, crew) * 100)}%</strong></button>)}
          <p className="fine">No rush. If you don't answer, he'll use his own head.</p>
        </div>
      )}
      {told.length > 0 && <ul className="told">{told.map((s) => <Told key={s.m} s={s} />)}</ul>}
      {!back && !m && next >= 0 && <p className="fine">{`Something's coming up in about ${Math.max(1, Math.ceil((stopAt(trip, next) - now) / 60_000))} min.`}</p>}
      <div className="stack">
        {back ? <button className="b pri" disabled={busy} onClick={async () => { const g = await run({ do: "home" }); if (g) home(g); }}>Let him in</button>
          : <button className="b sec" disabled={busy} onClick={async () => { if (await run({ do: "recall" })) { speak("yes"); say("He turned right around, partner. No hard feelings.", "nod"); } }}>Call him home early</button>}
      </div>
      {!back && <p className="fine">Coming home early means he hasn't found anything yet. He doesn't mind.</p>}
    </section>
  );
}
/** How one of them went, in Tyrone's words. */
function Told({ s }: { s: Stop }) {
  const m = momentOf(s.m);
  if (!m || s.pick === undefined) return null;
  const w = m.ways[s.pick];
  return <li className={s.ok ? "ok" : "eh"}><small>{m.text}</small><b>{s.alone ? "He went with: " : null}<span>{w.say}</span></b><span>{s.ok ? w.good : m.miss}</span></li>;
}
function Back({ got, bag, mini, kit, close }: { got: Gave; bag: Bag; mini: Mini; kit: Kit; close(): void }) {
  const l = letterFor(got.to ?? "");
  const part = got.part ?? 0;
  const last = part === 3 && allDone(bag.been);
  const card = CARDS.find((c) => c.id === got.card);
  const pal = got.pal ? critter(got.pal) : null;
  return (
    <Sheet title="Georgie's home" close={close}>
      <div className="haul">
        {l && part > 0 && <section className="chapter"><Seals n={part} /><h3>{l.chapters[part - 1].title}</h3><p>{l.chapters[part - 1].end}</p>{part === 3 && <><Letterpaper>{l.letter}</Letterpaper><Keepsake l={l} /></>}</section>}
        {last && <section className="chapter"><h3>{LAST.title}</h3><p>{LAST.why}</p><Letterpaper>{LAST.letter}</Letterpaper></section>}
        {l && !part && <section className="chapter"><h3 translate={l.place === "moon" ? undefined : "no"}>{l.who}</h3><p>{l.after}</p></section>}
        {card ? <Full card={card} mini={mini} kit={kit} pal={got.pal ?? ""} /> : <><MiniPic mini={packed(mini, kit, kit.pack, got.pal)} kind="full" px={340} /><p>No postcard this time. He squeaked about it for a good while, so it must have been nice.</p></>}
        <ul className="gots">
          <li><img src="/icons/dust.webp" alt="" /><b translate="no">{num(got.dust ?? 0)}</b> <span>Moon Dust</span></li>
          {got.eggs && <li><img src="/icons/egg.webp" alt="" /><b>An egg</b> <span>He sat on it the whole way.</span></li>}
          {got.xp && <li><MiniPic mini={mini} px={96} /><b>{`${got.xp} learned`}</b> <span>Spend it under Skills.</span></li>}
          {pal && <li><img src={`/critters/face/${pal.id}.webp`} alt="" /><b>{got.grew ? `Level ${got.grew} now` : `${got.kin} closer to growing`}</b> <span>{pal.name}</span></li>}
          {got.patch && <li><img className="patch" src={`/far/s/${got.patch}.webp`} alt="" /><b>A patch for his pack</b> <span>{placeName(got.patch)}</span></li>}
          {got.opened && <li><img src={`/places/${got.opened}.webp`} alt="" /><b>{placeName(got.opened)}</b> <span>He can go there now.</span></li>}
        </ul>
        {got.stops && got.stops.length > 0 && <><h3>How it went</h3><ul className="told">{got.stops.map((s) => <Told key={s.m} s={s} />)}</ul></>}
      </div>
    </Sheet>
  );
}
const Full = ({ card, mini, kit, pal }: { card: Card; mini: Mini; kit: Kit; pal: string }) => <div className="postcard"><Front card={card} mini={mini} kit={kit} pal={pal} /><p>{card.text}</p><small>{pal ? <span>{`With the ${critter(pal)!.name}. `}</span> : null}<span>Translated from squeak by Tyrone</span></small></div>;

/** Everything he's brought home: postcards, patches and the stories. */
export function Album({ bag, mini, kit, toTrips }: { bag: Bag; mini: Mini; kit: Kit; toTrips(): void }) {
  const [open, setOpen] = useState("");
  const [read, setRead] = useState("");
  const l = read === "last" ? null : letterFor(read);
  const met = LETTERS.filter((x) => bag.been[x.place]);
  const told = LETTERS.filter((x) => (bag.been[x.place] ?? 0) >= 3).length;
  const n = Object.keys(bag.cards).length;
  const card = CARDS.find((c) => c.id === open);
  const sewn = patchesOf(bag);
  return (
    <section>
      <div className="tally"><h3>{told === LETTERS.length ? "Every letter's delivered" : `${told} of ${LETTERS.length} letters delivered`}</h3><i className="meter"><u style={{ width: `${Math.max(3, (told / LETTERS.length) * 100)}%` }} /></i></div>
      <p className="soft">People say things to the moon at night. It wrote back to twelve of them, and Georgie dropped the bag on his way down. Every trip, he's looking for whoever one belongs to.</p>
      {met.length > 0 && <ul className="post">
        {allDone(bag.been) && <li><button onClick={() => setRead("last")}><img src="/keeps/moon.webp" alt="" loading="lazy" /><b>{LAST.title}</b><small>It's got your name on it</small></button></li>}
        {met.map((x) => <li key={x.place}><button onClick={() => setRead(x.place)}><img src={(bag.been[x.place] ?? 0) >= 3 ? `/keeps/${x.place}.webp` : `/far/s/${x.place}.webp`} className={(bag.been[x.place] ?? 0) >= 3 ? undefined : "patch"} alt="" loading="lazy" /><b translate={x.place === "moon" ? undefined : "no"}>{x.who}</b><small>{placeName(x.place)}</small><Seals n={bag.been[x.place] ?? 0} /></button></li>)}
      </ul>}
      {l && <Sheet title={placeName(l.place)} close={() => setRead("")}><div className="haul">{l.chapters.slice(0, Math.min(3, bag.been[l.place] ?? 0)).map((c) => <section key={c.title} className="chapter"><h3>{c.title}</h3><p>{c.why}</p><p>{c.end}</p></section>)}{(bag.been[l.place] ?? 0) >= 3 ? <><Letterpaper>{l.letter}</Letterpaper><Keepsake l={l} /></> : <p className="soft">There's more to this one. Send him back to find out.</p>}</div></Sheet>}
      {read === "last" && <Sheet title={LAST.title} close={() => setRead("")}><div className="haul"><p>{LAST.why}</p><Letterpaper>{LAST.letter}</Letterpaper></div></Sheet>}
      <div className="tally"><h3>{n === CARDS.length ? "Every postcard there is" : `${n} of ${CARDS.length} postcards`}</h3><i className="meter"><u style={{ width: `${Math.max(3, (n / CARDS.length) * 100)}%` }} /></i></div>
      {!n && <><p className="soft">He hasn't written yet. Mostly because he hasn't been anywhere.</p><div className="stack"><button className="b pri" onClick={toTrips}>Send him somewhere</button></div></>}
      <ul className="album">{CARDS.filter((c) => c.id in bag.cards).map((c) => <li key={c.id}><button aria-label={`Read the postcard from ${placeName(c.place)}`} onClick={() => setOpen(c.id)}><Front card={c} mini={mini} kit={kit} pal={bag.cards[c.id]} /></button></li>)}</ul>
      <h3>{`${sewn.length} of ${PLACES.length} patches`}</h3>
      <p className="fine">Two trips to a place earns its patch. Sew one on his pack under Dress up.</p>
      <ul className="patches">{PLACES.map((p) => <li key={p.id} className={sewn.includes(p.id) ? undefined : "notyet"}><img src={`/far/s/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b></li>)}</ul>
      {bag.tales.length > 0 && <><h3>Stories from the road</h3>{[...bag.tales].reverse().map((t) => <details key={t.at} className="quiet trek"><summary><img src={`/places/${t.to}.webp`} alt="" loading="lazy" /><span><b>{placeName(t.to)}</b><small translate="no">{new Date(t.at).toLocaleDateString(document.documentElement.lang || "en", { month: "short", day: "numeric" })}</small></span></summary><ul className="told">{t.stops.map((s) => <Told key={s.m} s={s} />)}</ul></details>)}</>}
      {card && <Sheet title={placeName(card.place)} close={() => setOpen("")}><Full card={card} mini={mini} kit={kit} pal={bag.cards[card.id]} /></Sheet>}
    </section>
  );
}

const MOVES: [Move, string][] = [["wave", "Wave"], ["spin", "Spin"], ["hop", "Hop"], ["flip", "Backflip"], ["dance", "Dance"], ["zoom", "Zoomies"], ["nod", "Yes, boss"], ["nap", "Nap"]];
const SAYS: Record<Move, Mood> = { wave: "hello", spin: "giggle", hop: "happy", flip: "wow", dance: "hum", zoom: "giggle", nod: "yes", nap: "sleepy", roll: "giggle" };
export function Tricks({ mini, still }: { mini: Mini; still: boolean }) {
  const stage = useRef<Stage | null>(null);
  return (
    <section className="stunts">
      <div className="ring2"><MiniStage mini={mini} still={still} onStage={(s) => { stage.current = s; }} /><Voice /></div>
      <div className="chips">{MOVES.map(([m, name]) => <button key={m} onClick={() => { if (m === "nap") void stage.current?.wear({ ...mini, eyes: "sleepy" }).then(() => { stage.current?.act("nap"); setTimeout(() => void stage.current?.wear(mini), 4300); }); else stage.current?.act(m); speak(SAYS[m]); if (m === "hop" || m === "flip") sound("boing"); if (m === "zoom") sound("whoosh"); buzz(10); }}>{name}</button>)}</div>
    </section>
  );
}
export const packName = (id: string) => item(`pack:${id}`)?.name ?? "";
