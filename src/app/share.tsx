import { Viewer } from "./Pictures";
import { findGifs, gifName, GIFS, type Gif, type Pickable } from "../lib/home/gifs";
import { createPortal } from "react-dom";
import { moreGifs } from "./api";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Mini } from "../lib/home/shape";
import { POLL_TIMES, type Cheer, type Media, type Poll, type Said, type Sticker } from "../lib/home/fire";
import { fire, getStickers, mediaUrl, sendMedia } from "./api";
import { useChat } from "./chats";
import { BLANK, Icon, MiniPic, num, Pick } from "./bits";
import { tr } from "./lang";
import { ASK, hello, NEXT } from "../lib/home/hello";
import { Box, Drop, Lever } from "./fields";
import { cutOut, giveFile, openPhoto } from "./framing";

/** Everything you can put on the campfire that isn't words, and how each one looks once it's there. */
const lang = () => document.documentElement.lang || "en";
export const WHY: Record<string, string> = { "slow down": "That's plenty for today, partner. Try again tomorrow.", file: "That file didn't work. Try a JPEG, PNG or GIF.", big: "That GIF is over 2.9 MB. Try a smaller one.", unavailable: "That didn't send. Try again." };

/** Smaller, and stripped of where and when it was taken. GIFs go as they are, so they keep moving. */
export async function shrink(f: File, most = 1280): Promise<{ blob: Blob; w: number; h: number } | string> {
  if (f.type === "image/gif") {
    if (f.size > 2_900_000) return "big";
    const img = await createImageBitmap(f).catch(() => null);
    return img ? { blob: f, w: img.width, h: img.height } : "file";
  }
  const p = await openPhoto(f).catch(() => null);
  if (!p) return "file";
  const k = Math.min(1, most / Math.max(p.width, p.height));
  const c = document.createElement("canvas");
  c.width = Math.round(p.width * k);
  c.height = Math.round(p.height * k);
  const x = c.getContext("2d")!;
  x.fillStyle = "#170612";
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = "high";
  x.drawImage(p, 0, 0, c.width, c.height);
  for (const q of [0.86, 0.72, 0.55]) { const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", q)); if (blob && blob.size < 2_800_000) return { blob, w: c.width, h: c.height }; }
  return "file";
}

function Sheet({ title, close, children }: { title: string; close(): void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} className="lore sheet" aria-label={title} onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}><header><h2>{title}</h2><button aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>{children}</dialog>;
}
/** The squad's stickers, and a little workbench for making one. */
export function StickerSheet({ owner, close, send }: { owner: boolean; close(): void; send(s: Sticker): void }) {
  const [all, setAll] = useState<Sticker[] | null>(null);
  const [pic, setPic] = useState<HTMLCanvasElement | null>(null);
  const [cut, setCut] = useState<HTMLCanvasElement | null>(null);
  const [lifted, setLifted] = useState(false);
  const [gif, setGif] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [tidy, setTidy] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => setAll(await getStickers()), []);
  useEffect(() => void load(), [load]);
  /** A white edge round the shape, like one off a sheet. */
  const paint = useCallback((c: HTMLCanvasElement) => {
    const src = lifted && cut ? cut : pic;
    if (!src) return;
    c.width = c.height = 400;
    const x = c.getContext("2d")!;
    const k = 348 / Math.max(src.width, src.height);
    const [w, h] = [src.width * k, src.height * k];
    const [l, t] = [(400 - w) / 2, (400 - h) / 2];
    if (!lifted) { x.beginPath(); x.roundRect(l, t, w, h, 40); x.fillStyle = "#fff"; x.lineWidth = 20; x.strokeStyle = "#fff"; x.lineJoin = "round"; x.fill(); x.stroke(); x.clip(); return void x.drawImage(src, l, t, w, h); }
    const m = document.createElement("canvas");
    m.width = m.height = 400;
    const y = m.getContext("2d")!;
    y.drawImage(src, l, t, w, h);
    y.globalCompositeOperation = "source-in";
    y.fillStyle = "#fff";
    y.fillRect(0, 0, 400, 400);
    for (let i = 0; i < 36; i += 1) x.drawImage(m, Math.cos((i / 36) * Math.PI * 2) * 11, Math.sin((i / 36) * Math.PI * 2) * 11);
    x.drawImage(src, l, t, w, h);
  }, [pic, cut, lifted]);
  useEffect(() => { if (view.current) paint(view.current); }, [paint]);
  const lift = async (on: boolean) => {
    if (!on || cut || !pic) return setLifted(on);
    setBusy(true);
    setNote("Cutting it out. The first time takes a few seconds.");
    const c = await cutOut(pic).catch(() => undefined);
    setBusy(false);
    setNote(c ? "" : "I can only cut out people, and I couldn't find one there. It still works as it is.");
    if (c) { setCut(c); setLifted(true); }
  };
  const save = async () => {
    setBusy(true);
    let blob: Blob | null = gif;
    if (!gif) { const c = document.createElement("canvas"); paint(c); blob = await new Promise((ok) => c.toBlob(ok, "image/webp", 0.88)); if (blob?.type !== "image/webp") blob = await new Promise((ok) => c.toBlob(ok, "image/png")); }
    const up = blob ? await sendMedia(blob, { w: 400, h: 400 }) : null;
    const r = up?.ok ? await fire({ do: "sticker", id: up.id, name }) : up;
    setBusy(false);
    if (!r?.ok) return setNote(r?.error === "name" ? "Give it a name first, a couple of letters at least." : WHY[r?.error ?? ""] ?? WHY.unavailable);
    setPic(null); setCut(null); setGif(null); setLifted(false); setName(""); setNote("");
    await load();
  };
  const choose = async (f?: File) => {
    if (!f) return;
    setNote("");
    if (f.type === "image/gif") return f.size > 1_500_000 ? setNote("That GIF is a bit big for a sticker. Under 1.5 MB, please.") : setGif(f);
    const p = await openPhoto(f).catch(() => null);
    if (!p) return setNote(WHY.file);
    setPic(p);
  };
  const making = pic || gif;
  return (
    <Sheet title={making ? "New sticker" : "Stickers"} close={close}>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      {making ? (
        <div className="rows">
          <div className="stk-new">{gif ? <img src={URL.createObjectURL(gif)} alt="" /> : <canvas ref={view} />}</div>
          {!gif && <Lever on={lifted} flip={(on) => !busy && void lift(on)}>Cut out the person</Lever>}
          <Box label="Name it" value={name} onChange={setName} maxLength={30} autoComplete="off" />
          {note && <p className="fine" role="status">{note}</p>}
          <div className="row2"><button className="b sec" onClick={() => { setPic(null); setGif(null); setCut(null); setLifted(false); setNote(""); }}>Back</button><button className="b pri" disabled={busy || !name.trim()} onClick={() => void save()}>{busy ? "Peeling it off" : "Add it for everybody"}</button></div>
        </div>
      ) : (
        <>
          {!all ? <p role="status">Opening the drawer.</p> : all.length ? <div className="stks">{all.map((s) => <button key={s.id} aria-label={s.name} onClick={async () => { if (!tidy) return send(s); await fire({ do: "unsticker", id: s.id }); await load(); }} className={tidy ? (s.mine || owner ? "tidy" : "nope") : undefined} disabled={tidy && !s.mine && !owner}><img src={mediaUrl(s.media)} alt="" loading="lazy" /><small translate="no">{s.name}</small></button>)}</div> : <p>No stickers yet. Yours can be the first.</p>}
          {note && <p className="fine" role="status">{note}</p>}
          <div className="row2"><button className="b pri" onClick={() => file.current?.click()}>Make one</button>{all?.some((s) => s.mine || owner) && <button className="b sec" onClick={() => setTidy(!tidy)}>{tidy ? "Done" : "Take some down"}</button>}</div>
        </>
      )}
    </Sheet>
  );
}

