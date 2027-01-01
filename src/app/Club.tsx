import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ARCADE_DAILY, claimFor, EGG_PRICE, liveDust, PITY, tracksFor, dayOf, waiting, type Act, type Gave } from "../lib/home/bag";
import { critter, CRITTERS, ODDS, RARITIES, WAYS, type Rarity, type Way } from "../lib/home/goods";
import { kinOf, LOOKS, MOST_GIVEN, readGiven, TOP_KIN } from "../lib/home/growth";
import { MELT, moonChance, moonOdds, unmet } from "../lib/home/moonegg";
import type { Look } from "../lib/home/shape";
import { perkLine, TALES } from "../lib/home/tales";
import type { Club as Purse } from "./api";
import { FromBrent } from "./Bonus";
import type { PetStage } from "../scene/mini.js";
import { Called, calledIn, Count, Fold, Icon, num, PetPic, Pick } from "./bits";
import { FoilCard } from "./cards";
import type { Engine } from "./engine";
import { MoonOdds, MoonRite } from "./MoonRite";
import { buzz } from "./sound";
import { useSpot } from "./spot";
import { MOON, pick } from "./voice";
import { Page } from "./Win";

export type Do = (a: Act) => Promise<Gave | null>;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const FOIL: Record<Rarity, number> = { common: 0, uncommon: 0.35, rare: 0.65, legendary: 1 };
const pct = (n: number) => Math.round(n * 10) / 10;
const longest = (s: string) => Math.max(...s.split(" ").map((w) => w.length));
/** Dust, eggs and streak, always in the same order. */
export function PurseBar({ purse }: { purse: Purse }) {
  const { bag } = purse;
  return (
    <dl className="purse">
      <div><img src="/icons/dust.webp" alt="" /><dd><Count to={bag.dust} /></dd><dt>dust</dt></div>
      <div><img src="/icons/egg.webp" alt="" /><dd><Count to={bag.eggs} /></dd><dt>{bag.eggs === 1 ? "egg" : "eggs"}</dt></div>
      <div><img src="/icons/fire.webp" alt="" /><dd><Count to={bag.streak} /></dd><dt>{bag.streak === 1 ? "day" : "days"}</dt></div>
    </dl>
  );
}

