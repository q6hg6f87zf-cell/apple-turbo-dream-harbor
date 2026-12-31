import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { A_DAY, KILN, MOST_PROMPT, MOST_REFS, MOST_ROUGH, plainOrder, pullPicture, RATIOS, SIZES, soon, STYLES, wide, type Kind, type Made, type Order, type Quota, type Ratio, type Size, type Style } from "../lib/home/images";
import { fire, fixPrompt, getPictures, isPractice, lighten, mediaUrl, sendMedia } from "./api";
import { Fold, Icon, Sheet } from "./bits";
import { tr } from "./lang";
import { draft } from "./now";
import { keep, shrink, WHY } from "./share";
import { buzz } from "./sound";
import { pinUp } from "./walls";
import { refresh, useWorks, type Work } from "./works";

const up = (s: Size) => s.toUpperCase();
/** Hours and minutes to go, then minutes and seconds. Tells the page when it's time to look again. */
export function Until({ at, done }: { at: string; done(): void }) {
  const [now, setNow] = useState(Date.now());
  const left = Math.max(0, Date.parse(at) - now);
  const close = left < 3_600_000;
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), close ? 1000 : 15_000); return () => clearInterval(t); }, [close]);
  const over = left <= 0;
  useEffect(() => { if (over) done(); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const [h, m, s] = [Math.floor(left / 3_600_000), Math.floor(left / 60_000) % 60, Math.floor(left / 1000) % 60];
  return <span className="until" translate="no">{h ? `${h} h ${m} min` : `${m}:${String(s).padStart(2, "0")}`}</span>;
}
export const leftLine = (q: Quota, s: Size) => (q.free ? "No limit for you" : q.remaining[s] === 1 ? "1 left today" : q.remaining[s] ? `${q.remaining[s]} left today` : "None left today");
/** Is there still one to be had at this size? Only ever a hint: the server decides. */
const some = (q: Quota | null, s: Size) => (q ? !soon(q, s) && (q.free || q.remaining[s] > 0) : s === "1k" || A_DAY[s] > 0);
/** The size to make it at when nobody's picked one: the everyday one, or the big one if that's all that's left. Null when the day's are gone. */
export const nextSize = (q: Quota | null): Size | null => (some(q, "1k") ? "1k" : some(q, "2k") ? "2k" : null);

const ASKS: Record<Kind, { title: string; ask: string; hint: string }> = {
  new: { title: "Make a picture", ask: "What's in it?", hint: "A bull moose asleep on a porch swing, snow coming down, one lamp on" },
  like: { title: "Make a picture", ask: "What's in it?", hint: "Him, but riding a rocket over the harbour at night" },
  change: { title: "Change a picture", ask: "What should change?", hint: "Make it red" },
  sketch: { title: "Bring it to life", ask: "What did you draw?", hint: "A moose on roller skates" },
};
/** Where a picture starts: the words, a hand with the words, what it goes by, its shape and its size. */
export function Maker({ close, make, again }: { close(): void; make(a: Order): void; /** An order to start from. */ again?: Order | null }) {
  const { quota: q, busy, on, paused } = useWorks();
  const [kind, setKind] = useState<Kind>(again?.kind ?? "new");
  const [refs, setRefs] = useState<string[]>(again?.refs ?? []);
  const [style, setStyle] = useState<Style>(again?.style ?? "");
  const [words, setWords] = useState(() => again?.prompt ?? draft.get("picture"));
  const [ratio, setRatio] = useState<Ratio>(again?.ratio ?? "1:1");
  const [want, setWant] = useState<Size>(again?.size ?? "1k");
  const [fixing, setFixing] = useState(false);
  const [adding, setAdding] = useState("");
  const [before, setBefore] = useState("");
  const [note, setNote] = useState("");
  const [mine, setMine] = useState<Made[] | null>(null);
  const [big, setBig] = useState<Made | null>(null);
  const sent = useRef(false);
  const file = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const set = kind === "change" || kind === "sketch";
  /** Loads another order into the page, as if they'd filled it in. */
  const take = (o: Order) => { setKind(o.kind); setRefs(o.refs); setStyle(o.style); setWords(o.prompt); setRatio(o.ratio); setWant(o.size); setBefore(""); setNote(""); setBig(null); top.current?.closest("dialog")?.scrollTo(0, 0); };
  const add = async (l: FileList | null) => {
    for (const x of [...(l ?? [])].slice(0, MOST_REFS - refs.length)) {
      setAdding("Opening your photo.");
      const p = await shrink(x, 1600);
      if (typeof p === "string") { setAdding(WHY[p]); return; }
      const up2 = await sendMedia(p.blob, { w: p.w, h: p.h });
      if (!up2.ok) { setAdding(WHY[up2.error] ?? WHY.unavailable); return; }
      setRefs((r) => [...r, up2.id].slice(0, MOST_REFS));
      setKind("like");
    }
    setAdding("");
  };
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { if (!set) draft.set("picture", words); }, [words, set]);
  // If that size runs out, or was never there, step over to the one that's left.
  const size: Size = some(q, want) ? want : some(q, "1k") ? "1k" : some(q, "2k") ? "2k" : want;
  const none = Boolean(q) && !SIZES.some((s) => some(q, s));
  const fix = async () => {
    if (fixing || !words.trim()) return;
    setFixing(true);
    setNote("Finding better words.");
    const r = await fixPrompt(words.slice(0, MOST_ROUGH), kind);
    setFixing(false);
    if (!r.ok) return setNote(r.error === "slow down" ? "That's a lot of fixing, partner. Give it an hour." : r.error === "asleep" ? "My thinking's switched off till Brent plugs it in." : "Couldn't find the words just now. Yours still work.");
    setBefore(words);
    setWords(String(r.prompt));
    setNote("There. Change anything you like.");
  };
  /** A drawing says plenty by itself. Everything else needs words. */
  const said = words.trim() || (kind === "sketch" ? tr("What's drawn here.") : "");
  const go = () => { if (sent.current || busy || none || paused || !said) return; sent.current = true; make({ prompt: said, size, ratio, kind, refs, style }); if (!set) draft.set("picture", ""); };
  const t = ASKS[kind];
  if (paused) return <Sheet title={KILN} close={close} className="maker"><div className="shutfor"><i /><h3>Closed for upgrades</h3><p>We're making the Nightkiln better, partner. It'll be lit again soon. Everything you've made is safe right here.</p></div><Fold title="Your pictures" open><Mine list={mine} load={() => void getPictures(true).then((r) => setMine(r?.mine ?? []))} open={setBig} /></Fold>{big && <Viewer photo={big.photo} prompt={big.prompt} close={() => setBig(null)} />}</Sheet>;
  return (
    <Sheet title={t.title} close={close} className="maker">
      <div ref={top} className="kiln"><i /><span><b translate="no">{KILN}</b> <span>Creative Engine</span></span></div>
      {set && refs[0] && <div className="from3"><img src={mediaUrl(refs[0], true)} alt={kind === "sketch" ? "Your drawing" : "The picture you're changing"} /><button className="link" onClick={() => { setKind("new"); setRefs([]); }}>Start from nothing instead</button></div>}
      <label className="paper"><b>{t.ask}</b><textarea autoFocus rows={set ? 3 : 5} maxLength={MOST_PROMPT} value={words} placeholder={t.hint} onChange={(e: { target: { value: string } }) => { setWords(e.target.value); setBefore(""); }} /></label>
      <div className="fixer"><button className="b sec" disabled={fixing || !words.trim()} onClick={() => void fix()}><Icon d="M5 19L15 9M14 4l1 2.5L17.5 7.5 15 8.5 14 11 13 8.5 10.5 7.5 13 6.5zM19 12l.6 1.4L21 14l-1.4.6L19 16l-.6-1.4L17 14l1.4-.6z" />{fixing ? "Fixing" : "Fix Prompt"}</button>{before && !fixing && <button className="link" onClick={() => { setWords(before); setBefore(""); setNote(""); }}>Put mine back</button>}{note && <span role="status">{note}</span>}</div>
      {!set && (
        <>
          <h3>Go by a photo</h3>
          <div className="refs">{refs.map((r) => <span key={r}><img src={mediaUrl(r, true)} alt="" /><button aria-label="Take the photo off" onClick={() => { const l = refs.filter((x) => x !== r); setRefs(l); if (!l.length) setKind("new"); }}><Icon d="M5 5l14 14M19 5L5 19" /></button></span>)}{refs.length < MOST_REFS && <button className="plus3" onClick={() => file.current?.click()}><Icon d="M12 5v14M5 12h14" /><span>{refs.length ? "Another" : "Add a photo"}</span></button>}</div>
          {adding ? <p className="fine" role="status">{adding}</p> : <p className="fine">{refs.length ? "Only photos that are yours, or that the people in them are fine with." : "Your dog, your truck, a place you love. It'll make the picture look like them."}</p>}
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e: { target: HTMLInputElement }) => { void add(e.target.files); e.target.value = ""; }} />
        </>
      )}
      <h3 id="look">Style</h3>
      <div className="chips" role="radiogroup" aria-labelledby="look"><button role="radio" aria-checked={!style} onClick={() => setStyle("")}>{kind === "change" ? "As it is" : "Up to the words"}</button>{STYLES.map(([s, name]) => <button key={s} role="radio" aria-checked={style === s} onClick={() => setStyle(s)}>{name}</button>)}</div>
      <h3 id="shape">Shape</h3>
      <div className="shapes" role="radiogroup" aria-labelledby="shape">{RATIOS.map(([r, name]) => <button key={r} role="radio" aria-checked={ratio === r} onClick={() => setRatio(r)}><i style={{ aspectRatio: r.replace(":", "/"), ...(wide(r) >= 1 ? { width: 34 } : { height: 34 }) }} /><b>{name}</b><small translate="no">{r}</small></button>)}</div>
      <h3 id="sharp">Size</h3>
      <div className="sizes" role="radiogroup" aria-labelledby="sharp">{SIZES.map((s) => <button key={s} role="radio" aria-checked={size === s} disabled={!some(q, s)} onClick={() => setWant(s)}><b translate="no">{up(s)}</b><span>{s === "2k" ? "Sharpest" : "Good for chat"}</span><small>{!q ? "\u2026" : soon(q, s) ? "Coming soon" : leftLine(q, s)}</small></button>)}</div>
      {q && !none && !some(q, "2k") && q.limits["2k"] > 0 && <p className="fine">{q.remaining["1k"] === 1 ? "That's your 2K for today. You've still got one at 1K." : `That's your 2K for today. You've still got ${q.remaining["1k"]} at 1K.`}</p>}
      {none && q ? <p className="allgone" role="status"><b>That's all of today's.</b> <span>More in</span> <Until at={q.resetAt} done={() => void refresh()} /></p>
        : <button className="b pri wide-b" disabled={busy || !said || !on} onClick={go}>{busy ? "One's developing" : !on && !isPractice() ? "Not switched on yet" : "Make it"}</button>}
      <p className="fine">Pictures are private till you share them. Brent can see what's been asked for, because it's his bill.</p>
      <Fold title="Your pictures"><Mine list={mine} load={() => void getPictures(true).then((r) => setMine(r?.mine ?? []))} open={setBig} /></Fold>
      {big && <Viewer photo={big.photo} prompt={big.prompt} close={() => setBig(null)}><button className="b sec" onClick={() => take(plainOrder({ prompt: "", kind: "change", refs: [big.photo], ratio: big.ratio, size: big.size }))}>Change it</button></Viewer>}
    </Sheet>
  );
}
function Mine({ list, load, open }: { list: Made[] | null; load(): void; open(m: Made): void }) {
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list) return <p className="soft" role="status">Getting them out.</p>;
  return list.length ? <ul className="wall">{list.map((m) => <li key={m.key}><button aria-label={m.prompt.slice(0, 120)} translate="no" onClick={() => open(m)}><img src={mediaUrl(m.photo, true)} alt="" loading="lazy" /></button></li>)}</ul> : <p className="soft">None yet. Every one you make is kept here.</p>;
}

