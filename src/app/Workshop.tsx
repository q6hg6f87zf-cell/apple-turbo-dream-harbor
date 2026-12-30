import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { inSlot, MINI_SLOTS, owns, type MiniSlot, type Stats } from "../lib/home/goods";
import { dressFor, FIT_NAME, fitName, fitOf, MOST_FITS, wears, type Fit } from "../lib/home/outfits";
import { TINTS, type Kit, type Look, type Mini } from "../lib/home/shape";
import { packLine, placeName, PLACES } from "../lib/home/trips";
import type { Stage } from "../scene/mini.js";
import { change } from "./api";
import { BagPic, Icon, MiniPic, Pick, Sheet } from "./bits";
import { arm, hush, hushed, onHush, poke, sound, speak, wake } from "./chirps";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { Ware } from "./Road";
import { mine, More } from "./till";
import { MOON, pick } from "./voice";
import { Bar } from "./Win";

export const TINT_NAME: Record<(typeof TINTS)[number], string> = { paint: "Body", trim: "Trim", metal: "Metal", glow: "Eyes" };
const PALETTE = ["#ff4f7a", "#ff2f3f", "#ff7a2a", "#ffc93a", "#b8e03a", "#2fbf5a", "#2ad0a0", "#2ab8e8", "#2f6bff", "#5a3df0", "#a04bff", "#ff8ad0", "#fff3da", "#b9c2d0", "#5a4030", "#1c1a26"];
const LIGHTS = ["#5cff9a", "#7fdcff", "#ffd23f", "#ff8ab4", "#ff5a5a", "#c89bff", "#ffffff", "#ffa03a"];
const METALS = ["#d9a34a", "#c9cfdc", "#c4714a", "#f0c0b0", "#5a6070", "#8fe0d0", "#a090ff", "#2a2630"];
export const COLOURS = (k: (typeof TINTS)[number]) => (k === "glow" ? LIGHTS : k === "metal" ? METALS : PALETTE);

