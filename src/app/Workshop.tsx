import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { inSlot, item, MINI_SLOTS, owns, SLOT_NAME, toGet, type Item, type MiniSlot, type Stats } from "../lib/home/goods";
import { TINTS, type Kit, type Look, type Mini } from "../lib/home/shape";
import { PACKS, PLACES } from "../lib/home/trips";
import type { Stage } from "../scene/mini.js";
import { change } from "./api";
import { BagPic, Icon, MiniPic, Pick } from "./bits";
import { arm, hush, hushed, onHush, poke, sound, speak, wake } from "./chirps";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { MOON, pick } from "./voice";

export const TINT_NAME: Record<(typeof TINTS)[number], string> = { paint: "Body", trim: "Trim", metal: "Metal", glow: "Eyes" };
const PALETTE = ["#ff4f7a", "#ff2f3f", "#ff7a2a", "#ffc93a", "#b8e03a", "#2fbf5a", "#2ad0a0", "#2ab8e8", "#2f6bff", "#5a3df0", "#a04bff", "#ff8ad0", "#fff3da", "#b9c2d0", "#5a4030", "#1c1a26"];
const LIGHTS = ["#5cff9a", "#7fdcff", "#ffd23f", "#ff8ab4", "#ff5a5a", "#c89bff", "#ffffff", "#ffa03a"];
const METALS = ["#d9a34a", "#c9cfdc", "#c4714a", "#f0c0b0", "#5a6070", "#8fe0d0", "#a090ff", "#2a2630"];
export const COLOURS = (k: (typeof TINTS)[number]) => (k === "glow" ? LIGHTS : k === "metal" ? METALS : PALETTE);

