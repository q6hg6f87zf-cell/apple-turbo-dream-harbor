import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BOUGHT, BUBBLE_PICKS, comingUp, DESIGNS, ICON_STYLES, inkOn, isPale, mayHang, MOVING, SEASONS, season, TINT_PICKS, TONES, TWO_TONE, type Backdrop as Back, type Role } from "../lib/home/backdrop";
import { item, type Stats } from "../lib/home/goods";
import { LEGS } from "../lib/home/journey";
import type { Settings } from "../lib/home/settings";
import type { Look } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import { homeDay } from "../lib/home/zone";
import { change, desk, fire, getFire, sendMedia } from "./api";
import { Backdrop, BackPic } from "./Backdrop";
import { Pick, Sheet, Wordmark } from "./bits";
import { isMoving } from "./backpaint";
import { APPS, START_LAYOUT, type App } from "./content";
import { Lever } from "./fields";
import { tr } from "./lang";
import { shrink, WHY } from "./share";
import type { Spot } from "./skymap";
import { useSpot } from "./spot";

export type Where = "home" | "chat" | "fire";
const KEY = { home: "wallHome", chat: "wallChat", fire: "wallFire" } as const;
type Tab = "simple" | "moving" | "places" | "store" | "photo" | "seasons";
const MOON: Back = { k: "moon" };
const same = (a: Back | null, b: Back | null) => (a?.k ?? "") === (b?.k ?? "");
const tabOf = (b: Back | null): Tab => (!b || b.k === "moon" ? "simple" : b.k === "photo" ? "photo" : b.k.startsWith("place:") ? "places" : b.k.startsWith("season:") ? "seasons" : (BOUGHT as readonly string[]).includes(b.k) ? "store" : MOVING.some(([k]) => k === b.k) ? "moving" : "simple");
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(document.documentElement.lang || [], { month: "long", day: "numeric", timeZone: "UTC" });
/** A role, wherever somebody's name is. */
export const RoleTag = ({ n, c }: { n: string; c: string }) => <em className="role" translate="no" style={{ "--rc": c } as CSSProperties}>{n}</em>;
/** Any colour they like, from the phone's own picker, or one of ours. */
function Colours({ label, value, picks, onPick }: { label: string; value: string; picks: string[]; onPick(c: string): void }) {
  return (
    <div className="colours" role="group" aria-label={label}>
      {picks.map((c) => <button key={c} type="button" style={{ background: c }} aria-pressed={c === value} aria-label={c} onClick={() => onPick(c)} />)}
      <label className={value && !picks.includes(value) ? "ownhue on" : "ownhue"} style={value && !picks.includes(value) ? { background: value } : undefined}><input type="color" aria-label={`${tr(label)}. ${tr("Any colour")}`} value={value || picks[0]} onChange={(e: { target: { value: string } }) => onPick(e.target.value)} /></label>
    </div>
  );
}

