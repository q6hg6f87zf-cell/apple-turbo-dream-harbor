import { useState, type ReactNode } from "react";
import { crewOf, keepsOf, type Act, type Bag, type Gave } from "../lib/home/bag";
import { critter, CRITTERS, inSlot, item, owns, toGet, type Stats } from "../lib/home/goods";
import { grown, kinOf, TOP_KIN } from "../lib/home/growth";
import { COST, extra, FIND_IDS, FINDS, gearLevel, LEGS, mayBuild, MOST_SUITS, SUITS, TOP_GEAR, TREAT, TREAT_TAKES, wornOf, type Find } from "../lib/home/journey";
import { letterFor } from "../lib/home/letters";
import type { Kit, Mini } from "../lib/home/shape";
import { perkLine, TALES } from "../lib/home/tales";
import { charmLine, packLine, SUIT } from "../lib/home/trips";
import { BagPic, Icon, MiniPic, num, PetPic, Sheet } from "./bits";
import { sound, speak } from "./chirps";
import { Ware } from "./Road";
import { buzz } from "./sound";

type Do = (a: Act) => Promise<Gave | null>;
/** Five notches, filled in as it's built up. */
export const Notches = ({ n }: { n: number }) => <span className="notches" role="img" aria-label={`Level ${n} of ${TOP_GEAR}`}>{Array.from({ length: TOP_GEAR }, (_, i) => <i key={i} className={i < n ? "on" : undefined} />)}</span>;
/** Everything he's found to build with. */
export const Finds = ({ bag }: { bag: Bag }) => <ul className="treasures">{FIND_IDS.map((k) => <li key={k} className={bag.finds[k] ? undefined : "none"} style={{ "--c": FINDS[k].colour } as Record<string, string>}><img src={`/finds/${k}.webp`} alt="" loading="lazy" /><b translate="no">{num(bag.finds[k] ?? 0)}</b><small>{FINDS[k].name}</small></li>)}</ul>;
const chapterOf = (k: Find) => LEGS.find((l) => l.find === k)!.n;
const GearPic = ({ id, kit, lv }: { id: string; kit: Kit; lv: number }) => { const [kind, k] = id.split(":"); return kind === "pack" ? <BagPic kit={{ ...kit, pack: k, patch: "", lv }} px={300} /> : <img src={`/keeps/${k}.webp`} alt="" />; };
export const gearName = (id: string) => { const [kind, k] = id.split(":"); return kind === "pack" ? (item(id)?.name ?? "") : (letterFor(k)?.keep.name ?? ""); };
const doesAt = (id: string, lv: number) => { const [kind, k] = id.split(":"); return kind === "pack" ? packLine(k, lv) : charmLine(k, lv); };
/** What a pack looks like when it gets there. */
const SHOWS: Record<number, string> = { 2: "A flag goes up on it", 3: "Lights all the way round", 4: "Crystal at the corners", 5: "A ring of moonlight behind him" };

