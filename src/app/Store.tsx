import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DOORS, stock, wayTo, type DoorId, type Part } from "../lib/home/aisles";
import { EGG_PRICE, type Act, type Gave } from "../lib/home/bag";
import { GROWS } from "../lib/home/garden";
import { GOODS, item, toGet, type Item, type Slot } from "../lib/home/goods";
import { handful, inReach, nearly, WINDOW } from "../lib/home/shop";
import type { Pane } from "../scene/window.js";
import { Icon, MiniPic, num, Pick, Sheet } from "./bits";
import { arm, poke, sound, speak } from "./chirps";
import { Lever } from "./fields";
import { GardenShelf } from "./Garden";
import { tr } from "./lang";
import { useSpot } from "./spot";
import { DustPill, RIBBON, TryOn, useTill, Ware, type Counter, type Till } from "./TryOn";
import { Art } from "./wares";
import { Bar } from "./Win";

/** Everything there is to get, in one place. Other screens only ever show what's already theirs. */
export type Shop = Till & { act(a: Act): Promise<Gave | null>; /** Whether what they're saving for is on the Home Screen, and putting it there. */ pinned: boolean; pin(on: boolean): void };
type Room = "front" | "try" | "garden" | "reach";
/** Which page they're on, and what they were looking at on it. It's kept in the browser's own history, so Back and a swipe from the edge work the way they do everywhere else. */
type Spot = { room: Room; at?: string };
const ROOMS: Room[] = ["front", "try", "garden", "reach"];
const spotNow = (): Spot => { const s = (history.state as { shop?: Spot } | null)?.shop; return s && ROOMS.includes(s.room) && (s.room !== "try" || wayTo(String(s.at))) ? s : { room: "front" }; };
const deepNow = () => Number((history.state as { deep?: number } | null)?.deep ?? 0);