/** The sanctuary: everything you've found, and every way to find more. */
export function MoonClub({ purse, act, look, onPet, say, go, start }: { purse: Purse; act: Do; look: Look; onPet(id: string): Promise<void>; say: Engine["say"]; go(p: string): void; start: "mine" | "more" }) {
  const [tab, setTab] = useState(start);
  useSpot(`club.${tab}`);
  const [open, setOpen] = useState<string | null>(null);
  const mine = purse.bag.critters;
  const found = Object.keys(mine).length;
  const level = (id: string) => kinOf(purse.bag.kin[id] ?? 0).level;
  const pen = (c: (typeof CRITTERS)[number]) => (
    <li key={c.id}><button className={`pen t-${c.rarity}${mine[c.id] ? "" : " dark"}`} onClick={() => setOpen(c.id)} aria-label={mine[c.id] ? `${calledIn(c.id, purse.bag.named)}, ${c.rarity}` : `Not found yet: ${c.name}, ${c.rarity}`}>
      {mine[c.id] ? <PetPic id={c.id} level={level(c.id)} /> : <img src={`/critters/face/${c.id}.webp`} alt="" loading="lazy" />}
      <b><Called id={c.id} named={mine[c.id] ? purse.bag.named : undefined} /></b><small>{mine[c.id] ? <span>{level(c.id) === TOP_KIN ? "Grown" : `Level ${level(c.id)}`}</span> : cap(c.rarity)}</small>
    </button></li>
  );
  return (
    <Page className="club">
      <PurseBar purse={purse} />
      <Pick label="Moon Club" value={tab} options={[["mine", "My Collection"], ["more", "Acquire / Hatch"]]} onPick={setTab} />
      <div className="duo" data-tab={tab}>
        <div className="mine-side">
          <div className="tally"><h3>{found === CRITTERS.length ? "Every last one" : `${found} of ${CRITTERS.length} found`}</h3><i className="meter"><u style={{ width: `${Math.max(3, (found / CRITTERS.length) * 100)}%` }} /></i></div>
          <ul className="pens">{CRITTERS.filter((c) => mine[c.id]).map(pen)}</ul>
          {!found && <p className="soft">Nobody's moved in yet. Your first egg is waiting under Acquire / Hatch.</p>}
          {found < CRITTERS.length && <Fold title="Still out there" side={num(CRITTERS.length - found)} open={found < 3}><ul className="pens">{CRITTERS.filter((c) => !mine[c.id]).map(pen)}</ul></Fold>}
        </div>
        <div className="more-side"><Acquire purse={purse} act={act} say={say} go={go} show={(id) => { setTab("mine"); setOpen(id); }} /></div>
      </div>
      {open && <Lore id={open} level={level(open)} count={mine[open] ?? 0} met={mine} name={purse.bag.named[open] ?? ""} act={act} follows={look.pet === open} onPet={onPet} onClose={() => setOpen(null)} hunt={() => { setOpen(null); setTab("more"); }} go={go} />}
    </Page>
  );
}

/** One critter up close: the card, what Tyrone wrote about it, and how to get one. */
function Lore({ id, level, count, met, name, act, follows, onPet, onClose, hunt, go }: { id: string; level: number; count: number; met: Purse["bag"]["critters"]; /** What they've called it, if they have. */ name: string; act: Do; follows: boolean; onPet(id: string): Promise<void>; onClose(): void; hunt(): void; go(p: string): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const c = critter(id)!;
  const same = CRITTERS.filter((x) => x.rarity === c.rarity).length;
  const all = CRITTERS.reduce((n, x) => n + x.weight, 0);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog className="lore" ref={box} aria-labelledby="lt" onClose={onClose} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>
      <div className={`mine${count ? "" : " dark"}`}>
        <FoilCard label={name || c.name} tone={c.rarity} foil={count ? FOIL[c.rarity] : 0} spin art={null} pop={<img src={`/critters/${id}.webp`} alt="" />}
          front={<><strong translate={name ? "no" : undefined} style={{ "--n": Math.max(8, longest(name || c.name)) } as CSSProperties}>{name || c.name}</strong><span>{name ? c.name : cap(c.rarity)}</span></>}
          back={<><p className="quote">{count ? c.line : c.hint}</p><span>Tyrone, on the {c.name.toLowerCase()}</span></>} />
      </div>
      <h2 id="lt">{name ? <span translate="no">{name}</span> : c.name}</h2>
      {name && <p className="kindof">{c.name}</p>}
      {count > 0 && <NameIt key={name} id={id} name={name} act={act} />}
      <p className="helper"><b>{TALES[id].job}.</b> <span>{perkLine(id)}</span></p>
      {count ? <blockquote className="yarn"><p>{TALES[id].tale}</p><cite><img src="/icons/tyrone.webp" alt="" />As Tyrone tells it</cite></blockquote> : <p>Find one and Tyrone will tell you its story.</p>}
      {count > 0 && <GrowsUp id={id} level={level} />}
      <dl className="facts">
        <div><dt>Rarity</dt><dd>{cap(c.rarity)}, one of {same}</dd></div>
        <div><dt>Chance from an egg</dt><dd>{c.weight ? `${pct((c.weight / all) * 100)}%` : "None. Moon Eggs only"}</dd></div>
        {(c.rarity === "rare" || c.rarity === "legendary") && <div><dt>From your next Moon Egg</dt><dd>{moonChance(id, met) ? `${pct(moonChance(id, met))}%` : "You've already met"}</dd></div>}
        <div><dt>Leaves tracks</dt><dd>{c.rarity === "legendary" ? "Never" : `Yes. ${WAYS.find((w) => w.id === c.way)!.name}`}</dd></div>
        <div><dt>{count ? "If you find another" : "In your collection"}</dt><dd>{count ? `${c.dust} Moon Dust` : "Not yet"}</dd></div>
      </dl>
      <div className="stack">
        {count > 0 ? <button className="b pri" onClick={() => void onPet(follows ? "" : id)}>{follows ? "Let it stay in the club" : "Have it follow me home"}</button> : <button className="b pri" onClick={hunt}>How to find one</button>}
        {count > 0 && <button className="b sec" onClick={() => { box.current?.close(); go(`ride:${id}`); }}>Take it on a trip with Georgie</button>}
        <button className="b sec" onClick={() => box.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}

/** Giving it a name of its own. Anybody who comes by sees it, so it's one short line with no links. */
function NameIt({ id, name, act }: { id: string; name: string; act: Do }) {
  const [on, setOn] = useState(false);
  const [text, setText] = useState(name);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (to: string) => {
    if (to && !readGiven(to)) return setLine("Letters or numbers, partner, and no links.");
    setBusy(true); setLine("");
    const r = await act({ do: "name", critter: id, name: to });
    setBusy(false);
    if (!r) return setLine("That didn't stick. Try again.");
    buzz([10, 40, 16]);
    setOn(false);
  };
  if (!on) return <button type="button" className="nameit" onClick={() => { setText(name); setOn(true); }}><Icon d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /><span>{name ? "Change its name" : "Give it a name"}</span></button>;
  return (
    <form className="nameform" onSubmit={(e) => { e.preventDefault(); void save(text.trim()); }}>
      <div><input autoFocus value={text} maxLength={MOST_GIVEN} aria-label="Its name" placeholder="Biscuit" autoComplete="off" autoCapitalize="words" enterKeyHint="done" onChange={(e: { target: { value: string } }) => { setText(e.target.value); setLine(""); }} /><button className="b pri" disabled={busy || !text.trim() || text.trim() === name}>Save</button></div>
      {line ? <p className="trouble" role="alert">{line}</p> : <p className="fine">It'll answer to it in your playground, and anybody who visits can see it.</p>}
      {name && <button type="button" className="link" disabled={busy} onClick={() => void save("")}>Go back to what it is</button>}
    </form>
  );
}
/** Yours, in the round, and what it'll look like by the time it's grown. */
function GrowsUp({ id, level }: { id: string; level: number }) {
  const c = useRef<HTMLCanvasElement>(null);
  const stage = useRef<PetStage | null>(null);
  const [at, setAt] = useState(level);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    let dead = false;
    void import("../scene/mini.js").then((m) => m.makePetStage(c.current!, id, level, { calm: matchMedia("(prefers-reduced-motion:reduce)").matches })).then((s) => { if (dead) return s.dispose(); stage.current = s; }).catch(() => { if (!dead) setFlat(true); });
    return () => { dead = true; stage.current?.dispose(); stage.current = null; };
  }, [id, level]);
  const look = (n: number) => { setAt(n); stage.current?.wear(id, n); buzz(6); };
  return (
    <section className="growsup">
      <h3>How it grows</h3>
      {flat ? <PetPic id={id} level={at} px={360} /> : <canvas ref={c} role="img" aria-label="Your critter. Drag to turn it, tap and it hops." />}
      <p role="status"><b>{at === level ? `Level ${at}, yours right now` : at < level ? `Level ${at}, already behind it` : `Level ${at}, still to come`}</b><span>{LOOKS[at - 1]}</span></p>
      <div className="rungs" role="group" aria-label="See it at another level">{LOOKS.map((_, i) => <button key={i} aria-label={`Level ${i + 1}`} aria-pressed={at === i + 1} className={i < level ? "got" : undefined} onClick={() => look(i + 1)}><span translate="no">{i + 1}</span></button>)}</div>
      <p className="fine">It grows by riding along on trips and playing in the playground.</p>
    </section>
  );
}
type Stage = "egg" | "shake" | "open";
function Acquire({ purse, act, say, go, show }: { purse: Purse; act: Do; say: Engine["say"]; go(p: string): void; show(id: string): void }) {
  const { bag, facts } = purse;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  const left = waiting(bag, facts, now);
  const [stage, setStage] = useState<Stage>("egg");
  const [got, setGot] = useState<Gave | null>(null);
  const [busy, setBusy] = useState(false);
  const hatch = async () => {
    if (busy || (stage === "egg" && !bag.eggs)) return;
    if (stage === "open") { setStage("egg"); return setGot(null); }
    setBusy(true);
    setStage("shake");
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const [r] = await Promise.all([act({ do: "hatch" }), new Promise((ok) => setTimeout(ok, calm ? 200 : 1300))]);
    setGot(r);
    setStage(r ? "open" : "egg");
    setBusy(false);
  };
  const claim = async (a: Act, line: string) => {
    setBusy(true);
    const r = await act(a);
    setBusy(false);
    if (r) say(r.saved ? "You missed a day, and your Black Dahlia covered for it. The streak's still standing." : line, "cheer");
  };
  const c = got?.critter ? critter(got.critter) : null;
  const step = left.daily ? bag.streak % 7 : ((bag.streak - 1) % 7) + 1;
  return (
    <>
      <div className={`nest ${stage}${c ? ` t-${c.rarity}` : ""}`}>
        <button onClick={() => void hatch()} disabled={busy || (stage === "egg" && !bag.eggs)} aria-label={stage === "open" ? "Clear the nest" : bag.eggs ? "Hatch an egg" : "No eggs to hatch"}>
          <i className="burst" />
          {stage !== "open" ? <img className="whole" src="/icons/egg.webp" alt="" /> : <><img className="half b" src="/icons/egg-b.webp" alt="" /><img className="born" src={`/critters/${c!.id}.webp`} alt="" /><img className="half a" src="/icons/egg-a.webp" alt="" /></>}
        </button>
        <div aria-live="polite">
          {c ? <><h3><Called id={c.id} named={bag.named} /></h3><p><b>{cap(c.rarity)}.</b> {got!.fresh ? got!.line : `You've already got one, so this one went back out there and left you ${got!.dust} Moon Dust.`}</p></>
            : stage === "shake" ? <><h3>Something's moving</h3><p>Stand back a little.</p></>
            : bag.eggs ? <><h3>{bag.eggs === 1 ? "One egg, still warm" : `${num(bag.eggs)} eggs, still warm`}</h3><p>Tap it. Nobody knows what's inside, Tyrone included.</p></>
            : <><h3>The nest is empty</h3><p>Trade {EGG_PRICE} Moon Dust for an egg, or earn one below.</p></>}
          {c && got!.fresh && !bag.named[c.id] && <NameIt key={c.id} id={c.id} name="" act={act} />}
          <div className="row2">
            {c ? <><button className="b pri" onClick={() => void hatch()}>{bag.eggs ? "Next egg" : "Done"}</button><button className="b sec" onClick={() => show(c.id)}>See its card</button></>
              : <>{bag.eggs > 0 && <button className="b pri" disabled={busy} onClick={() => void hatch()}>Hatch it</button>}<button className="b sec" disabled={busy || bag.dust < EGG_PRICE} onClick={() => void claim({ do: "egg" }, "One egg, handle with care, partner.")}>Egg for {EGG_PRICE} dust</button></>}
          </div>
        </div>
      </div>

      <MoonNest purse={purse} act={act} busy={busy} show={show} />

      <h3>Ways to earn</h3>
      <ul className="ways2">
        {left.drop && <Way icon="egg" name="Egg drop" text="It's open right now. One egg each." hot act={<button className="b pri" disabled={busy} onClick={() => void claim({ do: "drop" }, "Got one, partner. Don't sit on it.")}>Grab it</button>} />}
        <Way icon="dust" name="Daily claim" hot={left.daily} text={left.daily ? `${claimFor(bag, Date.now())} Moon Dust today. An egg every seventh day in a row.` : `Done for today. Day ${bag.streak}, and tomorrow pays more.`}
          act={<button className="b pri" disabled={!left.daily || busy} onClick={() => void claim({ do: "daily" }, pick("claim", MOON.claim))}>{left.daily ? "Claim" : "Claimed"}</button>}>
          <ol className="week" aria-label={`Day ${step} of 7`}>{Array.from({ length: 7 }, (_, i) => <li key={i} className={i < step ? "on" : undefined}>{i === 6 ? <img src="/icons/egg.webp" alt="egg" /> : i + 1}</li>)}</ol>
        </Way>
        <Tracks purse={purse} act={act} open={left.tracks} now={now} show={show} />
        <Way icon="live" name="Come to a LIVE" hot={left.live > 0} text={left.live ? `You were counted in ${left.live === 1 ? "one" : left.live}. That's an egg and ${liveDust(bag, Date.now())} dust each.` : `Say something in the chat. One egg and ${liveDust(bag, Date.now())} dust for every LIVE.`}
          act={left.live ? <button className="b pri" disabled={busy} onClick={() => void claim({ do: "live" }, "Attendance noted, partner. In egg form.")}>Claim</button> : <button className="b sec" onClick={() => go("live")}>Live</button>} />
        {!left.drop && <Way icon="egg" name="Egg drops" text="20 minutes into every LIVE, then every hour, one egg each for anyone on the site. Brent can also start one any time." />}
        <Way icon="board" name="Moon Points" hot={left.points > 0} text={left.points ? `Your points have earned you ${left.points} dust.` : "Every point you earn in a LIVE is a dust here too, and you keep the point."}
          act={left.points ? <button className="b pri" disabled={busy} onClick={() => void claim({ do: "points" }, "Paid in full, partner.")}>Collect</button> : <button className="b sec" onClick={() => go("board")}>Points</button>} />
        <Way icon="arcade" name="The arcade" text={`Up to ${ARCADE_DAILY} dust a day for playing.`} act={<button className="b sec" onClick={() => go("arcade")}>Play</button>} />
      </ul>

      <FromBrent />
      <Fold title="What's in each egg">
      <h4>An egg</h4>
      <dl className="facts">{RARITIES.filter((r) => ODDS[r]).map((r) => <div key={r}><dt>{cap(r)}</dt><dd>{ODDS[r]}%</dd></div>)}</dl>
      <p className="fine">Go {PITY - 1} eggs without a rare one and the next is rare for sure. A critter you already have turns into dust. There's never a legendary in one of these.</p>
      <h4>A Moon Egg</h4>
      <dl className="facts">{(["rare", "legendary"] as const).map((r) => <div key={r}><dt>{cap(r)}</dt><dd>{moonOdds(bag.critters)[r]}%</dd></div>)}</dl>
      <p className="fine">It's the only place a legendary comes from. It's always somebody you haven't met, until you've met every rare and legendary there is. Once you've met everybody of one kind, it's always the other. Moon Eggs don't count toward that and don't start it over. Nothing here can be bought with real money.</p>
      </Fold>
    </>
  );
}
/** Five of their eggs for one Moon Egg, and any of those they're holding. Melting and hatching both get the whole screen. */
function MoonNest({ purse, act, busy, show }: { purse: Purse; act: Do; busy: boolean; show(id: string): void }) {
  const { bag } = purse;
  const [rite, setRite] = useState<"five" | "egg" | null>(null);
  const left = unmet(bag.critters).length, have = Math.min(MELT, bag.eggs), short = MELT - have;
  const done = left <= bag.moons;
  const may = !done && !short;
  const n = bag.moons;
  return (
    <section className={`moonnest${n ? " full" : ""}`} aria-labelledby="mnh">
      <button className="moonpic" disabled={busy || (!n && !may)} onClick={() => setRite(n ? "egg" : "five")} aria-label={n ? "Hatch a Moon Egg" : "Make a Moon Egg"}><i /><img src="/icons/moonegg.webp" alt="" />{n > 1 && <b translate="no">{num(n)}</b>}</button>
      <div>
        <h3 id="mnh">{n ? (n === 1 ? "A Moon Egg, and it's humming" : `${num(n)} Moon Eggs, all humming`) : "Moon Egg"}</h3>
        <p>{n ? "Hatch it when you're ready. There's nobody in there you've met." : done ? "You've met every rare and legendary there is. Your eggs are better off as eggs." : "Melt five eggs into one. It's the only place a legendary comes from."}</p>
      </div>
      {!(done && !n) && <MoonOdds met={bag.critters} />}
      {!done && <ol className="five5" aria-label={`${have} of ${MELT} eggs`}>{Array.from({ length: MELT }, (_, i) => <li key={i} className={i < have ? "on" : undefined}><img src="/icons/egg.webp" alt="" /></li>)}</ol>}
      {(n > 0 || !done) && <div className="row2">
        {n > 0 && <button className="b pri" disabled={busy} onClick={() => setRite("egg")}>Hatch it</button>}
        {!done && <button className={`b ${n ? "sec" : "pri"}`} disabled={busy || !may} onClick={() => setRite("five")}>{may ? "Melt five eggs" : short === 1 ? "One more egg" : `${short} more eggs`}</button>}
      </div>}
      {rite && <MoonRite start={rite} purse={purse} act={act} show={show} name={(id) => <NameIt key={id} id={id} name="" act={act} />} close={() => setRite(null)} />}
    </section>
  );
}
export function Way({ icon, name, text, act, hot, children }: { icon: string; name: string; text: string; act?: ReactNode; hot?: boolean; children?: ReactNode }) {
  return <li className={hot ? "hot" : undefined}><img src={`/icons/${icon}.webp`} alt="" /><div><b>{name}</b><p>{text}</p></div>{act}{children}</li>;
}
/** Something went through the yard last night. One try to meet it. */
function Tracks({ purse, act, open, now, show }: { purse: Purse; act: Do; open: boolean; now: number; show(id: string): void }) {
  const c = tracksFor(purse.facts.seed, dayOf(now));
  const [end, setEnd] = useState<Gave | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (way: Way) => {
    setBusy(true);
    setEnd(await act({ do: "track", way }));
    setBusy(false);
  };
  return (
    <li className={`tracks${open ? " hot" : ""}`}>
      <img src={end?.caught ? `/critters/face/${end.critter}.webp` : "/icons/world.webp"} className={open || end?.caught ? undefined : "off"} alt="" />
      <div><b>{end?.caught ? critter(end.critter!)!.name : "Tracks in the yard"}</b><p>{end ? end.line : open ? c.hint : "You've been out already today. Something new tomorrow."}</p></div>
      {end?.caught && <button className="b sec" onClick={() => show(end.critter!)}>Its card</button>}
      {end && !end.caught && <p className="fine">It dropped {end.dust} dust on the way out.</p>}
      {open && !end && <div className="three" role="group" aria-label="How do you go about it?">{WAYS.map((w) => <button key={w.id} disabled={busy} onClick={() => void go(w.id)}>{w.name}</button>)}</div>}
    </li>
  );
}
