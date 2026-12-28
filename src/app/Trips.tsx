import { useEffect, useRef, useState } from "react";
import { crewOf, patchesOf, type Act, type Bag, type Gave } from "../lib/home/bag";
import { critter, CRITTERS, inSlot, item, owns, type Stats } from "../lib/home/goods";
import { grown, kinOf, SKILL, type Skill } from "../lib/home/growth";
import { momentOf } from "../lib/home/moments";
import type { Kit, Mini } from "../lib/home/shape";
import { perkLine, TALES } from "../lib/home/tales";
import { away, CARDS, chance, FIRST, LENGTHS, oddsOf, openTo, PACKS, PATCH_AFTER, PLACES, placeName, PRIZE, STOPS, stopAt, type Card, type Hours, type Stop, type Trip } from "../lib/home/trips";
import type { Move, Stage } from "../scene/mini.js";
import { isPractice } from "./api";
import { Icon, MiniPic, num, Sheet } from "./bits";
import type { Engine } from "./engine";
import { buzz, note } from "./sound";
import { MiniStage } from "./Workshop";

type Do = (a: Act) => Promise<Gave | null>;
/** Three quick squeaks. It's all he's got, and he makes it work. */
export const squeak = (up = true) => [0, 90, 210].forEach((ms, i) => setTimeout(() => note((up ? 1250 : 1750) + (up ? 1 : -1) * i * 240 + Math.random() * 120, 0.12, 0.05, "sine"), ms));
/** Him, packed, with whoever's riding. */
export const packed = (mini: Mini, kit: Kit, pack: string, rider = ""): Mini => ({ ...mini, kit: { ...kit, pack, home: true }, ...(rider && { rider }) });