/** Building one thing up. What it does now, what it'll do next, and what it takes. */
export function Bench({ id, bag, kit, act, close }: { id: string; bag: Bag; kit: Kit; act: Do; close(): void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const lv = gearLevel(bag.gear, id);
  const c = COST[lv + 1];
  const pack = id.startsWith("pack:");
  const more = c ? extra(lv + 1) - extra(lv) : 0;
  const build = async () => {
    setBusy(true);
    if (await act({ do: "build", id })) { setDone((n) => n + 1); sound("spanner"); setTimeout(() => sound("bells"), 620); speak("wow"); buzz([14, 40, 14, 40, 30]); }
    setBusy(false);
  };
  return (
    <Sheet title={gearName(id)} close={close} className="benchwork">
      <div className={`onbench l${lv}`} key={done}><i /><GearPic id={id} kit={kit} lv={lv} /></div>
      <div className="atlevel"><Notches n={lv} /><b>{lv === TOP_GEAR ? "As good as it gets" : `Level ${lv}`}</b></div>
      <p className="doesnow">{doesAt(id, lv)}</p>
      {!pack && <p className="fine">{letterFor(id.split(":")[1])!.keep.about}</p>}
      {c ? <>
        <div className="nextup"><small>{`Level ${lv + 1}`}</small><ul><li>{doesAt(id, lv + 1)}</li>{more > 0 && <li>And he brings home one more find, every trip</li>}{pack && <li>{SHOWS[lv + 1]}</li>}</ul></div>
        <ul className="costs">
          <li className={bag.dust >= c.dust ? "ok" : undefined}><img src="/icons/dust.webp" alt="" /><div><b>Moon Dust</b></div><span translate="no">{`${num(bag.dust)} / ${c.dust}`}</span></li>
          {(Object.entries(c.finds) as [Find, number][]).map(([k, n]) => <li key={k} className={(bag.finds[k] ?? 0) >= n ? "ok" : undefined}><img src={`/finds/${k}.webp`} alt="" /><div><b>{FINDS[k].name}</b><small>{`Chapter ${chapterOf(k)}`}</small></div><span translate="no">{`${bag.finds[k] ?? 0} / ${n}`}</span></li>)}
        </ul>
        <button className="b pri" disabled={busy || !mayBuild(lv, bag.dust, bag.finds)} onClick={() => void build()}>{mayBuild(lv, bag.dust, bag.finds) ? "Build it up" : "Not enough yet"}</button>
      </> : <p className="fine">There's nothing left to do to it. Georgie's checked twice.</p>}
    </Sheet>
  );
}
type Row = { id: string; pic: ReactNode; name: string; does: ReactNode; on: boolean; take(): void; lv?: number; gear?: string; /** There's enough to build it up right now. */ ready?: boolean; badge?: number };
function Rows({ rows, up }: { rows: Row[]; up(id: string): void }) {
  return <ul className="gearrows">{rows.map((r) => <li key={r.id || "none"} className={r.on ? "on" : undefined}><button aria-pressed={r.on} onClick={r.take}>{r.pic}<span><b>{r.name}</b><small>{r.does}</small>{r.lv ? <Notches n={r.lv} /> : null}</span>{r.badge ? <em translate="no">{r.badge}</em> : null}</button>{r.gear && <button className={`up${r.ready ? " set" : ""}`} onClick={() => up(r.gear!)}><Icon d="M12 19V6M6 12l6-6 6 6" /><small>{r.lv === TOP_GEAR ? "Look" : "Build"}</small></button>}</li>)}</ul>;
}
/** One of his critters, and something shiny to give it. */
function Treat({ id, bag, act }: { id: string; bag: Bag; act: Do }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const k = kinOf(bag.kin[id] ?? 0);
  if (k.level >= TOP_KIN) return null;
  const have = FIND_IDS.filter((f) => (bag.finds[f] ?? 0) > 0);
  return (
    <div className="treat">
      <h3>Give it something shiny</h3>
      <i className="meter"><u style={{ width: `${Math.max(2, (k.into / k.need) * 100)}%` }} /></i>
      <p className="fine" role="status">{said || `Three of anything he's found, and ${critter(id)!.name} grows a bit. ${k.need - k.into} to level ${k.level + 1}.`}</p>
      {have.length > 0 && <div className="treats">{have.map((f) => <button key={f} disabled={busy || (bag.finds[f] ?? 0) < TREAT_TAKES} onClick={async () => { setBusy(true); const g = await act({ do: "treat", critter: id, find: f }); setBusy(false); if (!g) return; speak(g.grew ? "wow" : "happy"); sound(g.grew ? "bells" : "crunch"); buzz(g.grew ? [12, 40, 20] : 10); setSaid(g.grew ? `Level ${g.grew}! Have a look at it now.` : `It's hidden it somewhere. ${g.kin} closer.`); }}><img src={`/finds/${f}.webp`} alt="" /><b translate="no">{`+${TREAT[f]}`}</b><small translate="no">{`${bag.finds[f]} / ${TREAT_TAKES}`}</small></button>)}</div>}
    </div>
  );
}
type Load = { pal: string; pack: string; charm: string };
type P = { bag: Bag; stats: Stats; mini: Mini; kit: Kit; act: Do; to: string; load: Load; set(l: Partial<Load>): void; paint(): void; dress(): void };
/** What he's taking: who's riding, what's on his back, what's in his pocket and what he's got on. Tap one to change it. */
export function Loadout({ bag, stats, mini, kit, act, to, load, set, paint, dress }: P) {
  const [open, setOpen] = useState<"" | "pal" | "pack" | "charm" | "suit">("");
  const [bench, setBench] = useState("");
  const { pal, pack, charm } = load;
  const crew = crewOf(bag, pal, pack, to, charm);
  const mine = CRITTERS.filter((c) => bag.critters[c.id]).sort((a, b) => (bag.kin[b.id] ?? 0) - (bag.kin[a.id] ?? 0));
  const worn = wornOf(mini);
  const fits = SUITS[to] ?? [];
  const has = fits.filter((x) => worn.includes(x)).slice(0, MOST_SUITS);
  const keeps = keepsOf(bag);
  const ready = (id: string) => mayBuild(gearLevel(bag.gear, id), bag.dust, bag.finds);
  const tile = (k: typeof open, title: string, pic: ReactNode, name: string, does: string, lv: ReactNode, dot = false) => <button className="slot2" onClick={() => { setOpen(k); sound("pop"); }}>{pic}<small>{title}</small><b>{name}</b><span>{does}</span>{lv}{dot && <i className="ready" aria-label="Ready to build up" />}</button>;
  return (
    <>
      <div className="loadout">
        {tile("pal", "Riding along", pal ? <PetPic id={pal} level={crew.kin} /> : <MiniPic mini={mini} px={160} />, pal ? critter(pal)!.name : "Just him", pal ? perkLine(pal, grown(crew.kin)) : mine.length ? "Pick somebody to go with him" : "Hatch a critter in Moon Club and it can ride in his pack", pal ? <em className="lv" translate="no">{crew.kin}</em> : null)}
        {tile("pack", "On his back", <BagPic kit={{ ...kit, pack, lv: crew.packAt }} />, item(`pack:${pack}`)!.name, packLine(pack, crew.packAt), <Notches n={crew.packAt} />, ready(`pack:${pack}`))}
        {tile("charm", "In his pocket", charm ? <img src={`/keeps/${charm}.webp`} alt="" /> : <i className="pocket"><Icon d="M5 6h14v8a7 7 0 0 1-14 0zM5 10h14" /></i>, charm ? letterFor(charm)!.keep.name : "Nothing yet", charm ? charmLine(charm, crew.charmAt) : keeps.length ? "Something somebody gave him" : "Deliver a letter and he'll be given something", charm ? <Notches n={crew.charmAt} /> : null, Boolean(charm) && ready(`keep:${charm}`))}
        {tile("suit", "Dressed for it", has[0] ? <Ware id={has[0]} mini={mini} kit={kit} /> : <Ware id={fits.find((x) => owns(x, stats)) ?? fits[0]} mini={mini} kit={kit} />, `${has.length} of ${MOST_SUITS}`, has.length ? `Things go right ${Math.round(has.length * SUIT * 100)}% more often` : "Some things he can wear help out there", null)}
      </div>
      {open === "pal" && <Sheet title="Who's riding along?" close={() => setOpen("")}>
        <Rows up={() => undefined} rows={[{ id: "", pic: <MiniPic mini={mini} px={160} />, name: "Just him", does: "He's fine. He'll talk to himself.", on: !pal, take: () => { set({ pal: "" }); speak("yes"); } }, ...mine.map((c) => { const l = kinOf(bag.kin[c.id] ?? 0).level; return { id: c.id, pic: <PetPic id={c.id} level={l} />, name: c.name, does: <><span>{TALES[c.id].job}</span><br /><span>{perkLine(c.id, grown(l))}</span></>, on: pal === c.id, take: () => { set({ pal: c.id }); speak("happy"); }, badge: l }; })]} />
        {!mine.length && <p className="fine">Hatch a critter in Moon Club and it can ride in his pack.</p>}
        {pal && <Treat id={pal} bag={bag} act={act} key={pal} />}
      </Sheet>}
      {open === "pack" && <Sheet title="Which pack?" close={() => setOpen("")}>
        <Rows up={setBench} rows={inSlot("pack").filter((g) => owns(g.id, stats)).map((g) => { const k = g.id.split(":")[1]; const l = gearLevel(bag.gear, g.id); return { id: k, pic: <BagPic kit={{ ...kit, pack: k, lv: l }} />, name: g.name, does: packLine(k, l), on: pack === k, take: () => { set({ pack: k }); sound("flump"); setTimeout(() => speak("yes"), 180); }, lv: l, gear: g.id, ready: ready(g.id) }; })} />
        <Finds bag={bag} /><p className="fine">What he finds on the road builds these up, to level 5. Every level does more, and you can see it.</p>
        <button className="b sec wide-b" onClick={paint}>Paint it, or get another</button>
      </Sheet>}
      {open === "charm" && <Sheet title="What's in his pocket?" close={() => setOpen("")}>
        <Rows up={setBench} rows={[...(keeps.length ? [{ id: "", pic: <i className="pocket"><Icon d="M5 6h14v8a7 7 0 0 1-14 0zM5 10h14" /></i>, name: "Nothing", does: "Empty pocket. He keeps checking.", on: !charm, take: () => { set({ charm: "" }); sound("latch"); } }] : []), ...keeps.map((k) => { const l = gearLevel(bag.gear, `keep:${k}`); return { id: k, pic: <img src={`/keeps/${k}.webp`} alt="" loading="lazy" />, name: letterFor(k)!.keep.name, does: charmLine(k, l), on: charm === k, take: () => { set({ charm: k }); speak("love"); }, lv: l, gear: `keep:${k}`, ready: ready(`keep:${k}`) }; })]} />
        <p className="fine">{keeps.length ? `${keeps.length} of 24. Everybody he brings a letter to gives him something, and one at a time can go along in his pocket.` : "Everybody he brings a letter to gives him something. Each one helps in its own way, and one at a time can go along in his pocket."}</p>
        <Finds bag={bag} />
      </Sheet>}
      {open === "suit" && <Sheet title="Dressed for it" close={() => setOpen("")}>
        <p>{`These suit where he's going. Each one he's got on makes things go right ${Math.round(SUIT * 100)}% more often out there, up to ${MOST_SUITS} of them.`}</p>
        <ul className="gearrows wear">{fits.map((x) => { const on = worn.includes(x); const have = owns(x, stats); return <li key={x} className={on ? "on" : undefined}><div><Ware id={x} mini={mini} kit={kit} /><span><b>{item(x)?.name}</b><small>{on ? "He's got it on" : have ? "In his wardrobe" : toGet(item(x)!, stats).how}</small></span></div></li>; })}</ul>
        <button className="b sec wide-b" onClick={dress}>Dress him up</button>
      </Sheet>}
      {bench && <Bench id={bench} bag={bag} kit={kit} act={act} close={() => setBench("")} />}
    </>
  );
}
