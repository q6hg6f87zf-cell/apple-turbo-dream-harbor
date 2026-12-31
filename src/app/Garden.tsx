import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { dayOf, type Act, type Bag, type Gave } from "../lib/home/bag";
import { glowOf } from "../lib/home/dust";
import { dailyMost, dryBeds, flower, FLOWERS, FIRST_SEEDS, GIVES, givesFor, GROVE, GROWS, HOUR, isGrove, isTree, lookAt, MEALS, MOONRISE, MOST_SPOTS, NEAR, parched, PLACES, PLOT, spotCost, SPOTS, TREE_DUST, TREE_SPOTS, TREES, VASE, type Haul, type Kind, type Look as Bed, type Shown } from "../lib/home/garden";
import { hourNow, PRESETS } from "../lib/home/hours";
import { LEGS } from "../lib/home/journey";
import type { Folk, Mini } from "../lib/home/shape";
import type { GardenStage, Touched } from "../scene/garden.js";
import { getClub, getFolks, onPage, oops } from "./api";
import { EYE, Face, Gazing, Icon, num, Sheet } from "./bits";
import { arm, brush, chime, evening, poke, sound, speak, wake, watering } from "./chirps";
import { tr } from "./lang";
import { CAMERA, Photo } from "./Photo";
import { roughly } from "./rough";
import { useSpot } from "./spot";

/** One flower's portrait, or the whole plant's. scripts/flower-pics.js takes them. */
export const Bloom = ({ id, kind = "bloom" }: { id: string; kind?: "bloom" | "plant" | "fruit" }) => <img className="bloom" src={`/flowers/${id}${kind === "bloom" ? "" : `-${kind}`}.webp`} alt="" loading="lazy" draggable={false} />;
const legOf = (n: number) => LEGS.find((l) => l.n === n)!;
/** What somebody sees before they've got one: the same garden, a year on. */
const SOMEDAY = ["peony", "iris", "moonflower", "lily", "daisy", "bramble", "tulip", "orchid", "comet", "blackdahlia", "hydrangea", "strawberry", "sunflower", "foxglove", "raspberry", "blueberry", "peony", "iris"];
const GROVEDAY = ["cherry", "maple", "wisteria", "orange", "magnolia", "apple", "lemon", "moon"];
const bloomed = (k: string, i: number): Bed => ({ k, s: i + 3, age: 1, bloom: true, wet: true, ready: false, left: 0, dry: 0 });
/** Which side of the gate a place is on. */
const sideOf = (i: number): 0 | 1 => (i < NEAR ? 0 : 1);
/** Everything that's sold, on three shelves. */
const SHELVES = [{ name: "Trees", list: TREES }, { name: "Berries", list: FLOWERS.filter((f) => f.fruit) }, { name: "Flowers", list: FLOWERS.filter((f) => !f.fruit) }];
const GATE = "M4 21V11a8 8 0 0 1 16 0v10M8.500 21v-9.500a3.500 3.500 0 0 1 7 0V21M2.500 21h19";
const TREE_ICON = "M12 21v-7M12 17l3-2.500M12 14c-4.500 0-7.500-2-7.500-5 0-2 1.500-3.500 3.200-3.700C8.300 3.500 10 2.500 12 2.500s3.700 1 4.300 2.800C18 5.500 19.500 7 19.500 9c0 3-3 5-7.500 5z";

const TIMES = [{ id: "now", name: "Now", hour: null as number | null }, ...PRESETS];
/** A thing that only wants a sun or a moon on it. */
const sunny = (h: number) => h > 6.5 && h < 19;