/** One GIF, moving, or its still if they've asked for less movement. Tap a still one and it plays once more. */
export function GifPic({ g, still = false }: { g: Gif; still?: boolean }) {
  const [on, setOn] = useState(!still);
  if ("own" in g) return <img className="gif" src={`/gifs/${g.own}${on ? "" : "-0"}.webp`} width={240} height={240} alt={tr(gifName(g.own))} loading="lazy" onClick={on ? undefined : () => setOn(true)} />;
  return <span className="gif far" style={{ aspectRatio: `${g.w}/${g.h}` }}>{on ? <img src={g.src} alt={g.title} loading="lazy" referrerPolicy="no-referrer" translate="no" /> : <button className="b sec" onClick={() => setOn(true)}>Play the GIF</button>}</span>;
}
/** How many play at once in the picker. A phone can't take a whole library going at the same time, and it doesn't need to. */
const PLAYING = 9;
/** Two rows of ours to begin with: three across or four, so the last two only show where there's room for them. */
const FIRST_OURS = 8;
type Tile = { key: string; label: string; own: boolean; still: string; live: string; g: Gif };
/**
 * Every GIF we've got, and KLIPY's underneath if Brent's switched it on. The search and the way out never scroll away. Only a
 * few that are on screen play, everything else holds still, and what's far off screen is let go of.
 */