/** Your mini on a turntable. Drag him round, or tap him. */
export function MiniStage({ mini, still = false, rest, onStage }: { mini: Mini; still?: boolean; /** Which way he stands, if it isn't facing you. */ rest?: number; onStage?(s: Stage | null): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [flat, setFlat] = useState(false);
  const puff = useRef<HTMLElement>(null);
  const first = useRef(mini);
  const tell = useRef(onStage);
  tell.current = onStage;
  useEffect(() => {
    let dead = false;
    arm();
    void import("../scene/mini.js").then((m) => m.makeStage(c.current!, first.current, { rest, calm: matchMedia("(prefers-reduced-motion:reduce)").matches, tapped: () => { const p = poke(); const b = puff.current; if (b) { b.textContent = p.puff; b.className = "puffed"; void b.offsetWidth; b.className = `puffed go m-${p.mood}`; } return p.move; } })).then((s) => {
      if (dead) return s.dispose();
      stage.current = s;
      void s.wear(first.current);
      tell.current?.(s);
    }).catch((e: unknown) => { console.error("[mini]", e); if (!dead) setFlat(true); });
    return () => { dead = true; stage.current?.dispose(); stage.current = null; tell.current?.(null); };
  }, []);
  useEffect(() => { first.current = mini; void stage.current?.wear(mini); }, [mini]);
  useEffect(() => { stage.current?.setStill(still); }, [still]);
  return flat ? <div className="turntable"><img src="/icons/you.webp" alt="" /></div> : <><canvas ref={c} className="turntable" role="img" aria-label="Your Georgie. Drag to turn him, tap him and he'll tell you about it." /><i ref={puff} className="puffed" aria-hidden="true" /></>;
}
/** His voice, on or off. The same switch wherever it shows up. */
export function Voice() {
  const quiet = useSyncExternalStore(onHush, hushed, () => false);
  return <button type="button" className="voicekey" aria-label={quiet ? "Turn his voice on" : "Turn his voice off"} aria-pressed={quiet} onClick={() => { wake(); hush(!quiet); if (quiet) speak("hello"); }}><Icon d={quiet ? "M4 10v4h3.5L12 18V6L7.500 10zM16 9.500l5 5M21 9.500l-5 5" : "M4 10v4h3.5L12 18V6L7.500 10zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"} /></button>;
}
/** Any colour they like, always free. */
export function Tints({ mini, set, only = TINTS }: { mini: Mini; set(c: Partial<Mini>): void; only?: readonly (typeof TINTS)[number][] }) {
  const [k, setK] = useState(only[0]);
  return (
    <div className="tints">
      {only.length > 1 && <Pick label="Which part" value={k} options={only.map((t) => [t, TINT_NAME[t]])} onPick={setK} />}
      <div className="dots">
        {COLOURS(k).map((c) => <button type="button" key={c} style={{ background: c }} aria-label={c} aria-pressed={mini[k] === c} onClick={() => set({ [k]: c })} />)}
        <label className="any" style={{ background: COLOURS(k).includes(mini[k]) ? undefined : mini[k] }}><input type="color" aria-label="Any colour" value={mini[k]} onInput={(e: { currentTarget: { value: string } }) => set({ [k]: e.currentTarget.value })} /></label>
      </div>
    </div>
  );
}
const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (s: Stats | null): Partial<Mini> => ({ paint: any(PALETTE), trim: any(PALETTE), metal: any(METALS), glow: any(LIGHTS), ...Object.fromEntries(MINI_SLOTS.map((k) => [k, any(inSlot(k).filter((g) => (s ? owns(g.id, s) : g.need.free))).id.split(":")[1]])) });

/** The pack he takes on trips: which one, its colours, and a patch from somewhere he's been. */
function Packing({ kit, set, mini, stats }: { kit: Kit; set(c: Partial<Kit>): void; mini: Mini; stats: Stats }) {
  const dots = (k: "main" | "flap", name: string) => (
    <div className="dots" role="group" aria-label={name}>
      {PALETTE.map((c) => <button type="button" key={c} style={{ background: c }} aria-label={c} aria-pressed={kit[k] === c} onClick={() => set({ [k]: c })} />)}
      <label className="any" style={{ background: PALETTE.includes(kit[k]) ? undefined : kit[k] }}><input type="color" aria-label="Any colour" value={kit[k]} onInput={(e: { currentTarget: { value: string } }) => set({ [k]: e.currentTarget.value })} /></label>
    </div>
  );
  const sewn = PLACES.filter((p) => stats.owner || stats.patches?.includes(p.id));
  return (
    <div className="packing">
      <div className="racks">{mine("pack", stats).map((g) => { const k = g.id.split(":")[1]; return <button key={k} aria-pressed={kit.pack === k} onClick={() => set({ pack: k })}><BagPic kit={{ ...kit, pack: k, lv: stats.gear?.[g.id] ?? 1 }} /><b>{g.name}</b><small>{packLine(k, stats.gear?.[g.id] ?? 1)}</small></button>; })}<More slot="pack" stats={stats} use={(id) => set({ pack: id.split(":")[1] })} /></div>
      <h3>Main colour</h3>{dots("main", "Main colour")}
      <h3>Straps and flap</h3>{dots("flap", "Straps and flap")}
      <h3>Patch</h3>
      {sewn.length ? <div className="patches pickp"><button aria-pressed={!kit.patch} onClick={() => set({ patch: "" })}><i /><b>None</b></button>{sewn.map((p) => <button key={p.id} aria-pressed={kit.patch === p.id} onClick={() => set({ patch: p.id })}><img src={`/far/s/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b></button>)}</div> : <p className="fine">Two trips to a place earns its patch.</p>}
      <Lever on={kit.home} flip={(home) => set({ home })}>He wears it at home too</Lever>
    </div>
  );
}
/** The seven parts of him. Paint's his colours and his finish, and what's on his back is a pack or something else altogether. */
export type Bit = "paint" | "eyes" | "top" | "hat" | "back" | "wheel" | "aura";
const BITS: [Bit, string][] = [["paint", "Paint"], ["eyes", "Eyes"], ["top", "Antenna"], ["hat", "Hat"], ["back", "His back"], ["wheel", "Wheel"], ["aura", "Aura"]];
const NO_HAT = "M4 17h16M6 17c0-6 2.500-10 6-10s6 4 6 10";
/** One part of him, as it is right now. */
function BitPic({ bit, mini, kit }: { bit: Bit; mini: Mini; kit: Kit }) {
  if (bit === "paint") return <i className="hqpaint" style={{ "--a": mini.paint, "--b": mini.trim, "--c": mini.metal } as Record<string, string>} />;
  if (bit === "eyes") return <MiniPic mini={{ ...mini, hat: "none", top: "ball", aura: "none", back: "none" }} px={240} className="hqeyes" />;
  if (bit === "aura") return <MiniPic mini={{ ...mini, back: "none" }} kind="full" px={200} className="hqaura" />;
  if (bit === "back") return mini.back === "none" ? <BagPic kit={kit} /> : <Ware id={`back:${mini.back}`} mini={mini} kit={kit} />;
  if (bit === "hat" && mini.hat === "none") return <Icon d={NO_HAT} />;
  return <Ware id={`${bit}:${mini[bit]}`} mini={mini} kit={kit} />;
}
/** Paint him and dress him in whatever's yours. The rest of it's in the Store. */
export function DressUp({ look, stats, onSaved, say, still, first, fits, keepFits, place, leave, help }: { first: Bit; look: Look; stats: Stats; onSaved(): Promise<void>; say: Engine["say"]; still: boolean; fits: Fit[]; keepFits(f: Fit[]): Promise<boolean>; /** Where he's off to next, if he's home to be dressed for it. */ place: string; leave(): void; help(): void }) {
  const [mini, setMini] = useState(look.mini);
  const [bit, setBit] = useState<Bit>(first);
  const [part, setPart] = useState<"paint" | "trim" | "metal" | "finish">("paint");
  const [on, setOn] = useState<"pack" | "back">(first === "back" || look.mini.back === "none" ? "pack" : "back");
  const [kit, setKit] = useState(look.kit);
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [going, setGoing] = useState(false);
  const [naming, setNaming] = useState<Fit | null>(null);
  const stage = useRef<Stage | null>(null);
  const set = useCallback((c: Partial<Mini>) => setMini((m) => ({ ...m, ...c })), []);
  // Compared a piece at a time. An outfit comes back from the server with its pieces in another order, and that isn't a change.
  const same = wears(fitOf(mini, kit), look.mini, look.kit);
  const packing = bit === "back" && on === "pack";
  const slot: MiniSlot | null = bit === "paint" ? (part === "finish" ? "finish" : null) : packing ? null : bit;
  // On the turntable he wears the pack while they're choosing one, or if it stays on around the house.
  const { kit: _k, rider: _r, grown: _g, ...bare } = mini;
  const worn = useMemo(() => (packing || kit.home ? { ...bare, kit: { ...kit, lv: stats.gear?.[`pack:${kit.pack}`] ?? 1 } } : (bare as Mini)), [JSON.stringify(bare), packing, kit]); // eslint-disable-line react-hooks/exhaustive-deps
  // He always faces you. Picking a pack has him turn right round once to show it off, and end up facing you again.
  useEffect(() => { if (packing) stage.current?.round(); }, [packing, kit.pack]);
  // Every choice pictured on your own mini, in your own colours.
  const shown = useMemo(() => (slot ? mine(slot, stats).map((g) => ({ g, mini: { ...bare, [slot]: g.id.split(":")[1], ...(slot !== "aura" && { aura: "none" }), ...(slot !== "back" && { back: "none" }) } as Mini })) : []), [slot, mini, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  const suits = place ? dressFor(place, mini, stats) : null;
  const save = async () => {
    setBusy(true);
    setStuck(false);
    const r = await change({ look: { ...look, mini, kit } });
    setBusy(false);
    if (!r.ok) { setStuck(true); return false; }
    stage.current?.act("hop");
    speak("proud");
    say(pick("mini", MOON.mini), "cheer");
    await onSaved();
    return true;
  };
  const undo = () => { setMini(look.mini); setKit(look.kit); setStuck(false); };
  const tryOn = (m: Mini, k: Kit) => { setMini(m); setKit(k); stage.current?.act("spin"); sound("latch"); speak("wow"); };
  const keep = async (list: Fit[]) => { setBusy(true); const ok = await keepFits(list); setBusy(false); if (ok) setNaming(null); else say("That didn't save. Try again in a moment, partner."); };
  return (
    <div className="hqdress">
      <Bar app="mini" title="Dress up" quiet up={() => (same ? leave() : setGoing(true))} onHome={leave} onHelp={help} extra={<button className="hqdice" aria-label="Surprise me" onClick={() => { set(shuffle(stats)); stage.current?.act("spin"); speak("giggle"); }}><Icon d="M5 5h14v14H5zM9 9v.1M15 15v.1M15 9v.1M9 15v.1" /><span>Surprise me</span></button>} />
      <div className="booth hqbooth"><MiniStage mini={worn} still={still} onStage={(s) => { stage.current = s; if (packing) s?.round(); }} /><Voice /></div>
      <div className="hqrack">
        <div className="hqbits" role="group" aria-label="What to change">{BITS.map(([b, name]) => <button key={b} aria-pressed={bit === b} onClick={() => { setBit(b); sound("pop"); }}><span><BitPic bit={b} mini={bare as Mini} kit={{ ...kit, lv: stats.gear?.[`pack:${kit.pack}`] ?? 1 }} /></span>{name}</button>)}</div>
        <div className="rail" key={`${bit}${bit === "paint" ? part === "finish" : on}`}>
          {bit === "paint" && <Pick label="Which part" value={part} options={[["paint", "Body"], ["trim", "Trim"], ["metal", "Metal"], ["finish", "Finish"]]} onPick={setPart} />}
          {bit === "back" && <Pick label="What's on his back" value={on} options={[["pack", "Pack"], ["back", "Wings and things"]]} onPick={setOn} />}
          {bit === "paint" && part !== "finish" && <Tints key={part} mini={mini} set={set} only={[part]} />}
          {bit === "eyes" && <Tints mini={mini} set={set} only={["glow"]} />}
          {packing && <Packing kit={kit} set={(c) => setKit((k) => ({ ...k, ...c }))} mini={bare as Mini} stats={stats} />}
          {slot && <div className="racks">
            {shown.map(({ g, mini: m }) => (
              <button key={g.id} aria-pressed={mini[slot] === g.id.split(":")[1]} onClick={() => { set({ [slot]: g.id.split(":")[1] }); sound("latch"); }}>
                <MiniPic mini={m} kind={slot === "wheel" || slot === "back" ? slot : slot === "aura" ? "full" : "face"} px={200} />
                <b>{g.name}</b>
              </button>
            ))}
            <More slot={slot} stats={stats} use={(id) => { set({ [slot]: id.split(":")[1] }); stage.current?.act("spin"); speak("wow"); }} />
          </div>}
        </div>
      </div>
      <div className="hqtill">
        {!same && <div className="hqkeep"><button className="b sec" disabled={busy} onClick={undo}>Undo</button><button className="b pri" disabled={busy} onClick={() => void save()}>{busy ? "Tightening bolts" : "Save my Georgie"}</button>{stuck && <p className="trouble" role="alert">That didn't save. Try again in a moment.</p>}</div>}
        <div className="hqstrip" inert={!same}>
          <p className="hqfitline"><b>His outfits</b>{suits && suits.added.length > 0 && <button onClick={() => tryOn(suits.mini, kit)}>{`Dress him for: ${placeName(place)}`}</button>}</p>
          <div className="hqfits">
            {fits.map((f) => { const me = wears(f, mini, kit); return <button key={f.id} aria-pressed={me} aria-label={me ? `Change the outfit called ${f.name}` : undefined} onClick={() => (me ? setNaming(f) : tryOn({ ...mini, ...f.mini }, { ...f.kit }))}><span><MiniPic mini={{ ...(f.mini as Mini), aura: "none", back: "none" }} px={160} />{me && <i><Icon d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3" /></i>}</span><b translate="no">{f.name}</b></button>; })}
            {fits.length < MOST_FITS && !fits.some((f) => wears(f, mini, kit)) && <button onClick={() => setNaming({ id: "", name: "", ...fitOf(mini, kit) })}><span className="hqplus"><Icon d="M12 5v14M5 12h14" /></span><b>Save this one</b></button>}
            {!fits.length && <p>Save what he's got on, and one tap puts it back.</p>}
          </div>
        </div>
      </div>
      {naming && <Naming fit={naming} busy={busy} close={() => setNaming(null)} drop={naming.id ? () => void keep(fits.filter((f) => f.id !== naming.id)) : undefined}
        done={(name) => void keep(naming.id ? fits.map((f) => (f.id === naming.id ? { ...f, name } : f)) : [...fits, { ...naming, id: Math.random().toString(36).slice(2, 10), name }])} />}
      {going && <Sheet title="Keep his new look?" close={() => setGoing(false)}><p>He's got something on that isn't saved yet.</p><button className="b pri" disabled={busy} onClick={async () => { if (await save()) leave(); else setGoing(false); }}>Save my Georgie</button><button className="b sec wide-b" onClick={leave}>Leave him as he was</button></Sheet>}
    </div>
  );
}
/** Giving an outfit a name, or changing it, or getting rid of it. */
function Naming({ fit, busy, close, done, drop }: { fit: Fit; busy: boolean; close(): void; done(name: string): void; drop?: () => void }) {
  const [name, setName] = useState(fit.name);
  const ok = Boolean(fitName(name));
  return (
    <Sheet title={fit.id ? "This outfit" : "Save this outfit"} close={close} busy={busy}>
      <form className="hqnaming" onSubmit={(e: { preventDefault(): void }) => { e.preventDefault(); if (ok) done(fitName(name)); }}>
        <MiniPic mini={fit.mini as Mini} kind="full" px={360} />
        <input aria-label="What's it called?" placeholder="What's it called?" value={name} maxLength={FIT_NAME} enterKeyHint="done" autoComplete="off" onInput={(e: { currentTarget: { value: string } }) => setName(e.currentTarget.value)} />
        <button className="b pri" disabled={!ok || busy}>{fit.id ? "Save the name" : "Save it"}</button>
        {drop && <button type="button" className="b sec wide-b" disabled={busy} onClick={drop}>Forget this outfit</button>}
        <p className="fine">Only you can see your outfits. His pack and his colours go with them.</p>
      </form>
    </Sheet>
  );
}