type Props = {
  at: Where; close(): void; settings: Settings; look: Look; owner: boolean; name: string; stats: Stats; spot: Spot & { name: string } | null; still: boolean; art(a: App): ReactNode; refresh(): Promise<void>; toStore(use: (id: string) => void): void; go(p: string): void;
  /** What the campfire has on for everybody. */ camp: { back: Back | null; auto: boolean } | null; campChanged(): void;
};
/** Wallpapers, app icons, and the colour you talk in. Everything here saves the moment it's tapped. */
export function Looks({ at, close, settings, look, owner, name, stats, spot, still, art, refresh, toStore, go, camp, campChanged }: Props) {
  useSpot("looks");
  const [where, setWhere] = useState<Where>(at);
  /** At the campfire Brent can hang one for everybody. Anybody can hang one only they see. */
  const [all, setAll] = useState(owner && at === "fire");
  const forAll = where === "fire" && all;
  const [walls, setWalls] = useState({ home: settings.wallHome, chat: settings.wallChat, fire: settings.wallFire });
  const [everybody, setEverybody] = useState(camp ?? { back: null, auto: true });
  useEffect(() => { if (camp) return setEverybody(camp); if (where !== "fire") return; let old = false; void getFire().then((f) => { if (f && !old) setEverybody({ back: f.back, auto: f.auto }); }); return () => { old = true; }; }, [camp, where]);
  const [icons, setIcons] = useState(settings.icons);
  const [tint, setTint] = useState(settings.tint);
  const [bubble, setBubble] = useState(look.bubble);
  const now = forAll ? everybody.back : walls[where];
  const [tab, setTab] = useState<Tab>(() => (owner && at === "fire" ? "seasons" : tabOf(now)));
  const [tone, setTone] = useState<[string, string]>(() => (now?.c && now.c2 ? [now.c, now.c2] : [TONES[0][1], TONES[0][2]]));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = strip.current; const on = el?.querySelector<HTMLElement>("[aria-pressed=true]"); if (el && on) el.scrollTo({ left: on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 }); }, [tab, where, all]);
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const owed = useRef<(() => Promise<unknown>) | null>(null);
  /** Sliders and colour pickers send a hundred changes a second. Only the one they stop on is worth keeping. */
  const save = useCallback((job: () => Promise<{ ok: boolean }>, soon = false) => {
    clearTimeout(later.current);
    const send = async () => { owed.current = null; const r = await job(); setNote(r.ok ? "" : "That didn't save, so nothing has changed. Try again in a moment."); if (r.ok) await refresh(); };
    if (soon) { owed.current = send; later.current = setTimeout(() => void send(), 450); } else void send();
  }, [refresh]);
  useEffect(() => () => { clearTimeout(later.current); void owed.current?.(); }, []);

  const hang = (b: Back | null, soon = false) => {
    setNote("");
    if (b?.c && b.c2) setTone([b.c, b.c2]);
    if (forAll) { setEverybody({ back: b, auto: false }); return save(async () => { const r = await fire({ do: "back", back: b }); if (r.ok) campChanged(); return r; }, soon); }
    setWalls((w) => ({ ...w, [where]: b }));
    save(() => change({ settings: { [KEY[where]]: b } }), soon);
  };
  const both = () => { const other = where === "home" ? "chat" : "home"; const b = walls[where as "home" | "chat"]; setWalls((w) => ({ ...w, [other]: b })); save(() => change({ settings: { [KEY[other]]: b } })); setNote(other === "chat" ? "Tyrone's chat has it too now." : "Your home screen has it too now."); };
  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true); setNote("Hanging your picture.");
    const p = await shrink(f, 2200);
    if (typeof p === "string") { setBusy(false); return setNote(WHY[p]); }
    const up = await sendMedia(p.blob, { w: p.w, h: p.h, paper: true });
    setBusy(false);
    if (!up.ok) return setNote(WHY[up.error] ?? WHY.unavailable);
    hang({ k: "photo", photo: up.id, dim: 20 });
  };
  const paint = (c: string, c2: string, soon = false) => { setTone([c, c2]); hang({ k: now && TWO_TONE.includes(now.k) ? now.k : "fade", c, c2 }, soon); };
  const tabs: [Tab, string][] = [...(forAll ? [["seasons", "The year"] as [Tab, string]] : []), ["simple", "Simple"], ["moving", "Moving"], ["places", "Places"], ["store", "From the Store"], ["photo", "My photo"]];
  const tile = (b: Back | null, title: string, sub = "", locked?: () => void, sold = false) => {
    const on = !locked && (b ? same(b, now) && (!forAll || !everybody.auto) : !now && !(forAll && everybody.auto));
    return <button key={b?.k ?? "none"} type="button" aria-pressed={on} className={locked ? sold ? "forsale" : "locked" : undefined} onClick={() => (locked ? locked() : hang(b && TWO_TONE.includes(b.k) ? { ...b, c: tone[0], c2: tone[1] } : b))}><span>{b ? <BackPic b={b} /> : <i className="justfire" />}{locked && !sold && <u aria-hidden="true" />}</span><b>{title}</b>{sub && <small>{sub}</small>}</button>;
  };
  const toned = (k: string): Back => ({ k, c: tone[0], c2: tone[1] });
  const shown = where === "fire" ? walls.fire && !forAll ? walls.fire : everybody.back : now ?? MOON;
  const next = useMemo(() => (forAll ? comingUp(homeDay(), 5) : []), [forAll]);
  return (
    <Sheet title="Wallpaper and icons" className="lookbook" close={close}>
      <Pick<Where> label="Where" value={where} options={[["home", "Home"], ["chat", "Tyrone"], ["fire", "Campfire"]]} onPick={(w) => { setWhere(w); setNote(""); setAll(owner && w === "fire"); setTab(owner && w === "fire" ? "seasons" : tabOf(walls[w])); }} />
      {where === "fire" && owner && <Pick<"all" | "me"> label="Who sees it" value={all ? "all" : "me"} options={[["all", "For everybody"], ["me", "Only me"]]} onPick={(v) => { setAll(v === "all"); setTab(v === "all" ? "seasons" : tabOf(walls.fire)); }} />}
      <Peek where={where} b={shown} icons={icons} tint={tint} bubble={bubble} spot={spot} still={still} art={art} name={name} />
      {note && <p className="fine mid" role="status">{note}</p>}
      <div className="chips looktabs" ref={strip} role="group" aria-label="Kinds of wallpaper">{tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={k === tab} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "seasons" && forAll && <>
        <Lever on={everybody.auto} flip={(on) => { setNote(""); if (on) { setEverybody({ back: everybody.back, auto: true }); save(async () => { const r = await fire({ do: "back", back: "calendar" }); if (r.ok) campChanged(); return r; }); } else hang(everybody.back); }}>Follow the calendar</Lever>
        <p className="fine">Changes by itself, on Alberta time. Tap any of these to put it up right now instead.</p>
        <div className="backs">{SEASONS.map((s) => tile({ k: `season:${s.id}` }, s.name, s.when))}{tile(null, "Just the fire", "The everyday look")}</div>
        <p className="fine"><b>Coming up:</b> {next.map((n, i) => <span key={n.from}>{i > 0 && ", "}<span>{season(`season:${n.id}`)!.name}</span> <span translate="no">({day(n.from)})</span></span>)}</p>
      </>}
      {tab === "simple" && <div className="backs">{where !== "fire" ? tile(MOON, "Tyrone's moon", "In 3D") : tile(null, forAll ? "Just the fire" : "Same as everybody", forAll ? "The everyday look" : "Whatever Brent's put up")}{DESIGNS.map(([k, n]) => tile(toned(k), n))}</div>}
      {tab === "moving" && <div className="backs">{MOVING.map(([k, n]) => tile(toned(k), n))}</div>}
      {(tab === "simple" || tab === "moving") && <>
        <h3>Colours</h3>
        <div className="tones">{TONES.map(([n, c, c2]) => <button key={n} type="button" aria-label={n} aria-pressed={tone[0] === c && tone[1] === c2} style={{ background: `linear-gradient(135deg,${c} 50%,${c2} 50%)` }} onClick={() => paint(c, c2)} />)}</div>
        <div className="row2 mix"><label><input type="color" value={tone[0]} onChange={(e: { target: { value: string } }) => paint(e.target.value, tone[1], true)} /><span>Background</span></label><label><input type="color" value={tone[1]} onChange={(e: { target: { value: string } }) => paint(tone[0], e.target.value, true)} /><span>Second colour</span></label></div>
      </>}
      {tab === "places" && <>
        <p className="fine">{forAll ? "Everywhere Georgie's journey goes." : "Everywhere Georgie's delivered a letter. Bring him to a new place, finish its letter, and you can hang it here."}</p>
        {LEGS.map((l) => <div key={l.n}><h3>{`Chapter ${l.n}`}</h3><div className="backs quad">{l.places.map((p) => { const b: Back = { k: `place:${p}` }; return tile(b, placeName(p), "", mayHang(b, stats) ? undefined : () => setNote("That letter hasn't been delivered yet. Georgie's trips are in My Georgie.")); })}</div></div>)}
      </>}
      {tab === "store" && <>
        <div className="backs">{BOUGHT.map((k) => { const b: Back = { k }; const g = item(`backdrop:${k}`)!; const own = mayHang(b, stats); return tile(b, g.name, own ? "Yours" : `${g.need.dust} Moon Dust`, own ? undefined : () => toStore((id) => { void refresh().then(() => hang({ k: id.slice(9) })); }), true); })}</div>
        <p className="fine">{spot ? <><span>The stars are the real ones, over</span> <span translate="no">{spot.name}</span>, <span>where they are tonight. A constellation lights up every few seconds, and the moon's there when it's really up.</span></> : "The stars are the real ones over where you live."}</p>
      </>}
      {tab === "photo" && <>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="b pri" disabled={busy} onClick={() => file.current?.click()}>{busy ? "One moment" : now?.k === "photo" ? "Pick a different photo" : "Pick a photo"}</button>
        <p className="fine">{forAll ? "Everybody at the campfire will see it." : "Only you ever see it. When you take it down, it's deleted."}</p>
      </>}
      {now && !TWO_TONE.includes(now.k) && now.k !== "moon" && !(forAll && everybody.auto) && <div className="sliders">
        <label><span>Darker</span><input type="range" min={0} max={70} value={now.dim ?? 0} onChange={(e: { target: { value: string } }) => hang({ ...now, dim: Number(e.target.value) }, true)} /></label>
        {!isMoving(now.k) && !season(now.k) && <label><span>Softer</span><input type="range" min={0} max={20} value={now.blur ?? 0} onChange={(e: { target: { value: string } }) => hang({ ...now, blur: Number(e.target.value) }, true)} /></label>}
      </div>}
      {where !== "fire" && !same(walls.home ?? MOON, walls.chat ?? MOON) && <button type="button" className="b sec wide-b" onClick={both}>{where === "home" ? "Use this one in Tyrone's chat too" : "Use this one on my home screen too"}</button>}
      {where === "home" && <>
        <h3>App icons</h3>
        <div className="iconpick">{ICON_STYLES.map(([k, n]) => <button key={k} type="button" aria-pressed={icons === k} data-icons={k} style={{ "--tint": tint } as CSSProperties} onClick={() => { setIcons(k); save(() => change({ settings: { icons: k } })); }}><span>{(["club", "fire", "stories", "stars"] as App[]).map((a) => <i key={a} className={`tile i-${a}`}><span>{art(a)}</span></i>)}</span><b>{n}</b></button>)}</div>
        {icons === "tint" && <Colours label="Icon colour" value={tint} picks={TINT_PICKS} onPick={(c) => { setTint(c); save(() => change({ settings: { tint: c } }), true); }} />}
      </>}
      {where === "fire" && <>
        <h3>The colour you talk in</h3>
        <p className="fine">Everybody sees your messages in it. The words turn dark or light by themselves so they're always readable.</p>
        <Colours label="Message colour" value={bubble || BUBBLE_PICKS[0]} picks={BUBBLE_PICKS} onPick={(c) => { const b = c === BUBBLE_PICKS[0] ? "" : c; setBubble(b); save(() => change({ look: { ...look, bubble: b } }), true); }} />
        {owner && <button type="button" className="b sec wide-b" onClick={() => { close(); go("you"); }}>Roles are on your desk, in You</button>}
      </>}
    </Sheet>
  );
}
export const dye = (c: string | undefined): CSSProperties | undefined => (c ? ({ "--bub": c, "--bubink": inkOn(c) } as CSSProperties) : undefined);
/** A small phone with their choices on it. */
function Peek({ where, b, icons, tint, bubble, spot, still, art, name }: { where: Where; b: Back | null; icons: string; tint: string; bubble: string; spot: Spot | null; still: boolean; art(a: App): ReactNode; name: string }) {
  const apps = START_LAYOUT.pages[0].filter((a): a is string => typeof a === "string" && Boolean(a)).slice(0, 8) as App[];
  return (
    <div className={`peek${isPale(b) ? " pale" : ""}`} data-icons={icons} style={{ "--tint": tint } as CSSProperties} aria-hidden="true">
      <div className="glasspane">
        {b && b.k !== "moon" ? <Backdrop b={b} spot={spot} still={still} /> : b ? <div className="backdrop"><img src="/camp/w-moon.webp" alt="" /></div> : <div className="backdrop justfire" />}
        {where === "home" ? <><div className="minimark"><Wordmark /></div><div className="minis">{apps.map((a) => <i key={a} className={`tile i-${a}`}><span>{art(a)}</span><small>{APPS[a]}</small></i>)}</div><div className="minidock">{(START_LAYOUT.dock as App[]).map((a) => <i key={a} className="dk"><span>{art(a)}</span></i>)}</div></>
          : where === "chat" ? <div className="talk"><p className="him">Evening, partner. What's on your mind?</p><p className="mine2">Just admiring the view.</p><p className="him">It'll do. I had it swept.</p></div>
          : <div className="talk"><p className="them">Who's bringing the marshmallows?</p><p className={bubble ? "mine2 dyed" : "mine2"} style={dye(bubble)}><span>I've got two bags.</span></p><p className="him">Three, if you count the one <span translate="no">{name}</span> already ate.</p></div>}
      </div>
    </div>
  );
}

// ---- Brent's: making roles and handing them out ----
export type RoleRow = Role & { who: { u: string; name: string }[] };
export const getRoles = async (): Promise<RoleRow[] | null> => { const r = await desk(undefined, "roles"); return r.ok ? (r.roles as RoleRow[]) : null; };