export function GifSheet({ close, send, ours = false }: { close(): void; send(g: Gif): void; /** Only the squad's own. */ ours?: boolean }) {
  const [q, setQ] = useState("");
  const [far, setFar] = useState<{ on: boolean; gifs: Pickable[] }>({ on: false, gifs: [] });
  const [page, setPage] = useState(1);
  const [every, setEvery] = useState(false);
  const [more, setMore] = useState<"" | "busy" | "none">("");
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => { if (ours) return; let old = false; const t = setTimeout(() => void moreGifs(q.trim()).then((r) => { if (old) return; setFar(r); setPage(1); setMore(""); if (q.trim()) list.current?.scrollTo({ top: 0 }); }), q ? 350 : 0); return () => { old = true; clearTimeout(t); }; }, [q, ours]);
  const found = q.trim() ? findGifs(q, tr) : GIFS.map((g) => g[0]);
  const mine = (every || q.trim() || !far.on ? found : found.slice(0, FIRST_OURS)).map((id): Tile => ({ key: id, label: tr(gifName(id)), own: true, still: `/gifs/${id}-0.webp`, live: `/gifs/${id}.webp`, g: { own: id } }));
  const theirs = far.gifs.flatMap((g, i): Tile[] => ("src" in g ? [{ key: `${g.src}${i}`, label: g.title || "GIF", own: false, still: g.still ?? "", live: g.light ?? g.src, g: { src: g.src, w: g.w, h: g.h, title: g.title } }] : []));
  const count = mine.length + theirs.length;
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const all = [...el.querySelectorAll<HTMLButtonElement>("button[data-live]")];
    const seen = new Set<HTMLButtonElement>();
    const close2 = new Set<HTMLButtonElement>();
    let t: ReturnType<typeof setTimeout> | undefined;
    const show = (b: HTMLButtonElement, src: string) => { const i = b.firstElementChild as HTMLImageElement; if (i.getAttribute("src") !== src) i.src = src; };
    const settle = () => { let n = 0; for (const b of all) { if (!close2.has(b)) { show(b, BLANK); continue; } const play = seen.has(b) && !calm && n < PLAYING; if (play) n += 1; show(b, play ? b.dataset.live! : b.dataset.still || (seen.has(b) ? b.dataset.live! : BLANK)); } };
    // While it's moving under a finger nothing starts up, so the scrolling's never fighting the pictures.
    const soon = (ms: number) => { clearTimeout(t); t = setTimeout(settle, ms); };
    const eyes = new IntersectionObserver((e) => { for (const x of e) { const b = x.target as HTMLButtonElement; if (x.isIntersecting) seen.add(b); else seen.delete(b); } soon(140); }, { root: el, threshold: 0.35 });
    const about = new IntersectionObserver((e) => { for (const x of e) { const b = x.target as HTMLButtonElement; if (x.isIntersecting) { close2.add(b); if (b.dataset.still) show(b, b.dataset.still); } else { close2.delete(b); show(b, BLANK); } } }, { root: el, rootMargin: "300px 0px" });
    for (const b of all) { eyes.observe(b); about.observe(b); }
    return () => { clearTimeout(t); eyes.disconnect(); about.disconnect(); };
  }, [count, q, every, far]);
  const grid = (tiles: Tile[], few = false) => <div className={few ? "gifs justfew" : "gifs"}>{tiles.map((x) => <button key={x.key} type="button" data-live={x.live} data-still={x.still} aria-label={x.label} onClick={() => send(x.g)}><img src={BLANK} alt="" decoding="async" draggable={false} referrerPolicy={x.own ? undefined : "no-referrer"} /></button>)}</div>;
  return createPortal(
    <dialog ref={box} className="lore sheet gifsheet" aria-label="GIFs" onClose={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) close(); }} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>
      <header><h2>GIFs</h2><button type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>
      <form onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}><input className="gifind" type="search" enterKeyHint="search" value={q} aria-label="Search GIFs" placeholder={far.on ? "Search KLIPY" : tr("Good night, haha, moose")} translate="no" onChange={(e: { target: { value: string } }) => setQ(e.target.value)} /></form>
      <div className="giflist" ref={list} tabIndex={-1}>
        {mine.length > 0 && <>{far.on && <h3>From the squad</h3>}{grid(mine, far.on && !q.trim() && !every)}{far.on && !q.trim() && !every && <button type="button" className="b sec wide-b" onClick={() => setEvery(true)}>All of ours</button>}</>}
        {!mine.length && !theirs.length && <p className="soft">Nothing for that. Try one word.</p>}
        {far.on && theirs.length > 0 && <><h3 className="kl" translate="no">Powered by KLIPY</h3>{grid(theirs)}{more !== "none" && <button type="button" className="b sec wide-b" disabled={more === "busy"} onClick={() => { setMore("busy"); void moreGifs(q.trim(), page + 1).then((r) => { setPage(page + 1); setMore(r.gifs.length ? "" : "none"); setFar((f) => ({ on: true, gifs: [...f.gifs, ...r.gifs] })); }); }}>More</button>}</>}
      </div>
    </dialog>, document.querySelector(".os") ?? document.body);
}

