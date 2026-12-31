import { useEffect, useRef, useState } from "react";
import { BOUGHT, DESIGNS, mayHang, MOVING, PLACE_BACKS, season, TONES, TWO_TONE, type Backdrop as Back } from "../lib/home/backdrop";
import { item, type Stats } from "../lib/home/goods";
import { placeName } from "../lib/home/trips";
import { sendMedia } from "./api";
import { BackPic } from "./Backdrop";
import { isMoving } from "./backpaint";
import { Pick } from "./bits";
import { tr } from "./lang";
import { Drawer } from "./Marks";
import { shrink, WHY } from "./share";
import { buzz } from "./sound";

/**
 * What's behind a chat. The chat itself is the picture of it: whatever's tapped goes up behind the real messages straight away, and nobody
 * else sees anything till "Use this one".
 */
type Side = "all" | "me";
type Tab = "simple" | "moving" | "photo" | "places" | "store";
const WHYNOT: Record<string, string> = { "slow down": "That's plenty of redecorating for now, partner. Try again later.", wait: "They haven't turned messages on yet.", shut: "You two aren't friends right now, so only yours can be changed.", barred: "You've blocked them, so only yours can be changed." };
const tabOf = (b: Back | null): Tab => (!b ? "simple" : b.k === "photo" ? "photo" : b.k.startsWith("place:") ? "places" : (BOUGHT as readonly string[]).includes(b.k) ? "store" : MOVING.some(([k]) => k === b.k) ? "moving" : "simple");
const alike = (a: Back | null, b: Back | null) => JSON.stringify(a) === JSON.stringify(b);
export type Trying = { side: Side; b: Back | null };
export function PaperSheet({ shared, own, everybody, plain, stats, onTry, hang, done, close }: {
  /** The one they all see, and theirs alone, which goes on top. */ shared: Back | null; own: Back | null;
  /** What "everybody" is called here, or nothing if it isn't theirs to change. */ everybody: string;
  /** What this one looks like with nothing up. */ plain: string;
  stats: Stats; onTry(t: Trying | null): void; hang(b: Back | null, forAll: boolean): Promise<string>; done(line: string): void; close(): void;
}) {
  const [side, setSide] = useState<Side>(!everybody || own ? "me" : "all");
  const [draft, setDraft] = useState<Record<Side, Back | null>>({ all: shared, me: own });
  const now = draft[side];
  const [tab, setTab] = useState<Tab>(() => tabOf(now));
  const [tone, setTone] = useState<[string, string]>(() => (now?.c && now.c2 ? [now.c, now.c2] : [TONES[0][1], TONES[0][2]]));
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const tryOn = useRef(onTry);
  tryOn.current = onTry;
  useEffect(() => { tryOn.current({ side, b: now }); }, [side, now]);
  useEffect(() => () => tryOn.current(null), []);
  useEffect(() => { const el = strip.current, on = el?.querySelector<HTMLElement>("[aria-pressed=true]"); if (el) el.scrollLeft = on ? on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 : 0; }, [tab, side]);
  const put = (b: Back | null) => { setLine(""); if (b?.c && b.c2) setTone([b.c, b.c2]); setDraft((d) => ({ ...d, [side]: b })); };
  const paint = (c: string, c2: string) => put({ k: now && TWO_TONE.includes(now.k) ? now.k : "fade", c, c2 });
  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true); setLine("Getting your picture ready.");
    const p = await shrink(f, 2000);
    const up = typeof p === "string" ? { ok: false as const, error: p } : await sendMedia(p.blob, { w: p.w, h: p.h, hush: true });
    setBusy(false);
    if (!up.ok) return setLine(WHY[up.error] ?? WHY.unavailable);
    put({ k: "photo", photo: up.id, dim: 25 });
  };
  const same = alike(now, side === "me" ? own : shared) && (side === "me" || !own);
  const save = async () => {
    setBusy(true); setLine("");
    const e = await hang(now, side === "all");
    setBusy(false);
    if (e) return setLine(WHYNOT[e] ?? "That didn't go up. Try again in a moment.");
    buzz(12);
    done(side === "all" ? (now ? "It's up, and everybody here can see it." : "It's down, for everybody here.") : now ? "It's up. Only you can see it." : "Yours is down.");
    close();
  };
  const tile = (b: Back | null, title: string, locked = "") => <button key={b?.k ?? "none"} type="button" aria-pressed={!locked && (now?.k ?? "") === (b?.k ?? "")} className={locked ? "locked" : undefined} onClick={() => (locked ? setLine(locked) : put(b && TWO_TONE.includes(b.k) ? { ...b, c: tone[0], c2: tone[1] } : b))}><span>{b ? <BackPic b={b} /> : side === "me" && shared ? <BackPic b={shared} /> : <i className="rmnone" />}{locked && <u aria-hidden="true" />}</span><b>{title}</b></button>;
  const toned = (k: string): Back => ({ k, c: tone[0], c2: tone[1] });
  const places = [...PLACE_BACKS].sort((a, b) => Number(mayHang({ k: b }, stats)) - Number(mayHang({ k: a }, stats)));
  const tabs: [Tab, string][] = [["simple", "Simple"], ["moving", "Moving"], ["photo", "My photo"], ...(side === "me" ? [["places", "Places"], ["store", "From the Store"]] as [Tab, string][] : [])];
  return (
    <Drawer title="Background" close={close} className="chpaper" see>
      {everybody && <Pick<Side> label="Who sees it" value={side} options={[["all", everybody], ["me", "Only me"]]} onPick={(s) => { setSide(s); setTab(tabOf(draft[s])); setLine(""); }} />}
      <div className="chips looktabs" role="group" aria-label="Kinds of background">{tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={k === tab} onClick={() => { setTab(k); setLine(""); }}>{l}</button>)}</div>
      <div className="backs chrow" ref={strip} key={`${tab}${side}`}>
        {tab !== "photo" && tile(null, side === "me" && everybody ? "Same as theirs" : side === "me" && shared ? "Same as everybody" : plain)}
        {(tab === "simple" ? DESIGNS : tab === "moving" ? MOVING : []).map(([k, n]) => tile(toned(k), n))}
        {tab === "places" && places.map((k) => tile({ k }, placeName(k.slice(6)), mayHang({ k }, stats) ? "" : "That letter hasn't been delivered yet. Georgie's trips are in My Georgie."))}
        {tab === "store" && BOUGHT.map((k) => { const g = item(`backdrop:${k}`)!; return tile({ k }, g.name, mayHang({ k }, stats) ? "" : `That one's in the Store, for ${g.need.dust} Moon Dust.`); })}
        {tab === "photo" && <>{now?.k === "photo" && tile(now, "This one")}<button type="button" className="chadd" disabled={busy} onClick={() => file.current?.click()}><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></span><b>{now?.k === "photo" ? "Another photo" : "Pick a photo"}</b></button></>}
      </div>
      {(tab === "simple" || tab === "moving") && <div className="tones chtones" role="group" aria-label="Colours">
        {TONES.map(([n, c, c2]) => <button key={n} type="button" aria-label={n} aria-pressed={Boolean(now?.c) && tone[0] === c && tone[1] === c2} style={{ background: `linear-gradient(135deg,${c} 50%,${c2} 50%)` }} onClick={() => paint(c, c2)} />)}
        <label className="chhue" style={{ background: tone[0] }}><input type="color" aria-label={`${tr("Background")}. ${tr("Any colour")}`} value={tone[0]} onChange={(e: { target: { value: string } }) => paint(e.target.value, tone[1])} /></label>
        <label className="chhue" style={{ background: tone[1] }}><input type="color" aria-label={`${tr("Second colour")}. ${tr("Any colour")}`} value={tone[1]} onChange={(e: { target: { value: string } }) => paint(tone[0], e.target.value)} /></label>
      </div>}
      {tab === "photo" && now?.k !== "photo" && <p className="fine">{side === "all" ? "They'll see it too. If you take it down, it's deleted." : "Only you ever see it. When you take it down, it's deleted."}</p>}
      {now && !TWO_TONE.includes(now.k) && now.k !== "moon" && tab === tabOf(now) && <div className="sliders">
        <label><span>Darker</span><input type="range" min={0} max={70} value={now.dim ?? 0} onChange={(e: { target: { value: string } }) => put({ ...now, dim: Number(e.target.value) })} /></label>
        {!isMoving(now.k) && !season(now.k) && <label><span>Softer</span><input type="range" min={0} max={20} value={now.blur ?? 0} onChange={(e: { target: { value: string } }) => put({ ...now, blur: Number(e.target.value) })} /></label>}
      </div>}
      {line && <p className="fine" role="status">{line}</p>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="chfoot"><button type="button" className="b pri wide-b" disabled={busy || same} onClick={() => void save()}>{same ? "That's the one that's up" : now ? "Use this one" : "Take it down"}</button></div>
    </Drawer>
  );
}
/** What goes behind a chat: what they're trying on, or theirs, or everybody's. */
export const wallOf = (t: Trying | null, own: Back | null | undefined, shared: Back | null | undefined): Back | null => (t ? (t.side === "me" ? t.b ?? shared : t.b) : own ?? shared) ?? null;