/** Your mini on a turntable. Drag him round, or tap him. */
export function MiniStage({ mini, still = false, onStage }: { mini: Mini; still?: boolean; onStage?(s: Stage | null): void }) {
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
    void import("../scene/mini.js").then((m) => m.makeStage(c.current!, first.current, { calm: matchMedia("(prefers-reduced-motion:reduce)").matches, tapped: () => { const p = poke(); const b = puff.current; if (b) { b.textContent = p.puff; b.className = "puffed"; void b.offsetWidth; b.className = `puffed go m-${p.mood}`; } return p.move; } })).then((s) => {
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
      <Pick label="Which part" value={k} options={only.map((t) => [t, TINT_NAME[t]])} onPick={setK} />
      <div className="dots">
        {COLOURS(k).map((c) => <button type="button" key={c} style={{ background: c }} aria-label={c} aria-pressed={mini[k] === c} onClick={() => set({ [k]: c })} />)}
        <label className="any" style={{ background: COLOURS(k).includes(mini[k]) ? undefined : mini[k] }}><input type="color" aria-label="Any colour" value={mini[k]} onInput={(e: { currentTarget: { value: string } }) => set({ [k]: e.currentTarget.value })} /></label>
      </div>
    </div>
  );
}
const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (s: Stats | null): Partial<Mini> => ({ paint: any(PALETTE), trim: any(PALETTE), metal: any(METALS), glow: any(LIGHTS), ...Object.fromEntries(MINI_SLOTS.map((k) => [k, any(inSlot(k).filter((g) => (s ? owns(g.id, s) : g.need.free))).id.split(":")[1]])) });

/** What it takes, and a button when dust will do it. */
export function Price({ g, stats, dust, buy, busy }: { g: Item; stats: Stats; dust: number; buy(id: string): void; busy: boolean }) {
  const { how, done } = toGet(g, stats);
  const cost = g.need.dust;
  return (
    <div className="price" role="status">
      <div><b>{g.name}</b><span>{how}</span></div>
      {cost !== undefined ? <button className="b pri" disabled={busy || dust < cost} onClick={() => buy(g.id)}>{dust < cost ? `${cost - dust} more dust` : "Get it"}</button> : <i className="meter"><u style={{ width: `${Math.max(4, done * 100)}%` }} /></i>}
    </div>
  );
}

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
      <div className="racks">{inSlot("pack").map((g) => { const k = g.id.split(":")[1]; const got = owns(g.id, stats); return <button key={k} className={got ? undefined : "locked"} aria-pressed={kit.pack === k} onClick={() => set({ pack: k })}><BagPic kit={{ ...kit, pack: k }} /><b>{g.name}</b><small>{got ? PACKS[k].about : g.need.dust !== undefined ? `${g.need.dust} dust` : toGet(g, stats).how}</small></button>; })}</div>
      <h3>Main colour</h3>{dots("main", "Main colour")}
      <h3>Straps and flap</h3>{dots("flap", "Straps and flap")}
      <h3>Patch</h3>
      {sewn.length ? <div className="patches pickp"><button aria-pressed={!kit.patch} onClick={() => set({ patch: "" })}><i /><b>None</b></button>{sewn.map((p) => <button key={p.id} aria-pressed={kit.patch === p.id} onClick={() => set({ patch: p.id })}><img src={`/far/s/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b></button>)}</div> : <p className="fine">Two trips to a place earns its patch.</p>}
      <Lever on={kit.home} flip={(home) => set({ home })}>He wears it at home too</Lever>
    </div>
  );
}
const TABS = ["colours", "pack", ...MINI_SLOTS] as const;
/** Paint him, dress him, and see what's still to earn. Locked things can be tried on, just not kept. */
export function Workshop({ look, stats, dust, buy, onSaved, say, still, first = "colours" }: { first?: (typeof TABS)[number]; look: Look; stats: Stats; dust: number; buy(id: string): Promise<boolean>; onSaved(): Promise<void>; say: Engine["say"]; still: boolean }) {
  const [mini, setMini] = useState(look.mini);
  const [tab, setTab] = useState<(typeof TABS)[number]>(first);
  const [kit, setKit] = useState(look.kit);
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const stage = useRef<Stage | null>(null);
  const set = useCallback((c: Partial<Mini>) => setMini((m) => ({ ...m, ...c })), []);
  const locked = MINI_SLOTS.map((k) => `${k}:${mini[k]}`).concat(`pack:${kit.pack}`).filter((id) => !owns(id, stats));
  const same = JSON.stringify([mini, kit]) === JSON.stringify([look.mini, look.kit]);
  const slot = tab === "colours" || tab === "pack" ? null : tab;
  // On the turntable he wears the pack while they're choosing one, or if it stays on around the house.
  const { kit: _k, rider: _r, ...bare } = mini;
  const worn = useMemo(() => (tab === "pack" || kit.home ? { ...bare, kit } : (bare as Mini)), [JSON.stringify(bare), tab, kit]); // eslint-disable-line react-hooks/exhaustive-deps
  // He always faces you. Picking a pack has him turn right round once to show it off, and end up facing you again.
  useEffect(() => { if (tab === "pack") stage.current?.round(); }, [tab, kit.pack]);
  // Every choice pictured on your own mini, in your own colours.
  const shown = useMemo(() => (slot ? inSlot(slot).map((g) => ({ g, mini: { ...bare, [slot]: g.id.split(":")[1], ...(slot !== "aura" && { aura: "none" }), ...(slot !== "back" && { back: "none" }) } as Mini })) : []), [slot, mini]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    setStuck(false);
    const r = await change({ look: { ...look, mini, kit } });
    setBusy(false);
    if (!r.ok) return setStuck(true);
    stage.current?.act("hop");
    speak("proud");
    say(pick("mini", MOON.mini), "cheer");
    await onSaved();
  };
  const last = locked.at(-1);
  return (
    <div className="shop">
      <div className="booth">
        <MiniStage mini={worn} still={still} onStage={(s) => { stage.current = s; if (tab === "pack") s?.round(); }} />
        <Voice /><div className="acts"><button onClick={() => { set(shuffle(stats)); stage.current?.act("spin"); speak("giggle"); }}>Surprise me</button>{!same && <button onClick={() => { setMini(look.mini); setKit(look.kit); }}>Undo</button>}</div>
      </div>
      <div className="choose">
        <Pick label="What to change" value={tab} options={TABS.map((t) => [t, t === "colours" ? "Colours" : t === "pack" ? SLOT_NAME.pack : SLOT_NAME[t as MiniSlot]])} onPick={setTab} />
        {slot ? (
          <div className="racks">
            {shown.map(({ g, mini: m }) => {
              const got = owns(g.id, stats);
              const way = toGet(g, stats);
              return (
                <button key={g.id} className={got ? undefined : "locked"} aria-pressed={mini[slot] === g.id.split(":")[1]} onClick={() => { set({ [slot]: g.id.split(":")[1] }); sound("pop"); }}>
                  <MiniPic mini={m} kind={slot === "back" || slot === "aura" || slot === "wheel" ? "full" : "face"} px={200} />
                  <b>{g.name}</b>{!got && <small>{g.need.dust !== undefined ? `${g.need.dust} dust` : way.how}</small>}
                  {!got && way.done > 0 && way.done < 1 && <i><u style={{ width: `${way.done * 100}%` }} /></i>}
                </button>
              );
            })}
          </div>
        ) : tab === "pack" ? <Packing kit={kit} set={(c) => setKit((k) => ({ ...k, ...c }))} mini={bare as Mini} stats={stats} /> : <Tints mini={mini} set={set} />}
      </div>
      <div className="till">
        {last ? <Price g={item(last)!} stats={stats} dust={dust} busy={busy} buy={async (id) => { setBusy(true); if (await buy(id)) { stage.current?.act("spin"); sound("bells"); speak("wow"); } setBusy(false); }} />
          : <button className="b pri" disabled={same || busy} onClick={() => void save()}>{busy ? "Tightening bolts" : same ? "Looking sharp" : "Save my Georgie"}</button>}
        {stuck && <p className="trouble" role="alert">That didn't save. Try again in a moment.</p>}
      </div>
    </div>
  );
}