const span = (m: number) => { const f = (n: number, unit: string) => new Intl.NumberFormat(lang(), { style: "unit", unit, unitDisplay: "long" }).format(n); return m < 60 ? f(m, "minute") : m < 1440 ? f(m / 60, "hour") : f(m / 1440, "day"); };
export function PollSheet({ close, done }: { close(): void; done(): void }) {
  const { act, room } = useChat();
  const [q, setQ] = useState("");
  const [o, setO] = useState(["", ""]);
  const [minutes, setMinutes] = useState(60);
  const [many, setMany] = useState(false);
  const [secret, setSecret] = useState(false);
  const [bad, setBad] = useState("");
  return (
    <Sheet title="New poll" close={close}>
      <form className="rows" onSubmit={async (e) => {
        e.preventDefault();
        const options = [...new Set(o.map((x) => x.trim()).filter(Boolean))];
        if (!q.trim() || options.length < 2) return setBad("It needs a question and at least two different answers.");
        const r = await act({ do: "poll", question: q, options, minutes, many, secret });
        if (!r.ok) return setBad(WHY[r.error] ?? WHY.unavailable);
        done();
      }}>
        <Box label={room ? "Ask the group" : "Ask the squad"} value={q} onChange={(v) => { setQ(v); setBad(""); }} maxLength={200} autoComplete="off" />
        <div className="opts">{o.map((v, i) => <Box key={i} label={`Answer ${i + 1}`} value={v} onChange={(x) => { setO(o.map((y, k) => (k === i ? x : y))); setBad(""); }} maxLength={80} autoComplete="off" />)}</div>
        {o.length < 6 && <button type="button" className="b sec" onClick={() => setO([...o, ""])}>Add an answer</button>}
        <Drop label="Runs for" blank={null} value={String(minutes)} options={POLL_TIMES.map((m) => [String(m), span(m)])} onPick={(v) => setMinutes(Number(v))} />
        <Lever on={many} flip={setMany}>People can pick more than one</Lever>
        <Lever on={secret} flip={setSecret}>Hide the votes until it ends</Lever>
        {bad && <p className="trouble" role="alert">{bad}</p>}
        <button className="b pri">Start the poll</button>
      </form>
    </Sheet>
  );
}