/** A tile of film grain, made once and moved about. */
let speckle = "";
function grain(): string {
  if (speckle || typeof document === "undefined") return speckle;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  if (!x) return "";
  const d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.random() * 46; }
  x.putImageData(d, 0, 0);
  return (speckle = `url(${c.toDataURL()})`);
}
const STAGES: [seconds: number, words: string][] = [[0, "Reading your prompt..."], [3, "Composing the scene..."], [9, "Lighting and detail..."], [17, "Final touches..."], [40, "Taking its time. It's still going..."]];
/** There's no telling how far along it is, so this never pretends to know. It says what sort of thing is happening, by the clock. */
function Developing({ at, size, still }: { at: number; size: Size; still: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const words = [...STAGES].reverse().find(([s]) => (now - at) / 1000 >= s)?.[1] ?? STAGES[0][1];
  return (
    <div className={`dev${still ? " calm" : ""}`}>
      <i className="d1" /><i className="d2" /><i className="d3" /><i className="grain" style={{ backgroundImage: grain() }} /><i className="sweep" />
      <span className="devsize" translate="no">{up(size)}</span>
      <p role="status" key={words}>{words}</p>
    </div>
  );
}
const SORRY: Record<NonNullable<Work["why"]>, string> = {
  paused: "The Nightkiln's closed for upgrades, partner. It'll be lit again soon.",
  gone: "The picture that one starts from isn't there any more.",
  moderated: "The picture people wouldn't draw that one, partner. Try saying it another way.",
  prompt: "It couldn't make sense of that prompt. Try fewer words, or let Fix Prompt have a go.",
  crowded: "There's a crowd round the kiln. Give it a minute.",
  asleep: "The Nightkiln's gone cold. I've left Brent a note.",
  lost: "That one got lost on the way.",
  storage: "The picture came, but it wouldn't go in the album.",
  limit: "That's today's gone at that size.",
  tries: "That's a lot of goes for one day, partner. Try again tomorrow.",
  everyone: "The whole squad's used up today's film. It's back tomorrow.",
};
/** One card from start to finish. It's the picture's shape before there's a picture, so nothing jumps when it lands. */
export function PictureCard({ work, photo, prompt, ratio, still, grew, again, edit }: { work?: Work; photo?: string | null; prompt: string; ratio: Ratio; still: boolean; /** The card got taller. */ grew?(): void; /** Another go with the same words. */ again?(w: Work): void; /** The same order, open for changing. */ edit?(a: Order): void }) {
  const { quota, busy } = useWorks();
  const id = work?.photo ?? photo ?? "";
  const [src, setSrc] = useState("");
  const [state, setState] = useState<"" | "shown" | "broken">("");
  const [go, setGo] = useState(0);
  const [big, setBig] = useState(false);
  const [note, setNote] = useState("");
  // Only one that just developed gets the grand entrance. One from last week is simply there.
  const [fresh] = useState(Boolean(work));
  const box = useRef<HTMLDivElement>(null);
  const failed = work?.state === "failed";
  useEffect(() => {
    if (!id) return;
    let old = false;
    setState("");
    const url = `${mediaUrl(id)}${go && !isPractice() ? `&again=${go}` : ""}`;
    const i = new Image();
    // Decoded before it's put up, so it's whole the moment it appears.
    i.onload = () => void (i.decode?.() ?? Promise.resolve()).catch(() => undefined).then(() => { if (old) return; setSrc(url); setState("shown"); if (work) void lighten(id, i); });
    i.onerror = () => { if (!old) setState("broken"); };
    const see = () => { i.src = url; };
    if (work || typeof IntersectionObserver === "undefined" || !box.current) { see(); return () => { old = true; }; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); see(); } }, { rootMargin: "600px" });
    io.observe(box.current);
    return () => { old = true; io.disconnect(); };
  }, [id, go]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (failed || note) grew?.(); }, [failed, note]); // eslint-disable-line react-hooks/exhaustive-deps
  const may = work && some(quota, work.size) && !busy && work.why !== "tries" && work.why !== "everyone" && work.why !== "paused" && work.why !== "gone";
  return (
    <div className={`pcard${state === "shown" ? " in" : ""}${fresh ? " fresh" : ""}${still ? " calm" : ""}`} ref={box} tabIndex={-1}>
      <div className={`frame2${failed || state === "broken" ? " bad3" : ""}`} style={{ "--r": wide(ratio) } as Record<string, number>}>
        {failed ? (
          <div className="sorry" role="alert"><Icon d="M4 6h16v13H4zM4 16l5-5 3 3M15.5 9.5h.01M3 3l18 18" /><p>{SORRY[work.why ?? "lost"]}</p>{work.why !== "limit" && work.why !== "tries" && work.why !== "paused" && <small>It didn't count.</small>}<div>{may && work.why !== "moderated" && work.why !== "prompt" && again && <button className="b pri" onClick={() => again(work)}>Try again</button>}{edit && work.why !== "tries" && work.why !== "everyone" && work.why !== "paused" && <button className="b sec" onClick={() => edit(work)}>Change the words</button>}</div></div>
        ) : state === "broken" ? (
          <div className="sorry" role="alert"><p>That picture's safe, but it didn't load.</p><div><button className="b pri" onClick={() => setGo(go + 1)}>Load it again</button></div></div>
        ) : (
          <>
            {work && <Developing at={work.at} size={work.size} still={still} />}
            {src && <button className="shot" aria-label="Open the picture" onClick={() => setBig(true)}><img src={src} alt={prompt.slice(0, 300)} translate="no" onError={() => setState("broken")} /></button>}
          </>
        )}
      </div>
      {!failed && state !== "broken" && (
        <div className={`pbar${state === "shown" ? "" : " wait3"}`} inert={state === "shown" ? undefined : true}>
          <button onClick={() => { setNote(""); void keep({ id, kind: "photo", w: 0, h: 0, seconds: 0 }).then((ok) => setNote(ok ? "" : "That didn't save. Try again.")); }}><Icon d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />Save</button>
          <Share id={id} say={setNote} />
          <PinIt id={id} ratio={ratio} say={setNote} />
          {edit && <button onClick={() => edit(plainOrder({ prompt: "", kind: "change", refs: [id], ratio, size: work?.size }))}><Icon d="M4 20l4-1L19 8l-3-3L5 16z" />Change it</button>}
        </div>
      )}
      {note && <p className="fine" role="status">{note}</p>}
      {big && <Viewer photo={id} prompt={prompt} close={() => setBig(false)} />}
    </div>
  );
}
function Share({ id, say }: { id: string; say(s: string): void }) {
  const [did, setDid] = useState<"" | "busy" | "up">("");
  return <button disabled={did !== ""} onClick={async () => { setDid("busy"); const r = await fire({ do: "say", text: tr("Fresh out of the Nightkiln."), to: null, media: id }); setDid(r.ok ? "up" : ""); say(r.ok ? "It's up at the campfire." : "That didn't send. Try again."); }}><Icon d="M12 21c-4 0-6.5-2.5-6.5-6 0-3 2-4.5 3-7 .8 1 1.2 2 1.3 3C11.5 9 12 6 11 3c4 2 7.5 6.5 7.5 11.5C18.5 18.5 16 21 12 21z" />{did === "up" ? "Shared" : "Campfire"}</button>;
}
/** Straight onto their bulletin board, wherever there's room. */
function PinIt({ id, ratio, say }: { id: string; ratio: string; say(s: string): void }) {
  const [did, setDid] = useState<"" | "busy" | "up">("");
  return <button disabled={did !== ""} onClick={async () => { setDid("busy"); const [a, b] = ratio.split(":").map(Number); const k = 1024 / Math.max(a || 1, b || 1); const r = await pinUp({ m: id, w: (a || 1) * k, h: (b || 1) * k }); setDid(r === "ok" ? "up" : ""); say({ ok: "It's on your bulletin board.", full: "Your board's full. Take something down first.", stuck: "That didn't go up. Try again." }[r]); }}><Icon d="M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6" />{did === "up" ? "Pinned" : "Pin it up"}</button>;
}
/** What they asked for, in their own bubble, with the shape and size under it. */
export function Asked({ text }: { text: string }): ReactNode {
  const p = pullPicture(text);
  return p ? <>{p.refs.length > 0 && <span className="from4">{p.refs.map((r) => <img key={r} src={mediaUrl(r, true)} alt="" loading="lazy" />)}</span>}<p translate="no">{p.prompt}</p><small className="askedfor"><span>{p.kind === "change" ? "Changed" : p.kind === "sketch" ? "From a sketch" : "Picture"}</span> <span translate="no">{up(p.size)}, {p.ratio}</span></small></> : null;
}