/** The front of a postcard: where he went, him, and who came along. */
export function Front({ card, mini, kit, pack, pal }: { card: { place: string }; mini: Mini; kit: Kit; pack?: string; pal: string }) {
  return <span className="front"><img src={`/places/${card.place}.webp`} alt="" loading="lazy" /><MiniPic mini={packed(mini, kit, pack ?? kit.pack, pal)} kind="full" px={320} /><b>{placeName(card.place)}</b></span>;
}
export const until = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m >= 60 ? `Home in ${Math.floor(m / 60)} h ${m % 60} min` : `Home in ${m} min`; };
const Way = ({ k }: { k: Skill }) => <em className="sk" style={{ color: SKILL[k].colour }}><Icon d={SKILL[k].icon} /><span>{SKILL[k].name}</span></em>;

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
  const run = async (a: Act) => { setBusy(true); const g = await act(a); setNow(Date.now()); setBusy(false); return g; };
  if (trip) return <Away {...{ trip, bag, mini, kit, now, busy }} run={run} home={(g) => { squeak(); buzz([12, 40, 12]); setGot(g); }} say={say} />;
  const mine = CRITTERS.filter((c) => bag.critters[c.id]).sort((a, b) => (bag.kin[b.id] ?? 0) - (bag.kin[a.id] ?? 0));
  const crew = crewOf(bag, pal, pack);
  const o = oddsOf(h, crew);
  const long = Math.round(away(h, crew) / 60_000);
  const next = PLACES.find((p) => !openTo(p.id, bag.trips, owner));
  const been = bag.been[to] ?? 0;
  return (
    <section className="outing">
      <div className="ready"><img src={`/places/${to}.webp`} alt="" /><MiniPic mini={packed(mini, kit, pack, pal)} kind="pack" px={420} /></div>
      <h3>Where to?</h3>
      <div className="spots2">
        {PLACES.filter((p) => openTo(p.id, bag.trips, owner)).map((p) => (
          <button key={p.id} aria-pressed={to === p.id} onClick={() => setTo(p.id)}><img src={`/places/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b><small>{`${CARDS.filter((c) => c.place === p.id && c.id in bag.cards).length} of ${CARDS.filter((c) => c.place === p.id).length} postcards`}</small></button>
        ))}
      </div>
      <p className="fine">{been < PATCH_AFTER && !owner ? (been ? "One more trip here and he earns its patch." : "Two trips here earn its patch for his pack.") : next ? `Every trip he comes back from opens another place. ${PLACES.length - FIRST - bag.trips} to go.` : "He's got this one's patch."}</p>
      <h3>Who's riding along?</h3>
      {mine.length ? (
        <div className="pals">
          <button aria-pressed={!pal} onClick={() => setPal("")}><MiniPic mini={mini} px={160} /><b>Just him</b></button>
          {mine.map((c) => <button key={c.id} aria-pressed={pal === c.id} onClick={() => setPal(c.id)}><img src={`/critters/face/${c.id}.webp`} alt="" loading="lazy" /><i className="lvl" translate="no">{kinOf(bag.kin[c.id] ?? 0).level}</i><b>{c.name}</b></button>)}
        </div>
      ) : <p className="soft">Nobody yet. Hatch a critter in Moon Club and it can ride in his pack.</p>}
      {pal && <p className="helper"><b>{TALES[pal].job}.</b> <span>{perkLine(pal, grown(crew.kin))}</span></p>}
      <h3>Which pack?</h3>
      <div className="pals packs">{inSlot("pack").filter((g) => owns(g.id, stats)).map((g) => { const k = g.id.split(":")[1]; return <button key={k} aria-pressed={pack === k} onClick={() => setPack(k)}><MiniPic mini={packed(mini, kit, k)} kind="pack" px={200} /><b>{g.name}</b></button>; })}</div>
      <p className="helper"><span>{PACKS[pack].about}.</span> <button className="link" onClick={paint}>Paint it, or get another</button></p>
      <h3>How long?</h3>
      <div className="chips">{LENGTHS.map((l) => <button key={l.h} aria-pressed={h === l.h} onClick={() => setH(l.h)}>{l.name}</button>)}</div>
      <dl className="facts">
        <div><dt>Gone for</dt><dd>{long >= 60 ? `${Math.floor(long / 60)} h ${long % 60} min` : `${long} min`}</dd></div>
        <div><dt>Moon Dust</dt><dd>{o.dust}</dd></div>
        <div><dt>Chance of a postcard</dt><dd>{CARDS.some((c) => c.place === to && !(c.id in bag.cards)) ? `${Math.round(o.card * 100)}%` : "You have them all"}</dd></div>
        <div><dt>Chance of an egg</dt><dd>{Math.round(o.egg * 1000) / 10}%</dd></div>
      </dl>
      <p className="fine">{STOPS[h] === 1 ? "He'll run into something on the way. You can tell him what to do, or let him work it out." : `He'll run into ${STOPS[h]} things on the way. You can tell him what to do, or let him work it out.`}</p>
      <button className="b pri wide-b" disabled={busy} onClick={async () => { if (await run({ do: "trip", to, pal, h, pack })) { squeak(false); say("Off he goes, partner. He packed a sandwich and he can't eat.", "wave"); } }}>Send him off</button>
      {got && <Back got={got} mini={mini} kit={kit} close={() => setGot(null)} />}
    </section>
  );
}
/** While he's gone: how far he's got, and whatever he's run into. */
function Away({ trip, bag, mini, kit, now, busy, run, home, say }: { trip: Trip; bag: Bag; mini: Mini; kit: Kit; now: number; busy: boolean; run: Do; home(g: Gave): void; say: Engine["say"] }) {
  const back = trip.back <= now;
  const far = Math.min(1, Math.max(0.02, (now - trip.at) / (trip.back - trip.at)));
  const crew = crewOf(bag, trip.pal, trip.pack);
  const wait = back ? -1 : trip.stops.findIndex((s, i) => s.pick === undefined && stopAt(trip, i) <= now);
  const m = wait >= 0 ? momentOf(trip.stops[wait].m) : null;
  const told = trip.stops.filter((s) => s.pick !== undefined);
  const next = trip.stops.findIndex((_, i) => stopAt(trip, i) > now);
  return (
    <section className="outing">
      <div className={back ? "abroad home" : "abroad"}><Front card={{ place: trip.to }} mini={mini} kit={kit} pack={trip.pack} pal={trip.pal} /></div>
      <h3>{back ? "Georgie's home" : `He's at: ${placeName(trip.to)}`}</h3>
      <div className="trail" role="img" aria-label={back ? "Georgie's home" : until(trip.back - now)}><u style={{ width: `${far * 100}%` }} />{trip.stops.map((s, i) => <i key={i} style={{ left: `${((i + 1) / (trip.stops.length + 1)) * 100}%` }} className={s.pick !== undefined ? (s.ok ? "ok" : "eh") : stopAt(trip, i) <= now && !back ? "ask" : undefined} />)}<b style={{ left: `${far * 100}%` }}><MiniPic mini={mini} px={96} /></b></div>
      {back ? <p>He's on the step with something behind his back.</p> : <p>{until(trip.back - now)}{isPractice() && <><br /><span>Practice trips only take a minute.</span></>}</p>}
      {m && (
        <div className="moment" key={m.id}>
          <p>{m.text}</p>
          {m.ways.map((w, i) => <button key={i} disabled={busy} onClick={async () => { const g = await run({ do: "way", i: wait, pick: i as 0 | 1 }); if (g?.stop) { squeak(g.stop.ok); buzz(g.stop.ok ? [10, 30, 10] : 14); } }}><b>{w.say}</b><span><Way k={w.skill} /><small>{PRIZE[w.skill]}</small></span><strong translate="no">{Math.round(chance(w.skill, crew) * 100)}%</strong></button>)}
          <p className="fine">No rush. If you don't answer, he'll use his own head.</p>
        </div>
      )}
      {told.length > 0 && <ul className="told">{told.map((s) => <Told key={s.m} s={s} />)}</ul>}
      {!back && !m && next >= 0 && <p className="fine">{`Something's coming up in about ${Math.max(1, Math.ceil((stopAt(trip, next) - now) / 60_000))} min.`}</p>}
      <div className="stack">
        {back ? <button className="b pri" disabled={busy} onClick={async () => { const g = await run({ do: "home" }); if (g) home(g); }}>Let him in</button>
          : <button className="b sec" disabled={busy} onClick={async () => { if (await run({ do: "recall" })) say("He turned right around, partner. No hard feelings.", "nod"); }}>Call him home early</button>}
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
function Back({ got, mini, kit, close }: { got: Gave; mini: Mini; kit: Kit; close(): void }) {
  const card = CARDS.find((c) => c.id === got.card);
  const pal = got.pal ? critter(got.pal) : null;
  return (
    <Sheet title="Georgie's home" close={close}>
      <div className="haul">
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
  const n = Object.keys(bag.cards).length;
  const card = CARDS.find((c) => c.id === open);
  const sewn = patchesOf(bag);
  return (
    <section>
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
export function Tricks({ mini, still }: { mini: Mini; still: boolean }) {
  const stage = useRef<Stage | null>(null);
  return (
    <section className="stunts">
      <div className="ring2"><MiniStage mini={mini} still={still} onStage={(s) => { stage.current = s; }} /></div>
      <div className="chips">{MOVES.map(([m, name]) => <button key={m} onClick={() => { if (m === "nap") void stage.current?.wear({ ...mini, eyes: "sleepy" }).then(() => { stage.current?.act("nap"); setTimeout(() => void stage.current?.wear(mini), 4300); }); else stage.current?.act(m); if (m === "nap") [0, 700, 1500].forEach((ms) => setTimeout(() => note(240, 0.5, 0.05, "sine"), ms)); else squeak(m !== "nod"); buzz(10); }}>{name}</button>)}</div>
    </section>
  );
}
export const packName = (id: string) => item(`pack:${id}`)?.name ?? "";