type SceneProps = { mini: Mini; glow: number; beds: (Bed | null)[]; trees: (Bed | null)[]; vase: string[]; mine: boolean; stage: { current: GardenStage | null }; onTouch(w: Touched, i?: number): void; onWet?(i: number): void; onReady?(): void; label: string; children?: ReactNode };
const rough = roughly("garden");
/** The garden, in 3D. Phones take the graphics back when they're short of room, so it knows how to be planted again. */
function Scene({ mini, glow, beds, trees, vase, mine, stage, onTouch, onWet, onReady, label, children }: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [state, setState] = useState<"" | "ready" | "flat">("");
  const [round, setRound] = useState(0);
  const now = useRef({ beds, trees, vase, mine, onTouch, onWet, onReady });
  now.current = { beds, trees, vase, mine, onTouch, onWet, onReady };
  useEffect(() => {
    let dead = false;
    rough.start();
    arm();
    void import("../scene/garden.js").then((m) => m.makeGarden(canvas.current!, {
      look: JSON.parse(JSON.stringify(mini)) as Mini, glow, mine, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, easy: round > 0 || rough.is(),
      touched: (w, i) => now.current.onTouch(w, i), wet: (i) => now.current.onWet?.(i),
      lost: () => { oops("garden", "The phone took the graphics back."); if (dead) return; rough.on(); if (round < 3) { setState(""); setTimeout(() => !dead && setRound(round + 1), 400); } else setState("flat"); },
    })).then(async (g) => {
      if (dead) return g.dispose();
      stage.current = g;
      if (/^(localhost|127\.)/.test(location.hostname)) (window as unknown as { garden?: GardenStage }).garden = g;
      g.set({ beds: now.current.beds, trees: now.current.trees, vase: now.current.vase, mine: now.current.mine });
      // A bit at a time, so the page still answers while the phone gets it all ready.
      if (!(await g.open({ stop: () => dead, step: (k) => { if (bar.current) bar.current.style.transform = `scaleX(${k.toFixed(3)})`; } })) || dead) return;
      setState("ready");
      setTimeout(rough.done, 4000);
      now.current.onReady?.();
    }).catch((e: unknown) => { console.error("[garden]", e); if (!dead) { oops("garden", e); setState("flat"); } });
    return () => { dead = true; rough.done(); stage.current?.dispose(); stage.current = null; };
    // Once, unless the phone drops it.
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = JSON.stringify([beds, trees, vase]);
  useEffect(() => { stage.current?.set({ beds, trees, vase, mine }); }, [all, mine, state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.glow(glow); }, [glow, state, stage]);
  useEffect(() => { if (state !== "ready") return; evening(true, !sunny(hourNow())); return () => evening(false); }, [state]);
  return (
    <div className={`plotview${state === "ready" ? " in" : ""}`} onPointerDown={wake}>
      {state !== "flat" && <canvas key={round} ref={canvas} role="img" aria-label={label} />}
      {state === "" && <p className="wait" role="status">Opening the gate.<span className="opening"><i ref={bar} /></span></p>}
      {state === "flat" && <p className="wait">This device can't draw the garden, partner. Everything in it's safe, and still growing.</p>}
      {children}
    </div>
  );
}

/** What's up while the phone builds the other side, the first time through. Most phones are across before it shows. */
function useCrossing() {
  const bar = useRef<HTMLElement>(null);
  return { step: (k: number) => { if (bar.current) bar.current.style.transform = `scaleX(${k.toFixed(3)})`; }, sign: <p className="wait crossing" role="status">Opening the gate.<span className="opening"><i ref={bar} /></span></p> };
}
/** How much of the picture the cards are sitting on: top, bottom, right. Sideways phones and computers have them down the right. */
const covered = (f: HTMLElement): [number, number, number] => { const side = innerHeight < 480 || (innerWidth > 900 && Boolean(f.querySelector(".gcard"))); return side ? [0, 16, Math.min(f.offsetWidth, innerWidth * 0.5)] : [innerWidth > 900 ? 0 : 46, Math.max(70, f.offsetHeight - 26), 0]; };
/** "9 hours", "2 days". */
const long = (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 36 ? (Math.round(h) === 1 ? "1 hour" : `${Math.round(h)} hours`) : `${Math.round(h / 24)} days`);
const step = (l: Bed) => (l.bloom ? "In flower" : l.age < 0.04 ? "Just planted" : l.age < 0.3 ? (isTree(l.k) ? "A sapling" : "Sprouting") : l.age < 0.62 ? "Growing" : "In bud");
function growing(l: Bed, k: Kind, now: number) {
  const dryIn = (l.dry - now) / HOUR;
  if (!l.wet) return l.bloom ? "It's dry, so it's not up to much. A drop of water and it's right back." : "It's dry, so it's waiting for you. Water it and it carries on from where it was.";
  if (l.bloom) return l.ready ? (k.gives === 1 ? "There's 1 Moon Dust in it." : `There's ${k.gives} Moon Dust in it.`) : `Gathered today. There's more tomorrow, and it's got water for ${long(dryIn)}.`;
  return dryIn >= l.left ? `Flowers in ${long(l.left)}.` : `Flowers in ${long(l.left)}, and it's got water for ${long(dryIn)}.`;
}

const BITE = "M12 7c-3-2.500-7.500-1-7.500 4 0 5 3 9 5.500 9 1 0 1.300-.5 2-.5s1 .5 2 .5c2.500 0 5.500-4 5.500-9 0-5-4.500-6.500-7.500-4zM12 7c0-2 1-4 3.500-4.500";
/** What eating one does for him. */
const fed = (k: Kind) => `${k.fruit!.name}: keeps Georgie going ${long(k.fruit!.hours)}`;
/** Packets on a shelf. The same ones in the Store and in the garden. */
export function Packets({ bag, act, owner = false, earn }: { bag: Bag; act(a: Act): Promise<Gave | null>; owner?: boolean; earn(): void }) {
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const g = bag.garden;
  const k = flower(open);
  const buy = async (id: string, n: number) => { setBusy(true); setNote(""); const got = await act({ do: "garden", act: { do: "packet", k: id, n } }); setBusy(false); if (got) sound("bought"); setNote(got ? (isTree(id) ? (n > 1 ? "Three saplings, in your pocket." : "One sapling, in your pocket.") : n > 1 ? "Three packets, in your pocket." : "One packet, in your pocket.") : "That didn't go through. No dust was taken."); };
  return (
    <>
      {SHELVES.map(({ name, list }) => <section key={name} className="seedshelf"><h3>{name}</h3>
        <div className="racks wares packets">
          {list.map((f) => { const have = g.seeds[f.id] ?? 0; return (
            <button key={f.id} type="button" onClick={() => { setNote(""); setOpen(f.id); }} style={{ "--tint": f.tint } as object}>
              <span className="packet"><Bloom id={f.id} />{have > 0 && <em aria-label={`You have ${have}`}>{have}</em>}</span><b>{f.name}</b>
              {f.dust !== undefined ? <small className={!owner && bag.dust < f.dust ? "tag dear3" : "tag"}><img src="/icons/dust.webp" alt="Moon Dust" /><span translate="no">{f.dust}</span></small> : <small>{f.leg ? "From a trip" : "It finds you"}</small>}
            </button>
          ); })}
        </div>
      </section>)}
      {k && <Sheet title={tr(k.name)} className="ware seedy" close={() => setOpen("")}>
        <div className="seedshow" style={{ "--tint": k.tint } as object}><Bloom id={k.id} kind="plant" /></div>
        <p>{k.about}</p>
        <ul className="gfacts">
          <li><Icon d="M12 3l2.200 5.300 5.800.5-4.400 3.800 1.300 5.600L12 15.200l-4.900 3 1.300-5.600L4 8.800l5.800-.5z" /><span>{k.does}</span></li>
          <li><Icon d="M12 7v5l3.500 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" /><span>{`${long(k.hours)} of growing, while it's watered`}</span></li>
          {isTree(k.id) && <li><Icon d={TREE_ICON} /><span>{`It goes through the moon gate, in the orchard. It only wants water every three days, and while it's out the whole garden can give ${TREE_DUST} more Moon Dust a day.`}</span></li>}
          {k.fruit && !isTree(k.id) && <li><Icon d={BITE} /><span>{fed(k)}</span></li>}
          <li>{k.night ? <Icon d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z" /> : <Icon d="M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19" />}<span>{k.night ? "Opens after dark" : "Open all day, half shut at night"}</span></li>
        </ul>
        {k.dust === undefined ? <p className="fine">{k.leg ? `You can't buy this one. Georgie brings the seed home from trips in "${tr(legOf(k.leg).name)}", and always when you finish that chapter.` : `You can't buy this one. Once ${MOONRISE} other trees have flowered here, there's a sapling by the water.`}</p>
          : <>
            <p className="fine" role="status">{note || (owner ? "You're the owner, so seeds are on the house." : bag.dust < k.dust ? `It's ${k.dust} Moon Dust, and you have ${num(bag.dust)}.` : `You have ${num(bag.dust)} Moon Dust.`)}</p>
            {!owner && bag.dust < k.dust ? <button type="button" className="b sec" onClick={earn}>Ways to get dust</button> : <div className="row2"><button type="button" className="b pri" disabled={busy} onClick={() => void buy(k.id, 1)}>{owner ? (isTree(k.id) ? "Take a sapling" : "Take a packet") : `Get one for ${k.dust}`}</button><button type="button" className="b sec" disabled={busy || (!owner && bag.dust < k.dust * 3)} onClick={() => void buy(k.id, 3)}>{owner ? "Take three" : `Three for ${k.dust * 3}`}</button></div>}
          </>}
      </Sheet>}
    </>
  );
}
/** The Garden shelf in the Store: the plot, room for more, and every seed there is. */
export function GardenShelf({ bag, act, owner, earn, go }: { bag: Bag; act(a: Act): Promise<Gave | null>; owner: boolean; earn(): void; go(p: string): void }) {
  const [busy, setBusy] = useState(false);
  const g = bag.garden;
  const cost = g.own ? spotCost(g.spots) : PLOT;
  const full = g.own && g.spots >= MOST_SPOTS;
  const short = !owner && bag.dust < cost;
  const get = async () => { setBusy(true); const r = await act({ do: "garden", act: { do: g.own ? "spot" : "plot" } }); setBusy(false); if (r) sound("bought"); };
  return (
    <>
      <section className="plotcard">
        <img src="/camp/garden.webp" alt="" />
        <div><h3>{!g.own ? "A garden of your own" : full ? "Your garden's all dug" : "Room for one more"}</h3>
          <p>{!g.own ? `The old moon garden, ${SPOTS} beds and three packets of seeds to start you off.` : full ? "Nine beds in the garden, nine by the river, and the orchard." : g.spots === NEAR - 1 ? "The last one's the urn in the moon gate. Whatever's in it gets the best seat in the house." : g.spots >= NEAR ? `You've got ${g.spots} beds out of ${MOST_SPOTS}. The next one's through the moon gate, by the river.` : `You've got ${g.spots} beds out of ${MOST_SPOTS}.`}</p>
          <div className="row2">{!full && <button type="button" className="b pri" disabled={busy || short} onClick={() => void get()}>{owner ? (g.own ? "Dig another bed" : "Take the plot") : short ? `${cost - bag.dust} more dust` : g.own ? `Dig another for ${cost}` : `Get it for ${cost}`}</button>}{short && !full ? <button type="button" className="b sec" onClick={earn}>Ways to get dust</button> : g.own && <button type="button" className="b sec" onClick={() => go("garden")}>Go to my garden</button>}</div>
        </div>
      </section>
      <Packets bag={bag} act={act} owner={owner} earn={earn} />
    </>
  );
}

/** Everything that's ever flowered here, and what's still to come. */
function Book({ bag, close }: { bag: Bag; close(): void }) {
  const g = bag.garden;
  const n = Object.keys(g.book).length;
  return (
    <Sheet title="Garden book" className="flowerbook" close={close}>
      <p className="fine">{n === GROWS.length ? "Every one there is. That's a real gardener's book." : `${n} of ${GROWS.length} grown so far.`}</p>
      <ul>{GROWS.map((f) => { const day = g.book[f.id]; return (
        <li key={f.id} className={day ? "" : "yet"} style={{ "--tint": f.tint } as object}><span><Bloom id={f.id} /></span><div><b>{f.name}</b><p>{day ? f.about : f.leg ? `The seed's somewhere out in "${tr(legOf(f.leg).name)}".` : f.id === "moon" ? `It turns up by itself, once ${MOONRISE} other trees have flowered.` : isTree(f.id) ? "Not grown yet. The saplings are in the Store." : "Not grown yet. The seeds are in the Store."}</p><small>{f.does}</small></div></li>
      ); })}</ul>
    </Sheet>
  );
}
/** Who's it for? */
function GiveTo({ k, act, done, close }: { k: string; act(who: string): Promise<string>; done(name: string): void; close(): void }) {
  const [folks, setFolks] = useState<Folk[] | null>(null);
  const [find, setFind] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { let old = false; const t = setTimeout(() => void getFolks(find).then((f) => !old && setFolks((f ?? []).filter((x) => x.username !== "tyrone"))), find ? 250 : 0); return () => { old = true; clearTimeout(t); }; }, [find]);
  return (
    <Sheet title="Who's it for?" className="giveto" busy={Boolean(busy)} close={close}>
      <div className="giving"><Bloom id={k} /><input value={find} onChange={(e: { target: { value: string } }) => setFind(e.target.value)} placeholder="Find somebody" aria-label="Find somebody" autoComplete="off" /></div>
      {note && <p className="trouble" role="alert">{note}</p>}
      {!folks ? <p className="soft" role="status">Looking.</p> : <ul>{folks.map((f) => <li key={f.username}><button type="button" disabled={Boolean(busy)} onClick={async () => { setBusy(f.username); setNote(""); const e = await act(f.username); setBusy(""); if (e) setNote(e); else done(f.name); }}><Face u={f.username} face={f.face} mini={f.mini} /><span><b translate="no">{f.name}</b><small translate="no">@{f.username}</small></span></button></li>)}</ul>}
      {folks && !folks.length && <p className="soft">Nobody by that name.</p>}
    </Sheet>
  );
}
const WHY: Record<string, string> = { already: `That's ${GIVES} given away today. They'll like it just as much tomorrow.`, locked: "That one's gone from your basket.", nobody: "They're not around any more.", busy: "That didn't go through. Try again in a moment.", "slow down": "That's a lot of flowers. Give it an hour." };
/** What's been cut, what's in the vase, and what friends have sent. */
function Basket({ bag, act, onBag, close, flash, feed }: { bag: Bag; act(a: Act): Promise<Gave | null>; onBag(b: Bag): void; close(): void; flash(s: string): void; feed(k: string): Promise<string> }) {
  const [said, setSaid] = useState("");
  const g = bag.garden;
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const cut = GROWS.filter((f) => g.cut[f.id]);
  const fruit = GROWS.filter((f) => f.fruit && g.fruit[f.id]);
  const ate = g.ate.day === dayOf(Date.now()) ? g.ate.n : 0;
  const put = async (ks: string[]) => { setBusy(true); const r = await act({ do: "garden", act: { do: "vase", ks } }); setBusy(false); if (r) sound("rustle"); };
  const most = givesFor(g, Date.now());
  const left = most - (g.gave.day === dayOf(Date.now()) ? g.gave.n : 0);
  return (
    <Sheet title="Basket" className="basket" close={close}>
      {fruit.length > 0 && <><h3>Fruit</h3><ul className="cutrow">{fruit.map((f) => <li key={f.id} style={{ "--tint": f.tint } as object}><span><Bloom id={f.id} kind="fruit" /><em translate="no">{g.fruit[f.id]}</em></span><b>{f.fruit!.name}</b><button type="button" className="b sec" disabled={busy || ate >= MEALS} onClick={async () => { setBusy(true); setSaid(await feed(f.id)); setBusy(false); }}>Feed Georgie</button></li>)}</ul><p className="fine" role="status">{said || (ate >= MEALS ? `That's ${MEALS} today, and he's round as an orange. More tomorrow.` : "Each one keeps him going a good while, the same as Moon Dust does.")}</p></>}
      <h3>In the vase</h3>
      <div className="vaserow">{Array.from({ length: VASE }, (_, i) => { const k = g.vase[i]; const f = k && flower(k); return f ? <button key={i} type="button" disabled={busy} aria-label={`Take out: ${tr(f.name)}`} onClick={() => void put(g.vase.filter((_x, j) => j !== i))}><Bloom id={f.id} /></button> : <i key={i} />; })}</div>
      <p className="fine">{g.vase.length ? "Tap one to put it back in the basket." : "The vase by the pond's empty. Tap a flower to put it in."}</p>
      <h3>Flowers</h3>
      {cut.length ? <ul className="cutrow">{cut.map((f) => <li key={f.id} style={{ "--tint": f.tint } as object}><span><Bloom id={f.id} /><em translate="no">{g.cut[f.id]}</em></span><b>{f.name}</b><div className="row2"><button type="button" className="b sec" disabled={busy || g.vase.length >= VASE || !g.own} onClick={() => void put([...g.vase, f.id])}>To the vase</button><button type="button" className="b sec" disabled={left < 1} onClick={() => setTo(f.id)}>Give away</button></div></li>)}</ul>
        : <p className="soft">Nothing cut yet. When something's in flower, tap it and cut one. It grows right back.</p>}
      {cut.length > 0 && <p className="fine">{left > 0 ? `You can give ${left} away today.` : most > GIVES ? `That's ${most} given away today. They'll like it just as much tomorrow.` : WHY.already}</p>}
      {g.post.length > 0 && <><h3>From friends</h3><ul className="postrow">{[...g.post].reverse().slice(0, 6).map((p, i) => <li key={i}><Bloom id={p.k} /><span><b translate="no">@{p.from}</b><small>{flower(p.k)!.name}</small></span></li>)}</ul></>}
      {to && <GiveTo k={to} close={() => setTo("")} act={async (who) => { const r = await onPage({ do: "give", who, k: to }); if (!r.ok) return WHY[String(r.error)] ?? WHY.busy; onBag((r as unknown as { bag: Bag }).bag); return ""; }} done={(name) => { const rose = to === "rose"; setTo(""); chime(4); flash(rose ? `On its way to ${name}. That's 3 Moon Dust each.` : `On its way to ${name}.`); }} />}
    </Sheet>
  );
}

type Props = { mini: Mini; bag: Bag; owner: boolean; act(a: Act): Promise<Gave | null>; onBag(b: Bag): void; earn(): void; pour(): void; store(): void };
/** A garden of your own. Tap what you want to look at, drag the can over what's thirsty. */
export function Garden({ mini, bag, owner, act, onBag, earn, pour, store }: Props) {
  const g = bag.garden;
  const stage = useRef<GardenStage | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  useEffect(() => { setNow(Date.now()); }, [bag]);
  const day = dayOf(now);
  const beds = useMemo(() => (g.own ? g.beds.map((_, i) => lookAt(g, i, now, day)) : SOMEDAY.map(bloomed)), [g, now, day]);
  const trees = useMemo(() => (g.own ? g.trees.map((_, i) => lookAt(g, GROVE + i, now, day)) : GROVEDAY.map(bloomed)), [g, now, day]);
  const at = (i: number) => (isGrove(i) ? trees[i - GROVE] : beds[i]) ?? null;
  const dug = (i: number) => isGrove(i) || i < g.spots;
  const [side, setSide] = useState<0 | 1>(0);
  const [passing, setPassing] = useState(false);
  const crossing = useCrossing();
  const [photo, setPhoto] = useState<Blob | null>(null);
  /** Every place on this side of the gate that somebody could be looking at: what's dug, and the next stone to lift. */
  const here = PLACES.filter((i) => sideOf(i) === side && (dug(i) || i === g.spots));
  const room = (tree: boolean) => PLACES.some((i) => isGrove(i) === tree && dug(i) && !at(i));
  const [on, setOn] = useState<number | null>(null);
  const [can, setCan] = useState(false);
  const [sowing, setSowing] = useState("");
  const [sheet, setSheet] = useState<"" | "seeds" | "basket" | "book">("");
  const [dig, setDig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [time, setTime] = useState(0);
  const [note, setNote] = useState({ line: "", at: 0 });
  const [ready, setReady] = useState(false);
  const [gazing, setGazing] = useState(false);
  const gaze = (on: boolean) => { if (on) { setOn(null); setCan(false); setSowing(""); } stage.current?.gaze(on); setGazing(on); };
  useSpot("garden");
  const flash = useCallback((line: string) => setNote({ line, at: Date.now() }), []);
  useEffect(() => { if (!note.line) return; const t = setTimeout(() => setNote({ line: "", at: 0 }), 2600 + note.line.length * 45); return () => clearTimeout(t); }, [note]);

  // ---- what's covering it ----
  const foot = useRef<HTMLDivElement>(null);
  const place = useCallback(() => { const f = foot.current; if (!f || !stage.current) return; stage.current.pad(...covered(f)); }, []);
  useEffect(() => { const f = foot.current; if (!f) return; const o = new ResizeObserver(place); o.observe(f); return () => o.disconnect(); }, [place]);
  useEffect(() => { place(); }, [ready, on, can, place]);
  useEffect(() => { stage.current?.focus(on); setDig(false); }, [on, ready]);
  useEffect(() => { stage.current?.tool(can ? "can" : null); if (!can) watering(false); }, [can, ready]);
  useEffect(() => { stage.current?.invite(Boolean(sowing) || (g.own && here.every((i) => !at(i))), sowing ? (isTree(sowing) ? "tree" : "flower") : null); }, [sowing, ready, beds, trees, side, g.own]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.time(TIMES[time].hour); if (ready) { evening(true, !sunny(TIMES[time].hour ?? hourNow())); } }, [time, ready]);
  useEffect(() => () => watering(false), []);

  const through = async (n: 0 | 1) => { if (!ready || passing || n === side) return; setOn(null); setCan(false); setPassing(true); sound("wind"); await stage.current?.pass(n, crossing.step); setPassing(false); };
  const snap = async () => { const b = await stage.current?.shot(); if (b) { sound("shutter"); setPhoto(b); } };
  const feed = async (k: string) => {
    const f = flower(k)!.fruit!;
    const r = await act({ do: "garden", act: { do: "eat", k } });
    if (!r) return "He's full to the brim. Keep it for tomorrow.";
    setSheet("");
    setOn(null);
    stage.current?.feed(k);
    setTimeout(() => { sound("crunch"); speak("happy"); flash(r.xp ? tr("Gone in one. That's {0}, and he learned something").replace("{0}", tr(long(f.hours))) : tr("Gone in one. That's him going for another {0}").replace("{0}", tr(long(f.hours)))); }, 900);
    return "";
  };
  const tend = async (a: Extract<Act, { do: "garden" }>["act"]) => { setBusy(true); const r = await act({ do: "garden", act: a }); setBusy(false); if (r?.moon) setTimeout(() => { sound("shimmer"); speak("wow"); flash("There's a sapling by the water that wasn't there before. It's in your pocket."); }, 3200); return r; };
  const gather = async (i: number) => {
    const l = at(i);
    if (!l || busy) return;
    stage.current?.burst(i);
    chime(GROWS.findIndex((f) => f.id === l.k));
    const r = await tend({ do: "gather", i });
    if (!r) return;
    const bits = [r.dust ? `+${r.dust} Moon Dust` : "", r.fruit ? tr("In the basket: {0}").replace("{0}", `${tr(flower(r.fruit)!.fruit!.name)}${(r.picked ?? 1) > 1 ? ` x${r.picked}` : ""}`) : "", r.seed ? tr("A seed dropped out: {0}").replace("{0}", tr(flower(r.seed)!.name)) : "", r.eggs ? tr("And there's an egg under it!") : "", r.xp ? tr("Georgie had a good smell and learned something") : ""].filter(Boolean);
    flash(bits.length ? bits.join(". ") : `That's all ${most} for today. It'll have more tomorrow.`);
    if (r.seed || r.eggs) { speak("wow"); stage.current?.act("flip"); } else { speak("happy"); stage.current?.act("hop"); }
  };
  /** What the last go at everything came to, on show till they touch something or it's been read. */
  const [haul, setHaul] = useState<Haul | null>(null);
  useEffect(() => { if (!haul) return; const t = setTimeout(() => setHaul(null), 7000); return () => clearTimeout(t); }, [haul]);
  const picking = useRef(false);
  const gatherAll = async () => {
    if (picking.current) return;
    picking.current = true;
    wake();
    setOn(null);
    setCan(false);
    setHaul(null);
    setBusy(true);
    try {
      // Dry ones have a drink first, or they'd give nothing.
      if (parched(g, Date.now(), day).length) {
        await new Promise<void>((next) => { const late = setTimeout(next, 3500); stage.current?.rain(() => { clearTimeout(late); sound("wind"); next(); }); watering(true); });
        setTimeout(() => watering(false), 1600);
        if (!(await act({ do: "garden", act: { do: "water", at: "all" } }))) return;
        await new Promise((next) => setTimeout(next, 900));
      }
      const r = await act({ do: "garden", act: { do: "harvest" } });
      if (!r?.haul) return;
      // It comes off them one after another, nearest first, each with its own note. The other side of the gate's in the total.
      const seen = PLACES.filter((i) => sideOf(i) === side && at(i)?.bloom);
      const gap = Math.min(150, 1500 / Math.max(1, seen.length));
      seen.forEach((i, n) => setTimeout(() => { stage.current?.burst(i); chime(n); }, n * gap));
      await new Promise((next) => setTimeout(next, seen.length * gap + 650));
      setHaul(r.haul);
      sound("shimmer");
      speak(r.haul.seeds.length || r.haul.eggs ? "wow" : "happy");
      stage.current?.act(r.haul.seeds.length || r.haul.eggs ? "flip" : "dance");
      if (r.moon) setTimeout(() => flash("There's a sapling by the water that wasn't there before. It's in your pocket."), 3200);
    } finally { picking.current = false; setBusy(false); }
  };
  const sow = async (i: number, k: string) => { const r = await tend({ do: "plant", i, k }); if (!r) return; setSowing(""); setOn(i); sound("dig"); setTimeout(() => { stage.current?.sow(i); chime(2); stage.current?.act("hop"); }, 60); };
  // Everything the can's gone over goes in one go, once they've stopped.
  const wetted = useRef(new Set<number>());
  const drying = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drink = useRef(() => undefined as void);
  drink.current = () => { const at = [...wetted.current]; wetted.current.clear(); if (at.length) void act({ do: "garden", act: { do: "water", at } }); };
  const wetOne = (i: number) => { wetted.current.add(i); sound("drip"); clearTimeout(drying.current); drying.current = setTimeout(() => drink.current(), 700); };
  useEffect(() => () => { clearTimeout(drying.current); drink.current(); }, []);
  const rain = async () => { setCan(false); setOn(null); stage.current?.rain(() => { sound("wind"); void act({ do: "garden", act: { do: "water", at: "all" } }); }); speak("happy"); watering(true); setTimeout(() => watering(false), 2200); };

  const touch = (w: Touched, i?: number) => {
    if (w === "side") { setSide(i === 1 ? 1 : 0); return; }
    if (w === "gate") { if (!can && !sowing && on === null) void through(1); return; }
    if (!g.own) return w === "georgie" ? void poke() : undefined;
    if (w === "brush") return brush(at(i!)?.k === "bluebell");
    if (w === "georgie") { if (glowOf(bag.fuel, Date.now()) <= 0) return pour(); poke(); return; }
    if (w === "sky") return sound("twinkle", Math.floor(Math.random() * 8));
    if (w === "pond") return sound("splash", 0.7);
    if (w === "vase") return setSheet("basket");
    if (w === "air") { if (on !== null) setOn(null); return; }
    if (can) return;
    const l = at(w);
    if (sowing) return dug(w) && !l && isGrove(w) === isTree(sowing) ? void sow(w, sowing) : undefined;
    if (l?.ready && on !== w) return void gather(w);
    sound("pop");
    setOn(w);
  };
  const l = on === null ? null : at(on);
  const k = l && flower(l.k);
  const thirsty = g.own ? dryBeds(g, now).length : 0;
  const ripe = g.own ? PLACES.filter((i) => at(i)?.ready).length : 0;
  const waiting = g.own ? parched(g, now, day).length : 0;
  const pocket = GROWS.filter((f) => g.seeds[f.id] || owner);
  const fits = pocket.filter((f) => isTree(f.id) === (on !== null && isGrove(on)));
  const most = dailyMost(g, now);
  const cutToday = on !== null && isGrove(on) && g.trees[on - GROVE]?.c === day;
  const today = g.took.day === day ? g.took.n : 0;
  const friends = g.by.day === day ? g.by.who : [];
  const move = (d: number) => { const n = here.length; setOn(here[(Math.max(0, here.indexOf(on ?? here[0])) + d + n) % n]); sound("pop"); };
  /** Off to plant something, on whichever side of the gate it goes. */
  const start = (id: string) => { setSheet(""); if (on !== null && dug(on) && !at(on) && isGrove(on) === isTree(id)) return void sow(on, id); setOn(null); setSowing(id); const free = PLACES.filter((i) => isGrove(i) === isTree(id) && dug(i) && !at(i)); if (free.length && !free.some((i) => sideOf(i) === side)) void through(side ? 0 : 1); };
  const cost = spotCost(g.spots);
  return (
    <div className="gardenapp">
      <Scene mini={mini} glow={Math.ceil(glowOf(bag.fuel, now) * 40) / 40} beds={beds} trees={trees} vase={g.own ? g.vase : ["peony", "lily", "rose", "lavender", "dahlia"]} mine={g.own} stage={stage} onTouch={touch} onWet={wetOne} onReady={() => { setSide(0); setReady(true); }} label="Your garden. Drag to look around, pinch to come closer, and tap a plant to see how it's doing.">
        {g.own && <div className="gtop"><span className="gdust"><img src="/icons/dust.webp" alt="Moon Dust" /><b translate="no">{num(bag.dust)}</b></span></div>}
        <div className="gkeys">
          <button type="button" aria-label={`Time of day: ${tr(TIMES[time].name)}`} onClick={() => { const n = (time + 1) % TIMES.length; setTime(n); flash(TIMES[n].id === "now" ? "Back to right now" : TIMES[n].name); }}><Icon d={sunny(TIMES[time].hour ?? hourNow()) ? "M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19" : "M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"} />{time > 0 && <i />}</button>
          <button type="button" aria-label="Look around" aria-pressed={gazing} disabled={!ready} onClick={() => gaze(!gazing)}><Icon d={EYE} /></button>
          <button type="button" aria-label="Take a photo" disabled={!ready || passing} onClick={() => void snap()}><Icon d={CAMERA} /></button>
        </div>
        {passing && crossing.sign}
        {gazing && <Gazing done={() => gaze(false)} />}
        {note.line && <p className="gnote" key={note.at} role="status">{note.line}</p>}
      </Scene>
      <div className={`gfoot${on !== null && g.own ? " up" : ""}`} hidden={gazing || passing} ref={foot}>
        {on === null && !can && !sowing && <button type="button" className="gthru" disabled={!ready} onClick={() => void through(side ? 0 : 1)}><Icon d={GATE} /><span>{side ? "Back to the garden" : "Through the gate"}</span></button>}
        {!g.own ? (
          <section className="gcard gwelcome">
            <h2>The old moon garden</h2>
            <p>It's been behind the playground all along. Nobody's looked after it in years, but the soil's good, and the pond's still full of moon.</p>
            <ul className="gfacts">
              <li><Icon d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2.500-5 7-5 0 4-3 5-7 5z" /><span>{`${SPOTS} beds, and seeds for ${FIRST_SEEDS.map((x) => tr(flower(x)!.name)).join(", ")}`}</span></li>
              <li><Icon d="M12 3l2.200 5.300 5.800.5-4.400 3.800 1.300 5.600L12 15.200l-4.900 3 1.300-5.600L4 8.800l5.800-.5z" /><span>Every flower does something for you while it's out</span></li>
              <li><Icon d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" /><span>It grows over real days. Nothing ever dies, it just waits for water</span></li>
            </ul>
            {!owner && bag.dust < PLOT ? <><p className="fine">{`It's ${PLOT} Moon Dust, and you have ${num(bag.dust)}.`}</p><button type="button" className="b pri" onClick={earn}>Ways to get dust</button></> : <button type="button" className="b pri" disabled={busy} onClick={() => void tend({ do: "plot" }).then((r) => { if (r) { sound("bought"); speak("wow"); stage.current?.act("dance"); flash("It's all yours. Tap a glowing bed to plant something."); } })}>{owner ? "Take the plot" : `Get it for ${PLOT} Moon Dust`}</button>}
          </section>
        ) : can ? (
          <section className="gcard gcan"><p>{thirsty ? "Tap a plant, or drag the can over them." : "Everything's had a drink. You can still top them up."}</p><div className="row2"><button type="button" className="b sec" disabled={PLACES.every((i) => !at(i))} onClick={() => void rain()}>Water everything</button><button type="button" className="b pri" onClick={() => setCan(false)}>Done</button></div></section>
        ) : sowing ? (
          <section className="gcard gcan"><p>{room(isTree(sowing)) ? tr(isTree(sowing) ? "Tap a glowing ring to plant it: {0}" : "Tap a glowing bed to plant it: {0}").replace("{0}", tr(flower(sowing)!.name)) : isTree(sowing) ? "Every spot in the orchard's taken. Dig one up to make room." : "Every bed's full. Dig one up, or make room for another."}</p><button type="button" className="b sec" onClick={() => setSowing("")}>Not now</button></section>
        ) : on !== null ? (
          <section className="gcard" style={{ "--tint": k?.tint ?? "#ffc46a" } as object} aria-live="polite">
            <header><button type="button" aria-label="The one before" onClick={() => move(-1)}><Icon d="M15 5l-7 7 7 7" /></button><div><h2>{k ? k.name : isGrove(on) ? (on === GROVE + TREE_SPOTS - 1 ? "The island" : "Room for a tree") : on < g.spots ? "An empty bed" : on === NEAR - 1 ? "The urn in the gate" : "Room for one more"}</h2>{l && k && <small>{l.bloom && k.night && sunny(TIMES[time].hour ?? hourNow()) && l.wet ? "Asleep till dark" : step(l)}</small>}</div><button type="button" aria-label="The next one" onClick={() => move(1)}><Icon d="M9 5l7 7-7 7" /></button><button type="button" className="x" aria-label="Close" onClick={() => setOn(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>
            {l && k ? <>
              {!l.bloom && <i className="gbar" role="progressbar" aria-valuenow={Math.round(l.age * 100)} aria-valuemin={0} aria-valuemax={100}><u style={{ width: `${Math.max(3, l.age * 100)}%` }} /></i>}
              <p>{growing(l, k, now)}</p>
              <p className="gdoes"><Icon d="M12 3l2.200 5.300 5.800.5-4.400 3.800 1.300 5.600L12 15.200l-4.900 3 1.300-5.600L4 8.800l5.800-.5z" /><span>{k.does}</span></p>
              {dig ? <><p className="fine">Dig it up? You get the seed back, and it starts again wherever you plant it.</p><div className="row2"><button type="button" className="b sec" onClick={() => setDig(false)}>Leave it</button><button type="button" className="b pri" disabled={busy} onClick={() => void tend({ do: "dig", i: on }).then((r) => { if (r) { sound("dig"); setDig(false); } })}>Dig it up</button></div></>
                : <div className="gacts">
                  {l.ready && <button type="button" className="b pri" disabled={busy} onClick={() => void gather(on)}>{`Gather ${k.gives}`}</button>}
                  <button type="button" className={`b ${l.wet ? "sec" : "pri"}`} onClick={() => { watering(true); setTimeout(() => watering(false), 900); stage.current?.drink(on); }}>Water</button>
                  {l.bloom && <button type="button" className="b sec" disabled={busy || cutToday} onClick={() => void tend({ do: "cut", i: on }).then((r) => { if (r) { sound("snip"); stage.current?.petals(on, k.tint); flash(isGrove(on) ? "A sprig for the basket. There's plenty more where that came from." : "One for the basket. There's another on the way."); } })}>{cutToday ? "Cut today" : isGrove(on) ? "Cut a sprig" : "Cut one"}</button>}
                  <button type="button" className="gdig" aria-label="Dig it up" onClick={() => setDig(true)}><Icon d="M14 4l6 6M17 7l-7.500 7.500M11 11.500l1.500 1.500-3.500 6.500c-2.500 1.500-5 .5-5 .5s-1-2.500.5-5z" /></button>
                </div>}
            </> : dug(on) ? <>
              {on === GROVE + TREE_SPOTS - 1 && <p>One tree, out on its own, with the moon behind it and all of it again in the water. Pick a good one.</p>}
              {fits.length ? <><p>What'll it be?</p><div className="sprow">{fits.map((f) => <button key={f.id} type="button" disabled={busy} onClick={() => void sow(on, f.id)} style={{ "--tint": f.tint } as object}><Bloom id={f.id} /><b>{f.name}</b>{g.seeds[f.id] ? <em translate="no">{g.seeds[f.id]}</em> : null}</button>)}</div></> : <p>{isGrove(on) ? "There's no saplings in your pocket. They start at 55 Moon Dust, and a tree's there for good." : "There's no seeds in your pocket. Packets start at 8 Moon Dust, and Georgie finds rare ones on his trips."}</p>}
              <button type="button" className={`b ${fits.length ? "sec" : "pri"}`} onClick={() => setSheet("seeds")}>{isGrove(on) ? "Look at the saplings" : "Look at the seeds"}</button>
            </> : <>
              <p>{on === NEAR - 1 && on !== g.spots ? "Clear all the others first and this one's next. Whatever's in it has the moon behind it." : on === g.spots ? "There's good soil under that stone. Lift it and you can plant here." : "This one's further on. Lift the nearer stones first."}</p>
              {(on === g.spots) && (!owner && bag.dust < cost ? <button type="button" className="b sec" onClick={earn}>{`${cost - bag.dust} more dust`}</button> : <button type="button" className="b pri" disabled={busy} onClick={() => void tend({ do: "spot" }).then((r) => { if (r) { sound("setdown", 0.2); stage.current?.act("flip"); flash("Good soil. Plant something."); } })}>{owner ? "Lift the stone" : `Lift it for ${cost} Moon Dust`}</button>)}
            </>}
          </section>
        ) : (
          <>
            {friends.length > 0 && <p className="gby">{friends.length === 1 ? `@${friends[0]} watered your garden today.` : `${friends.length} friends watered your garden today.`}</p>}
            {haul ? <button type="button" className="ghaul" aria-live="polite" onClick={() => setHaul(null)}>
              <b>{haul.plants === 1 ? "Gathered from 1 plant" : `Gathered from ${haul.plants} plants`}</b>
              <span>
                <i style={{ animationDelay: "0ms" }}><img src="/icons/dust.webp" alt="Moon Dust" /><em translate="no">{haul.dust}</em></i>
                {Object.entries(haul.fruit).map(([id, n], j) => <i key={id} style={{ animationDelay: `${(j + 1) * 70}ms` }}><img src={`/flowers/${id}-fruit.webp`} alt={flower(id)!.fruit!.name} /><em translate="no">{n}</em></i>)}
                {[...new Set(haul.seeds)].map((id) => <i key={`s${id}`}><img src={`/flowers/${id}.webp`} alt={flower(id)!.name} /><em>{haul.seeds.filter((x) => x === id).length > 1 ? `${haul.seeds.filter((x) => x === id).length} seeds` : "1 seed"}</em></i>)}
                {haul.eggs > 0 && <i><img src="/icons/egg.webp" alt="" /><em>{haul.eggs === 1 ? "1 egg" : `${haul.eggs} eggs`}</em></i>}
              </span>
              {haul.dust === 0 && <small>{`That's all ${most} Moon Dust for today`}</small>}
            </button>
              : ripe + waiting > 1 && <button type="button" className="gall" disabled={busy || !ready} onClick={() => void gatherAll()}><img src="/icons/dust.webp" alt="" /><span>{waiting ? "Water and gather everything" : "Gather everything"}</span><em translate="no">{ripe + waiting}</em></button>}
            <nav className="gdock" aria-label="Garden">
              <button type="button" onClick={() => { wake(); setCan(true); }}><i><Icon d="M5 10h10v9H5zM15 13l5-4.500M18.700 7.200l2.600 2.600M7 10V8a3 3 0 0 1 6 0v2" /></i><span>Water</span>{thirsty > 0 && <em translate="no">{thirsty}</em>}</button>
              <button type="button" onClick={() => setSheet("seeds")}><i><Icon d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2.500-5 7-5 0 4-3 5-7 5z" /></i><span>Seeds</span></button>
              <button type="button" onClick={() => setSheet("basket")}><i><Icon d="M4 11h16l-1.800 8.500H5.800zM8 11a4 4 0 0 1 8 0M9.500 14v3M14.500 14v3" /></i><span>Basket</span></button>
              <button type="button" onClick={() => setSheet("book")}><i><Icon d="M12 6.500C10 5 7 4.500 4 5v14c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20.500" /></i><span>Book</span></button>
            </nav>
            <p className="gday">{today >= most ? `That's all ${most} Moon Dust for today` : `${today} of ${most} Moon Dust gathered today`}</p>
            {owner && <button type="button" className="link gskip" onClick={() => void act({ do: "skip" }).then((r) => { if (r) flash("A day went by. Only you can do that."); })}>Skip a day (only you see this)</button>}
          </>
        )}
      </div>
      {sheet === "seeds" && <Sheet title="Seeds" className="seedsheet" close={() => setSheet("")}>
        {pocket.some((f) => g.seeds[f.id]) && <><h3>In your pocket</h3><div className="sprow">{pocket.filter((f) => g.seeds[f.id]).map((f) => <button key={f.id} type="button" onClick={() => start(f.id)} style={{ "--tint": f.tint } as object}><Bloom id={f.id} /><b>{f.name}</b><em translate="no">{g.seeds[f.id]}</em></button>)}</div><p className="fine">Tap one, then tap where it's going.</p></>}
        <Packets bag={bag} act={act} owner={owner} earn={() => { setSheet(""); earn(); }} />
        <button type="button" className="b sec" onClick={() => { setSheet(""); store(); }}>More in the Store</button>
      </Sheet>}
      {sheet === "basket" && <Basket bag={bag} act={act} onBag={onBag} close={() => setSheet("")} flash={flash} feed={feed} />}
      {photo && <Photo blob={photo} name="moon-garden.jpg" alt="A moon garden" close={() => setPhoto(null)} />}
      {sheet === "book" && <Book bag={bag} close={() => setSheet("")} />}
    </div>
  );
}

/** Stopping by somebody else's garden. You can water it for them, once a day, or leave them a flower. */
export function GardenVisit({ who, name, garden, mini, close, done }: { who: string; name: string; garden: Shown; mini: Mini; close(): void; done(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const stage = useRef<GardenStage | null>(null);
  const [bag, setBag] = useState<Bag | null>(null);
  const [beds, setBeds] = useState(garden.beds);
  const [trees, setTrees] = useState(garden.trees ?? []);
  const [side, setSide] = useState<0 | 1>(0);
  const [passing, setPassing] = useState(false);
  const at = (i: number) => (isGrove(i) ? trees[i - GROVE] : beds[i]) ?? null;
  const any = beds.some(Boolean) || trees.some(Boolean);
  const through = async (n: 0 | 1) => { if (!ready || passing) return; setOn(null); setPassing(true); sound("wind"); await stage.current?.pass(n, crossing.step); setPassing(false); };
  const crossing = useCrossing();
  const [on, setOn] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [giving, setGiving] = useState(false);
  const foot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { box.current?.showModal(); void getClub().then((c) => c && setBag(c.bag)); return () => watering(false); }, []);
  useEffect(() => { stage.current?.focus(on); if (foot.current) stage.current?.pad(...covered(foot.current)); }, [on, ready, note]);
  const today = dayOf(Date.now());
  const watered = Boolean(bag && bag.garden.splash.day === today && bag.garden.splash.who.includes(who));
  const water = async () => {
    setBusy(true);
    const r = await onPage({ do: "splash", who });
    setBusy(false);
    if (!r.ok) return setNote(r.error === "already" ? "You've watered this one today. It'll keep till tomorrow." : r.error === "nothing" ? "That's enough watering for one day, partner. Your arm'll drop off." : "That didn't go through. Try again in a moment.");
    setOn(null);
    if (r.bag) setBag(r.bag as Bag);
    watering(true);
    setTimeout(() => watering(false), 3000);
    stage.current?.rain(() => { const wet = (b: (Bed | null)[]) => b.map((x) => x && { ...x, wet: true }); setBeds(wet); setTrees(wet); });
    speak("happy");
    setNote(`Watered. They'll know it was you, and there's ${(r.gave as Gave | undefined)?.dust ?? 2} Moon Dust in it for you.`);
    done();
  };
  const l = on === null ? null : at(on);
  const k = l && flower(l.k);
  const mine = bag ? GROWS.filter((f) => bag.garden.cut[f.id]) : [];
  const give = async (id: string) => { setBusy(true); const r = await onPage({ do: "give", who, k: id }); setBusy(false); setGiving(false); if (!r.ok) return setNote(WHY[String(r.error)] ?? WHY.busy); if (r.bag) setBag(r.bag as Bag); chime(4); setNote(id === "rose" ? "It's in their basket. That's 3 Moon Dust each." : "It's in their basket."); };
  return (
    <dialog ref={box} className="gardenvisit" aria-label={`${name}'s garden`} onClose={(e: { target: unknown; currentTarget: unknown }) => e.target === e.currentTarget && close()}>
      <Scene mini={mini} glow={1} beds={beds} trees={trees} vase={garden.vase} mine={false} stage={stage} onReady={() => { setSide(0); setReady(true); }} onTouch={(w, i) => { if (w === "side") setSide(i === 1 ? 1 : 0); else if (w === "gate") { if (on === null) void through(1); } else if (typeof w === "number") { if (at(w)) { sound("rustle"); setOn(w); } } else if (w === "air") setOn(null); else if (w === "georgie") poke(); else if (w === "pond") sound("splash", 0.7); else if (w === "brush") brush(at(i!)?.k === "bluebell"); }} label="Their garden. Drag to look around and tap a plant to see it close up.">{passing && crossing.sign}</Scene>
      <button type="button" className="pourshut" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button>
      <div className="gfoot" hidden={passing} ref={foot}>{on === null && <button type="button" className="gthru" disabled={!ready} onClick={() => void through(side ? 0 : 1)}><Icon d={GATE} /><span>{side ? "Back to the garden" : "Through the gate"}</span></button>}<section className="gcard gcan" style={{ "--tint": k?.tint ?? "#ffc46a" } as object}>
        <h2>{k ? k.name : `${name}'s garden`}</h2>
        <p role="status">{note || (k ? k.about : any ? "Tap anything to see it close up." : "Nothing planted yet. Give it time.")}</p>
        {giving ? <><div className="sprow">{mine.map((f) => <button key={f.id} type="button" disabled={busy} onClick={() => void give(f.id)} style={{ "--tint": f.tint } as object}><Bloom id={f.id} /><b>{f.name}</b><em translate="no">{bag!.garden.cut[f.id]}</em></button>)}</div><button type="button" className="b sec" onClick={() => setGiving(false)}>Never mind</button></>
          : <div className="row2"><button type="button" className="b pri" disabled={busy || watered || !any} onClick={() => void water()}>{watered ? "Watered today" : "Water it for them"}</button>{mine.length > 0 && <button type="button" className="b sec" onClick={() => setGiving(true)}>Leave a flower</button>}</div>}
      </section></div>
    </dialog>
  );
}