// ---- the window ----
/** Georgie in the window, wearing today's pick or standing next to it. */
function Glass({ t, id }: { t: Till; id: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  const pane = useRef<Pane | null>(null);
  const [state, setState] = useState<"" | "on" | "flat">("");
  const { mini, kit, home } = t.look;
  const wears = JSON.stringify([mini, kit, home.siding, home.roof]);
  useEffect(() => {
    let dead = false;
    const el = c.current!;
    arm();
    void import("../scene/window.js").then((m) => (dead ? null : m.makeWindow(el, { mini, kit, home, id, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, tapped: () => poke().move, pad: () => { const s = getComputedStyle(el); return [parseFloat(s.scrollPaddingTop) || 0, parseFloat(s.scrollPaddingBottom) || 0]; } }))).then((p) => { if (dead) return p?.dispose(); if (p) { pane.current = p; setState("on"); } }).catch((e: unknown) => { console.error("[window]", e); if (!dead) setState("flat"); });
    return () => { dead = true; pane.current?.dispose(); pane.current = null; };
  }, [wears, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { pane.current?.setStill(t.still); }, [t.still, state]);
  return state === "flat" ? <div className="mkflat"><MiniPic mini={mini} kind="full" px={420} />{item(id) && <Art g={item(id)!} who={t} />}</div> : <canvas ref={c} className={state} role="img" aria-label="Georgie in the shop window. Drag to turn him, or tap him." />;
}
/** What's on the shelves behind him. Real things, and a different few every day. */
function useStock(till: Counter): Item[][] {
  return useMemo(() => {
    const rest = WINDOW.filter((g) => g.id !== till.pick.id);
    const some = (slots: Slot[], n: number) => { const mine = rest.filter((g) => slots.includes(g.slot)); const fresh = mine.filter((g) => !till.yours(g.id)); return handful(fresh.length >= n ? fresh : mine, till.day, n); };
    return [some(["hat", "back", "top", "pack"], 4), some(["prop", "wheel", "furn"], 4)];
  }, [till]);
}
function Shopfront({ t, till, open }: { t: Shop; till: Counter; open(id: string): void }) {
  const { pick } = till;
  const [top, low] = useStock(till);
  const [full, now] = [pick.need.dust!, till.price(pick)!];
  const row = (list: Item[], name: string) => <div className={`mkshelf ${name}`}>{list.map((g) => <button key={g.id} type="button" aria-label={tr(g.name)} onClick={() => open(g.id)}><Art g={g} who={t} /></button>)}</div>;
  return (
    <section className="mkwindow" aria-label="Today's pick">
      <div className="mkback">{row(top, "mktop")}{row(low, "mklow")}</div>
      <Glass t={t} id={pick.id} />
      <div className="mkawn" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
      <div className="mkbulbs" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
      <button type="button" className="mkpaper" onClick={() => open(pick.id)}>
        <small>Today's pick</small><b>{pick.name}</b>
        {till.yours(pick.id) ? <em>Yours</em> : <span><img src="/icons/dust.webp" alt="Moon Dust" /><strong translate="no">{now}</strong>{now !== full && <s translate="no">{full}</s>}</span>}
      </button>
      <i className="mksill" aria-hidden="true" />
    </section>
  );
}

// ---- saving up ----
/** How they're getting on with it: dust for the ones dust buys, and whatever it takes for the rest. */
export function savingUp(g: Item, till: Till2) {
  const cost = till.price(g);
  if (cost === undefined) { const w = toGet(g, till.seen); return { done: w.done, line: w.how, there: false }; }
  const have = Math.min(till.dust, cost);
  return { done: have / cost, line: `${num(have)} of ${num(cost)}`, there: have >= cost };
}
type Till2 = Pick<Counter, "price" | "seen"> & { dust: number };
function Goal({ t, till, open }: { t: Shop; till: Counter; open(id: string): void }) {
  const g = item(t.home.settings.goal);
  if (!g || till.yours(g.id)) return <p className="mkgoal mkblank"><i><Icon d={RIBBON} /></i><span><b>Saving up for something?</b><small>Tap the ribbon on anything, and it'll wait for you here.</small></span></p>;
  const s = savingUp(g, { ...till, dust: t.bag.dust });
  return (
    <button type="button" className={`mkgoal${s.there ? " mkready" : ""}`} onClick={() => open(g.id)}>
      <i><Art g={g} who={t} /></i>
      <span><b>{`${tr(g.need.dust === undefined ? "Working on" : "Saving for")}: ${tr(g.name)}`}</b><u><u style={{ width: `${Math.max(3, s.done * 100)}%` }} /></u><small>{s.there ? "You've got enough. It's all yours." : s.line}</small></span>
    </button>
  );
}
/** What the ribbon does. One thing at a time, and it can sit on the Home Screen as well. */
function Saving({ id, t, till, close }: { id: string; t: Shop; till: Counter; close(): void }) {
  const g = item(id)!;
  const on = t.home.settings.goal === id;
  const was = !on && item(t.home.settings.goal);
  const s = savingUp(g, { ...till, dust: t.bag.dust });
  return (
    <Sheet title={g.need.dust === undefined ? "Something to work on" : "Saving up"} className="mksaving" close={close}>
      <div className="mkbig"><Art g={g} who={t} /></div>
      <h3>{g.name}</h3>
      <i className="meter"><u style={{ width: `${Math.max(3, s.done * 100)}%` }} /></i>
      <p className="fine">{s.there ? "You've got enough for this already." : s.line}</p>
      {on ? <>
        <Lever on={t.pinned} flip={t.pin}><b>Show it on my Home Screen</b><small>A card that fills up as you go</small></Lever>
        <button type="button" className="b sec wide-b" onClick={() => { t.save(""); close(); }}>Stop saving for it</button>
      </> : <>
        {was && !till.yours(was.id) && <p className="fine">{`This takes the place of: ${tr(was.name)}`}</p>}
        <button type="button" className="b pri" onClick={() => { t.save(id); sound("latch"); }}>{g.need.dust === undefined ? "Keep an eye on this one" : "Save up for this"}</button>
      </>}
    </Sheet>
  );
}
function EggSheet({ t, close }: { t: Shop; close(): void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const { bag } = t;
  const get = async () => { setBusy(true); const g = await t.act({ do: "egg" }); setBusy(false); if (g) { sound("bought"); setNote("One egg, still warm. It's in your nest in Moon Club."); } else setNote("That didn't go through. No dust was taken. Try again in a moment."); };
  return (
    <Sheet title="Moon Critter egg" className="mksaving" close={close}>
      <div className="mkbig"><img src="/icons/egg.webp" alt="" /></div>
      <p className="fine" role="status">{note || (bag.eggs === 1 ? "There's one waiting in your nest." : bag.eggs ? `${num(bag.eggs)} eggs are waiting in your nest.` : "One critter, and nobody knows which.")}</p>
      <button type="button" className="b pri" disabled={busy || bag.dust < EGG_PRICE} onClick={() => void get()}>{bag.dust < EGG_PRICE ? `${EGG_PRICE - bag.dust} more dust` : `Get one for ${EGG_PRICE}`}</button>
      <p className="fine">Five of these melt into a Moon Egg, and that's the only place a legendary comes from.</p>
      {bag.eggs > 0 && <button type="button" className="b sec wide-b" onClick={() => t.go("club")}>Go and hatch</button>}
    </Sheet>
  );
}

// ---- the pages ----
function Front({ t, till, open, enter, back, onHome, onHelp }: { t: Shop; till: Counter; open(id: string): void; enter(s: Spot): void; back?: () => void; onHome(): void; onHelp(): void }) {
  const { bag } = t;
  const [egg, setEgg] = useState(false);
  const reach = useMemo(() => inReach(bag.dust, till.day, till.seen, bag.picked), [bag.dust, till]); // eslint-disable-line react-hooks/exhaustive-deps
  // Just short of everything still gets to look at something: the first few they could save up for.
  const near = useMemo(() => (reach.length ? handful(reach, till.day) : handful(GOODS.filter((g) => (g.need.dust ?? 99) <= 60 && !till.yours(g.id)), till.day, 6)), [reach, till]);
  const next = useMemo(() => nearly(till.seen), [till]);
  const { mini, home } = t.look;
  const pics: Record<DoorId, string> = { georgie: "", house: `/house/house-${home.house}.webp`, yard: "/icons/play.webp", you: "/icons/cards.webp" };
  useSpot("store");
  return (
    <div className="mkfront">
      <Bar app="store" title="Store" quiet onHome={onHome} onBack={back} onHelp={onHelp} extra={<DustPill bag={bag} earn={t.earn} />} />
      <div className="mkscroll">
        <Shopfront t={t} till={till} open={open} />
        <div className="mkcounter">
          <Goal t={t} till={till} open={open} />
          <h3>{reach.length || bag.dust >= EGG_PRICE ? "You can get these now" : "Not far off"}{reach.length > 0 && <button type="button" className="link" onClick={() => enter({ room: "reach" })}>See all</button>}{!reach.length && <button type="button" className="link" onClick={t.earn}>Get more</button>}</h3>
          <div className="mkrow">
            {bag.dust >= EGG_PRICE && <button type="button" className="mkware" onClick={() => setEgg(true)}><span><img className="warepic" src="/icons/egg.webp" alt="" /></span><b>Critter egg</b><small className="mkcost"><img src="/icons/dust.webp" alt="Moon Dust" /><span translate="no">{EGG_PRICE}</span></small></button>}
            {near.map((g) => <Ware key={g.id} g={g} who={t} t={till} tap={() => open(g.id)} />)}
          </div>
          {next && <button type="button" className="mkgoal mknear" onClick={() => open(next.g.id)}><i><Art g={next.g} who={t} /></i><span><b>{`${tr("Nearly yours")}: ${tr(next.g.name)}`}</b><u><u style={{ width: `${next.done * 100}%` }} /></u><small>{next.how}</small></span></button>}
          <p className="fine">{t.stats.owner ? "You're the owner, so everything's yours already. These are the prices everybody else sees." : "Nothing here costs real money. What dust can't buy, you earn, and it says how."}</p>
        </div>
      </div>
      <nav className="hqdoors mkdoors" aria-label="Store">{DOORS.map((d) => <button key={d.id} type="button" onClick={() => enter({ room: "try", at: d.id === "georgie" ? "hat" : d.id === "house" ? "house" : d.id === "yard" ? "prop" : "panel" })}><span>{d.id === "georgie" ? <MiniPic mini={{ ...mini, aura: "none", back: "none" }} px={176} /> : <img src={pics[d.id]} alt="" />}</span>{d.name}</button>)}</nav>
      {egg && <EggSheet t={t} close={() => setEgg(false)} />}
    </div>
  );
}
/** Everything they've got the dust for, a door at a time. */
function Reach({ t, till, open }: { t: Shop; till: Counter; open(id: string): void }) {
  const list = useMemo(() => inReach(t.bag.dust, till.day, till.seen, t.bag.picked), [t.bag, till]);
  // A kind at a time, because a door and a window can both be called Arched.
  const by = useMemo(() => { const can = new Set(list); return Object.fromEntries(DOORS.map((d) => [d.id, d.parts.map((p) => ({ p, its: stock(p).filter((g) => can.has(g)).sort((a, b) => a.need.dust! - b.need.dust!) })).filter((x) => x.its.length)])) as Record<DoorId, { p: Part; its: Item[] }[]>; }, [list]);
  const [door, setDoor] = useState<DoorId>(() => DOORS.find((d) => by[d.id].length)?.id ?? "georgie");
  return (
    <>
      <Pick label="Which part of the Store" value={door} options={DOORS.map((d) => [d.id, d.name])} onPick={setDoor} />
      {by[door].length ? <div key={door}>{by[door].map(({ p, its }) => <section key={p.id} className="mkkind"><h3 className="mkwith">{p.name}</h3><div className="mkwares">{its.map((g) => <Ware key={g.id} g={g} who={t} t={till} tap={() => open(g.id)} />)}</div></section>)}</div> : <div className="mknone"><p>Nothing on this shelf for what you've got right now.</p><button type="button" className="b sec" onClick={t.earn}>Ways to get dust</button></div>}
    </>
  );
}
function Inside({ title, up, onHome, onHelp, t, children }: { title: string; up(): void; onHome(): void; onHelp(): void; t: Shop; children: ReactNode }) {
  return <><Bar app="store" title={title} up={up} onHome={onHome} onHelp={onHelp} extra={<DustPill bag={t.bag} earn={t.earn} />} /><div className="page-in mkinside"><div className="col">{children}</div></div></>;
}
type P = Shop & { onHome(): void; back?: () => void; onHelp(): void };
export function StorePage({ onHome, back, onHelp, ...t }: P) {
  const [spot, setSpot] = useState<Spot>(spotNow);
  const [way, setWay] = useState<"" | "in" | "out">("");
  const [saving, setSaving] = useState("");
  const till = useTill(t);
  const deep = useRef(deepNow());
  useEffect(() => {
    const on = () => { const d = deepNow(); setWay(d < deep.current ? "out" : "in"); deep.current = d; setSpot(spotNow()); };
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  const enter = (s: Spot) => { deep.current = deepNow() + 1; history.pushState({ deep: deep.current, shop: s }, "", "#store"); setWay("in"); setSpot(s); sound("page"); };
  /** Opened straight onto a page from somewhere else, so there's no front page behind it to go back to. */
  const up = () => { if (deepNow() > 0) history.back(); else { history.replaceState({ deep: 0 }, "", "#store"); setWay("out"); setSpot({ room: "front" }); } };
  const open = (id: string) => { enter({ room: "try", at: id }); if (wayTo(id)?.door.id === "georgie") speak("wow"); };
  const moved = (at: string) => history.replaceState({ ...(history.state as object), shop: { room: "try", at } }, "");
  const slide = way ? ` hq${way}` : "";
  const bars = { up, onHome, onHelp };
  return (
    <div className={`hqroom mkroom${slide}`} key={`${spot.room}${deep.current}`}>
      {spot.room === "try" ? <TryOn t={t} at={spot.at!} {...bars} onSaving={setSaving} moved={moved} garden={() => enter({ room: "garden" })} />
        : spot.room === "garden" ? <Inside title="Garden" t={t} {...bars}><GardenAt t={t} /></Inside>
        : spot.room === "reach" ? <Inside title="You can get these now" t={t} {...bars}><Reach t={t} till={till} open={open} /></Inside>
        : <Front t={t} till={till} open={open} enter={enter} back={back} onHome={onHome} onHelp={onHelp} />}
      {saving && <Saving id={saving} t={t} till={till} close={() => setSaving("")} />}
    </div>
  );
}
function GardenAt({ t }: { t: Shop }) {
  useSpot("store");
  const n = Object.keys(t.bag.garden.book).length;
  return <>{n > 0 && <p className="fine">{`${n} of ${GROWS.length} grown so far.`}</p>}<GardenShelf bag={t.bag} act={t.act} owner={t.stats.owner} earn={t.earn} go={t.go} /></>;
}
/** The same page, over the top of something they're in the middle of, open at one shelf. What they pick is handed straight back. */
export function StoreSheet({ at, use, close, onHelp, ...t }: Shop & { at: Slot; use?(id: string): void; close(): void; onHelp(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState("");
  const till = useTill(t);
  useEffect(() => { box.current?.showModal(); }, []);
  const leave = (f: () => void) => { close(); f(); };
  const shut = () => box.current?.close();
  return (
    <dialog ref={box} className="mksheet" aria-label="Store" onClose={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) close(); }}>
      <section className="win" data-app="store"><div className="hqroom mkroom"><TryOn t={{ ...t, go: (p) => leave(() => t.go(p)), earn: () => leave(t.earn) }} at={at} up={shut} onHome={() => leave(() => t.go("home"))} onHelp={onHelp} onSaving={setSaving} use={use && ((id) => leave(() => use(id)))} /></div></section>
      {saving && <Saving id={saving} t={t} till={till} close={() => setSaving("")} />}
    </dialog>
  );
}