/** Hold the mic open, up to a minute. Shows the level as you talk, and nothing's sent until you say so. */
export function Recorder({ close, send }: { close(): void; send(b: Blob, seconds: number): Promise<void> }) {
  const [state, setState] = useState<"ask" | "on" | "done" | "no">("ask");
  const [secs, setSecs] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; seconds: number } | null>(null);
  const [bars, setBars] = useState<number[]>(() => Array(28).fill(0.06));
  const [busy, setBusy] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const stop = useRef<() => void>(() => undefined);
  useEffect(() => {
    let dead = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let line: MediaStream | null = null;
    let ears: AudioContext | null = null;
    const quit = () => { clearInterval(timer); line?.getTracks().forEach((t) => t.stop()); void ears?.close().catch(() => undefined); ears = null; };
    void (async () => {
      try {
        line = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (dead) return quit();
        const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
        const r = new MediaRecorder(line, { ...(type && { mimeType: type }), audioBitsPerSecond: 48_000 });
        rec.current = r;
        const bits: Blob[] = [];
        const t0 = Date.now();
        r.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
        r.onstop = () => { quit(); if (dead) return; const blob = new Blob(bits, { type: r.mimeType || type }); setClip({ blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.min(60, Math.round((Date.now() - t0) / 1000))) }); setState("done"); };
        ears = new AudioContext();
        const an = ears.createAnalyser();
        an.fftSize = 512;
        ears.createMediaStreamSource(line).connect(an);
        const buf = new Uint8Array(an.fftSize);
        r.start(500);
        setState("on");
        stop.current = () => { if (r.state !== "inactive") r.stop(); };
        timer = setInterval(() => {
          an.getByteTimeDomainData(buf);
          let m = 0;
          for (const v of buf) m = Math.max(m, Math.abs(v - 128) / 128);
          setBars((b) => [...b.slice(1), Math.max(0.06, Math.min(1, m * 1.8))]);
          const s = (Date.now() - t0) / 1000;
          setSecs(Math.floor(s));
          if (s >= 60) stop.current();
        }, 90);
      } catch { if (!dead) setState("no"); }
    })();
    return () => { dead = true; stop.current(); quit(); };
  }, []);
  return (
    <div className="rec" role="group" aria-label="Voice message">
      <button type="button" className="round" aria-label="Throw it away" onClick={close}><Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" /></button>
      {state === "no" ? <p>Your microphone's off for this site. Allow it in your browser settings.</p> : state === "ask" ? <p role="status">Asking for your microphone.</p> : clip ? <Voice url={clip.url} seconds={clip.seconds} seed={clip.blob.size} /> : <><span className="wave live" aria-hidden="true">{bars.map((b, i) => <i key={i} style={{ height: `${b * 100}%` }} />)}</span><time translate="no">0:{String(secs).padStart(2, "0")}</time></>}
      {state === "on" && <button type="button" className="go2 hot" aria-label="Stop recording" onClick={() => stop.current()}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg></button>}
      {clip && <button type="button" className="go2" aria-label="Send" disabled={busy} onClick={async () => { setBusy(true); await send(clip.blob, clip.seconds); setBusy(false); }}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>}
    </div>
  );
}
let playing: HTMLAudioElement | null = null;
/** One plays at a time. */
export function Voice({ url, seconds, seed }: { url: string; seconds: number; seed: number }) {
  const el = useRef<HTMLAudioElement>(null);
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const [bad, setBad] = useState(false);
  const bars = Array.from({ length: 26 }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + seed) * Math.sin(i * 0.6 + seed * 0.3)));
  const s = Math.max(1, seconds);
  return (
    <span className="voice">
      <button type="button" className="round" aria-label={on ? "Pause" : "Play voice message"} onClick={() => { const a = el.current!; if (on) return a.pause(); if (playing && playing !== a) playing.pause(); playing = a; void a.play().catch(() => setBad(true)); }}><Icon d={on ? "M8.5 5.5v13M15.5 5.5v13" : "M8 5.5l11 6.5-11 6.5z"} /></button>
      <span className="wave" aria-hidden="true">{bars.map((b, i) => <i key={i} className={i / bars.length < at / s ? "heard" : undefined} style={{ height: `${b * 100}%` }} />)}</span>
      <time translate={bad ? undefined : "no"}>{bad ? "Won't play here" : `${Math.floor((on || at ? at : s) / 60)}:${String(Math.floor(on || at ? at : s) % 60).padStart(2, "0")}`}</time>
      <audio ref={el} src={url} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setAt(0); }} onTimeUpdate={(e: { currentTarget: HTMLAudioElement }) => setAt(e.currentTarget.currentTime)} onError={() => setBad(true)} />
    </span>
  );
}
/** Straight to their photos on a phone, or the downloads folder on a computer, exactly as it was sent. */
export async function keep(m: NonNullable<Said["media"]>): Promise<boolean> {
  const b = await fetch(mediaUrl(m.id)).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  if (!b) return false;
  await giveFile(b, m.name || `moon-squad-${m.id.slice(0, 6)}.${{ "image/png": "png", "image/gif": "gif", "image/webp": "webp", "video/mp4": "mp4" }[b.type] ?? "jpg"}`);
  return true;
}
/** A short video. It waits on a picture from the middle, where there's something to see, and plays from the start. */
export function Clip({ m, name }: { m: NonNullable<Said["media"]>; name: string }) {
  const begun = useRef(false);
  return <video className="clip2" src={`${mediaUrl(m.id)}#t=${Math.max(0.1, (m.seconds || 8) * 0.55)}`} onPlay={(e: { currentTarget: HTMLVideoElement }) => { if (!begun.current) { begun.current = true; e.currentTarget.currentTime = 0; } }} controls loop playsInline preload="metadata" aria-label={`${name}'s video`} style={{ aspectRatio: m.w && m.h ? `${m.w}/${m.h}` : "16/9" }} />;
}
export function Pic({ m, name }: { m: NonNullable<Said["media"]>; name: string }) {
  const [big, setBig] = useState(false);
  return (
    <>
      <button className="pic" aria-label={`Open ${name}'s photo`} onClick={() => setBig(true)}><img src={mediaUrl(m.id)} alt="" loading="lazy" style={m.w && m.h ? { aspectRatio: `${m.w}/${m.h}` } : undefined} /></button>
      {big && <BigPic m={m} name={name} close={() => setBig(false)} />}
    </>
  );
}
export function BigPic({ m, name, close, find, turn }: { m: NonNullable<Said["media"]>; name: string; close(): void; /** Back to where it was said. */ find?: () => void; /** One of several on the same message. */ turn?: { at: number; of: number; go(i: number): void } }) {
  const step = (d: number) => turn && turn.go((turn.at + d + turn.of) % turn.of);
  return <Viewer key={m.id} photo={m.id} close={close} turn={turn && step}><b translate="no">{name}{turn && <small> {turn.at + 1}/{turn.of}</small>}</b>{turn && <><button type="button" className="round" aria-label="The one before" onClick={() => step(-1)}><Icon d="M15 5l-7 7 7 7" /></button><button type="button" className="round" aria-label="The next one" onClick={() => step(1)}><Icon d="M9 5l7 7-7 7" /></button></>}{find && <button className="b sec" onClick={find}>Go to it</button>}</Viewer>;
}
const kb = (n = 0) => (n > 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
const TINT: Record<string, string> = { pdf: "#e0382e", docx: "#2f5cff", xlsx: "#1f9a58", pptx: "#e8641c", mp3: "#a04bff", csv: "#1f9a58" };
export const FILES = [".pdf", ".docx", ".xlsx", ".pptx", ".txt", ".md", ".csv", ".mp3"];
export const MOST_FILE = 2_900_000;
/** A file somebody sent: what it is, how big, and one tap to keep it. */
export function FileCard({ m }: { m: NonNullable<Said["media"]> }) {
  const [state, setState] = useState<"" | "busy" | "bad">("");
  const ext = /\.(\w+)$/.exec(m.name ?? "")?.[1].toLowerCase() ?? "";
  return <button className="filecard" disabled={state === "busy"} onClick={async () => { setState("busy"); setState((await keep(m)) ? "" : "bad"); }}><i style={{ background: TINT[ext] ?? "#6a7090" }} translate="no">{ext || "file"}</i><span><b translate="no">{m.name}</b><small>{state === "busy" ? "Fetching it" : state === "bad" ? "That didn't download. Tap to try again" : <><span translate="no">{kb(m.bytes)}</span>. <span>Tap to save</span></>}</small></span><Icon d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></button>;
}
/** Every picture and file that's still up, so nobody has to scroll back through a month of talk to find one. */
export function Shared({ close, jump }: { close(): void; jump(id: number): void }) {
  const { shared } = useChat();
  const [all, setAll] = useState<Said[] | null | undefined>(undefined);
  const [tab, setTab] = useState<"photo" | "file">("photo");
  const [more, setMore] = useState(false);
  const [big, setBig] = useState<{ s: Said; m: Media } | null>(null);
  const load = useCallback(async (before?: number) => { const r = await shared(before); setAll((was) => (r ? [...(before ? was ?? [] : []), ...r] : was ?? null)); setMore((r?.length ?? 0) >= 60); }, [shared]);
  useEffect(() => void load(), [load]);
  const list = (all ?? []).flatMap((s) => (s.pack ?? (s.media ? [s.media] : [])).filter((m) => (tab === "file" ? m.kind === "file" : m.kind === "photo" || m.kind === "video")).map((m) => ({ s, m })));
  return (
    <Sheet title="Pictures and files" close={close}>
      <Pick label="Show" value={tab} options={[["photo", "Pictures"], ["file", "Files"]]} onPick={setTab} />
      {all === undefined ? <p role="status">Looking through the box.</p> : !all ? <p>Couldn't open the box. Try again in a moment.</p> : !list.length ? <p>{tab === "photo" ? "No pictures yet. Yours could be the first." : "No files yet."}</p>
        : tab === "photo" ? <ul className="wall">{list.map(({ s, m }) => <li key={m.id + s.id}><button aria-label={`Open ${s.from?.name ?? "Tyrone"}'s photo`} onClick={() => { if (m.kind === "video") { close(); jump(s.id); } else setBig({ s, m }); }}>{m.kind === "video" ? <video src={`${mediaUrl(m.id)}#t=${Math.max(0.1, (m.seconds || 8) * 0.55)}`} preload="metadata" muted playsInline /> : <img src={mediaUrl(m.id, true)} alt="" loading="lazy" />}</button></li>)}</ul>
        : <ul className="filelist">{list.map(({ s, m }) => <li key={m.id + s.id}><FileCard m={m} /><small><span translate="no">{s.from?.name}</span> <button className="link" onClick={() => { close(); jump(s.id); }}>Go to it</button></small></li>)}</ul>}
      {more && <button className="b sec wide-b" onClick={() => void load(all?.at(-1)?.id)}>Earlier</button>}
      {big && <BigPic m={big.m} name={big.s.from?.name ?? "Tyrone"} close={() => setBig(null)} find={() => { close(); jump(big.s.id); }} />}
    </Sheet>
  );
}
export function PollCard({ p, mine, again }: { p: Poll; mine: boolean; again(): void }) {
  const { act } = useChat();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const total = p.options.reduce((n, o) => n + o.votes, 0);
  const voted = p.options.some((o) => o.mine);
  const hush = p.secret && !p.over;
  const show = (voted || p.over) && !hush;
  const best = Math.max(...p.options.map((o) => o.votes));
  const left = Math.max(1, Math.ceil((Date.parse(p.endsAt) - Date.now()) / 60_000));
  return (
    <div className="poll">
      <b translate="no">{p.question}</b>
      <div role="group" aria-label={p.question}>{p.options.map((o, i) => (
        <button key={i} disabled={p.over || busy} aria-pressed={o.mine} className={p.over && o.votes === best && best > 0 ? "best" : undefined} onClick={async () => { setBusy(true); await act({ do: "vote", id: p.id, pick: i }); setBusy(false); again(); }}>
          {show && <u style={{ width: `${total ? (o.votes / total) * 100 : 0}%` }} />}<span translate="no">{o.text}</span>{o.mine && <Icon d="M5 12.5l4.5 4.5L19 7.5" />}{show && <small translate="no">{total ? Math.round((o.votes / total) * 100) : 0}%</small>}
        </button>
      ))}</div>
      <p><span translate="no">{num(p.voters)}</span> <span>{p.voters === 1 ? "vote" : "votes"}</span>{p.over ? <>, <span>final</span></> : <>, <span>ends in</span> <span translate="no">{span(left < 60 ? left : left < 1440 ? Math.round(left / 60) * 60 : Math.round(left / 1440) * 1440)}</span></>}{p.many && !p.over && <>. <span>Pick as many as you like</span></>}{hush && <>. <span>Votes show at the end</span></>}</p>
      {mine && !p.over && <button className="link" onClick={async () => { if (!sure) return setSure(true); await act({ do: "endpoll", id: p.id }); again(); }}>{sure ? "End it now?" : "End it early"}</button>}
    </div>
  );
}
const CHEER: Record<Cheer["kind"], string> = { club: "/icons/board.webp", lives: "/icons/live.webp", streak: "/icons/fire.webp", critters: "/critters/face/alley-fox.webp", legendary: "/critters/face/little-moon.webp", birthday: "", event: "/icons/calendar.webp", soon: "/icons/calendar.webp", draw: "/icons/draws.webp", poll: "", welcome: "/icons/squad.webp", episode: "/icons/stories.webp" };
/** Tyrone making a fuss. Worded here, so everybody reads it in their own language. */
export function CheerCard({ e, body, go, mini, wave }: { e: Cheer; body: string; go(p: string): void; /** The newcomer's Georgie, if we've got him. */ mini?: Mini; wave?: () => void }) {
  if (e.kind === "welcome") {
    const h = hello(e);
    return (
      <div className="cheer c-welcome hi">
        <div className="door">{mini ? <MiniPic mini={mini} kind="full" px={320} /> : <img src="/icons/squad.webp" alt="" />}</div>
        <h4>Welcome to the Moon Squad</h4>
        <p>{h.open}</p>
        {h.about && <p>{h.about}</p>}
        <p>{NEXT}</p>
        <p><b>{ASK}</b></p>
        <div className="row2">{wave && <button className="b pri" onClick={wave}>Say hello</button>}{e.u && <button className="b sec" onClick={() => go(`@${e.u}`)}>{`See ${e.name}'s page`}</button>}</div>
      </div>
    );
  }
  const who = <b translate="no">{e.name}</b>;
  const n = <b translate="no">{num(e.n ?? 0)}</b>;
  const what = <b translate="no">{e.what}</b>;
  const line: Partial<Record<Cheer["kind"], ReactNode>> = {
    club: <><span>Moon Points milestone</span> {who} <span>just reached</span> {n}</>, lives: <>{who} <span>has turned up for this many LIVEs:</span> {n}</>, streak: <>{who} <span>has come by this many days in a row:</span> {n}</>, critters: <>{who} <span>found every critter in Moon Club</span></>,
    legendary: <>{who} <span>found a legendary:</span> {what}</>, birthday: <><span>Happy birthday,</span> {who}</>, event: <><span>Starting now:</span> {what}</>, soon: <><span>{e.n === 1 ? "Within the hour:" : "Coming up in the next day:"}</span> {what}</>,
    draw: <>{who} <span>won</span> {what}</>, poll: <><span>The votes are in:</span> {who}</>, episode: <><span>New episode:</span> {what}</>,
  };
  const art = CHEER[e.kind];
  return (
    <button className={`cheer c-${e.kind}`} onClick={() => go(e.u ? `@${e.u}` : e.kind === "draw" ? "draws" : e.kind === "episode" ? "stories" : e.kind === "event" || e.kind === "soon" ? "calendar" : "fire")}>
      {art ? <img src={art} alt="" loading="lazy" /> : <i aria-hidden="true">{e.kind === "birthday" ? "🎂" : "🗳️"}</i>}
      <span className="cl">{line[e.kind] ?? body}</span>
      {e.more && <span className="more" translate="no">{e.more}</span>}
      {e.kind === "poll" && <span className="more" translate="no">{e.what}</span>}
    </button>
  );
}