/** A picture, up close: pinch, scroll or double tap to go in, drag to look round. */
export function Viewer({ photo, prompt = "", close, children, turn }: { photo: string; prompt?: string; close(): void; children?: ReactNode; /** To the one before or after, when there's more than one. */ turn?: (by: number) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const at = useRef({ s: 1, x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [note, setNote] = useState("");
  const [bad, setBad] = useState(0);
  const hands = useRef(new Map<number, [number, number]>());
  const grip = useRef<{ s: number; x: number; y: number; from: [number, number][] } | null>(null);
  const tap = useRef({ t: 0, x: 0, y: 0, moved: false });
  const from = useRef<[number, number]>([0, 0]);
  useEffect(() => { const back = document.activeElement as HTMLElement | null; box.current?.showModal(); return () => back?.focus?.(); }, []);
  const put = useCallback((s: number, x: number, y: number, smooth = false) => {
    const el = img.current;
    if (!el) return;
    s = Math.min(6, Math.max(1, s));
    // Never dragged clean off the screen.
    const [mx, my] = [Math.max(0, (el.offsetWidth * s - innerWidth) / 2 + 24), Math.max(0, (el.offsetHeight * s - innerHeight) / 2 + 24)];
    at.current = { s, x: s === 1 ? 0 : Math.max(-mx, Math.min(mx, x)), y: s === 1 ? 0 : Math.max(-my, Math.min(my, y)) };
    el.style.transition = smooth ? "transform .22s ease-out" : "none";
    el.style.transform = `translate3d(${at.current.x}px,${at.current.y}px,0) scale(${s})`;
    setZoom(s);
  }, []);
  /** Goes in or out around a spot, so what's under the finger stays under it. */
  const toward = (s: number, cx: number, cy: number, smooth = false) => { const a = at.current; const k = Math.min(6, Math.max(1, s)) / a.s; const [ox, oy] = [cx - innerWidth / 2, cy - innerHeight / 2]; put(s, ox - (ox - a.x) * k, oy - (oy - a.y) * k, smooth); };
  const mid = (p: [number, number][]): [number, number] => [(p[0][0] + p[p.length - 1][0]) / 2, (p[0][1] + p[p.length - 1][1]) / 2];
  const hold = () => { grip.current = { ...at.current, from: [...hands.current.values()] }; };
  const down = (e: PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); hands.current.set(e.pointerId, [e.clientX, e.clientY]); if (hands.current.size === 1) from.current = [e.clientX, e.clientY]; if (hands.current.size === 1) tap.current = { ...tap.current, moved: false }; else tap.current.moved = true; hold(); };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || !hands.current.has(e.pointerId)) return;
    hands.current.set(e.pointerId, [e.clientX, e.clientY]);
    const to = [...hands.current.values()];
    if (to.length === 1) { const [dx, dy] = [to[0][0] - g.from[0][0], to[0][1] - g.from[0][1]]; if (Math.hypot(dx, dy) > 6) tap.current.moved = true; if (g.s > 1) put(g.s, g.x + dx, g.y + dy); return; }
    const far = (p: [number, number][]) => Math.max(1, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]));
    const s = g.s * (far(to) / far(g.from));
    const [[ax, ay], [bx, by]] = [mid(g.from), mid(to)];
    const k = Math.min(6, Math.max(1, s)) / g.s;
    const [ox, oy] = [ax - innerWidth / 2, ay - innerHeight / 2];
    put(s, ox - (ox - g.x) * k + bx - ax, oy - (oy - g.y) * k + by - ay);
  };
  const lift = (e: PointerEvent<HTMLDivElement> & { type?: string }) => {
    hands.current.delete(e.pointerId);
    hold();
    // A flick across, when it isn't zoomed in, goes to the next one.
    if (turn && !hands.current.size && at.current.s === 1 && e.type !== "pointercancel" && Math.abs(e.clientX - from.current[0]) > 56 && Math.abs(e.clientX - from.current[0]) > Math.abs(e.clientY - from.current[1]) * 1.4) return turn(e.clientX < from.current[0] ? 1 : -1);
    if (hands.current.size || tap.current.moved || e.type === "pointercancel") return;
    const now = Date.now();
    if (now - tap.current.t < 320 && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < 40) { toward(at.current.s > 1 ? 1 : 2.5, e.clientX, e.clientY, true); buzz(6); tap.current.t = 0; } else tap.current = { t: now, x: e.clientX, y: e.clientY, moved: false };
  };
  const step = (k: number) => toward(at.current.s * k, innerWidth / 2, innerHeight / 2, true);
  return (
    <dialog ref={box} className={`viewer${turn ? " pkmany" : ""}`} aria-label="Picture" onClose={(e: { stopPropagation(): void }) => { e.stopPropagation(); close(); }} onKeyDown={(e: { key: string }) => { if (e.key === "+" || e.key === "=") step(1.5); if (e.key === "-") step(1 / 1.5); if (e.key === "0") put(1, 0, 0, true); if (turn && (e.key === "ArrowRight" || e.key === "ArrowLeft")) turn(e.key === "ArrowRight" ? 1 : -1); }}>
      <div className="stage3" onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onWheel={(e: { deltaY: number; clientX: number; clientY: number }) => toward(at.current.s * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY)}>
        {bad < 0 ? <p role="alert">That picture's safe, but it didn't load.</p> : <img ref={img} src={`${mediaUrl(photo)}${bad ? `&again=${bad}` : ""}`} alt={prompt.slice(0, 300)} translate="no" draggable={false} onError={() => setBad(bad || isPractice() ? -1 : 1)} />}
      </div>
      <button className="round shut" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button>
      <footer>
        <button className="round" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => step(1 / 1.6)}><Icon d="M5 12h14" /></button>
        <button className="round" aria-label="Zoom in" disabled={zoom >= 6} onClick={() => step(1.6)}><Icon d="M12 5v14M5 12h14" /></button>
        <span role="status">{note}</span>{children}
        <button className="b pri" onClick={async () => { setNote(""); setNote((await keep({ id: photo, kind: "photo", w: 0, h: 0, seconds: 0 })) ? "" : "That didn't save. Try again."); }}>Save it</button>
      </footer>
    </dialog>
  );
}
