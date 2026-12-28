import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { gifLine, pullGif } from "../lib/home/gifs";
import { pictureLine, plainOrder, pullPicture, type Order } from "../lib/home/images";
import type { Mini, Thread, Turn } from "../lib/home/shape";
import type { Move } from "../scene/world.js";
import { forTyrone, pinUp } from "./walls";
import { ask, findTalk, fire, forgetThread, getThread, getThreads, isPractice, mediaUrl, sendMedia } from "./api";
import { ago, Icon } from "./bits";
import { Box } from "./fields";
import { STARTERS, TRICKS } from "./content";
import type { Engine } from "./engine";
import { draft } from "./now";
import { Goals, leftToday, MemorySheet, Notes, Pockets, usePocket, type Which } from "./Pockets";
import { Asked, Maker, PictureCard } from "./Pictures";
import { Sketch } from "./Sketch";
import { refresh, start, useWorks, workIn, type Work } from "./works";
import { GifPic, GifSheet, shrink, WHY } from "./share";
import { MOON, pick } from "./voice";

type Line = Turn & { /** A picture on its way, or just in: see works.ts. */ work?: string; /** A trick or a hello: said out loud, not part of the conversation. */ aside?: boolean };
/** What was on screen when you left the tab, so coming back doesn't lose your place. */
const desk: { lines: Line[]; id: string | null; /** Goes up whenever the conversation changes. */ n: number } = { lines: [], id: null, n: 0 };

type Ear = { start(): void; stop(): void; lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const earMaker = () => (typeof window === "undefined" ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as (new () => Ear) | undefined;

/** Talking to Tyrone. The whole screen is his: he's right there above the words, and he moves while he talks. */
export function Chat({ mini, critters, still = false, name, act, mumble, go, first, onFirst, memory }: { mini: Mini; critters: string[]; still?: boolean; /** What he remembers, ready to open in a sheet. */ memory: ReactNode; name: string; /** Something to ask him the moment this opens. */ first: string; onFirst(): void; act: Engine["say"]; mumble(seconds: number): void; go(p: string): void }) {
  const [lines, setLines] = useState<Line[]>(desk.lines);
  const [text, setText] = useState(() => draft.get("chat"));
  useEffect(() => { draft.set("chat", text); }, [text]);
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [which, setWhich] = useState<Which | "">("");
  const { p: pock, act: pocketAct, load: turnOut } = usePocket();
  const [find, setFind] = useState("");
  const [hits, setHits] = useState<Awaited<ReturnType<typeof findTalk>> | null>(null);
  useEffect(() => { if (!find.trim()) return setHits(null); let old = false; const t = setTimeout(() => void findTalk(find.trim()).then((h) => !old && setHits(h)), 300); return () => { old = true; clearTimeout(t); }; }, [find]);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [awake, setAwake] = useState(true);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [shelf, setShelf] = useState<"" | "past" | "tricks" | "gifs" | "picture">("");
  const [sure, setSure] = useState("");
  const [hearing, setHearing] = useState(false);
  const [copied, setCopied] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const stop = useRef<AbortController | null>(null);
  const ear = useRef<Ear | null>(null);
  const stuck = useRef(true);
  const done = useRef(0);
  const real = lines.some((l) => !l.aside);

  const past = useCallback(async () => {
    const r = await getThreads();
    if (!r) return;
    setThreads(r.threads);
    setAwake(r.awake);
  }, []);
  useEffect(() => void past(), [past]);
  useEffect(() => { desk.lines = lines; }, [lines]);
  useEffect(() => () => { stop.current?.abort(); ear.current?.stop(); }, []);
  // When the keyboard comes up, sit right on top of it.
  useEffect(() => {
    const v = window.visualViewport;
    const root = document.documentElement;
    const fit = () => {
      const kb = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0;
      const on = document.activeElement === box.current && kb > 90;
      root.classList.toggle("typing", on);
      root.style.setProperty("--kb", `${on ? kb : 0}px`);
      const el = list.current;
      if (el && stuck.current) el.scrollTop = el.scrollHeight;
    };
    v?.addEventListener("resize", fit);
    v?.addEventListener("scroll", fit);
    const b = box.current;
    b?.addEventListener("focus", fit);
    b?.addEventListener("blur", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); b?.removeEventListener("focus", fit); b?.removeEventListener("blur", fit); root.classList.remove("typing"); };
  }, []);
  // Stay with the newest words, unless they've scrolled up to read something.
  useEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [lines, busy]);
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    b.style.height = "auto";
    b.style.height = `${Math.min(b.scrollHeight, 148)}px`;
  }, [text]);

  const send = async (said: string, drawn?: { id: string; url: string }) => {
    const pic = drawn ?? photo;
    const mine = said.trim() || (pic ? "What do you make of this?" : "");
    if (!mine || busy) return;
    setPhoto(null);
    setNote("");
    ear.current?.stop();
    stuck.current = true;
    setText("");
    setShelf("");
    setBusy(true);
    setLines((l) => [...l, { who: "me", text: mine, photo: pic?.id }]);
    act("", "nod");
    const ctrl = new AbortController();
    stop.current = ctrl;
    let got = "";
    const put = (t: string) => setLines((l) => (l[l.length - 1]?.who === "tyrone" && !l[l.length - 1].aside && got ? [...l.slice(0, -1), { who: "tyrone", text: t }] : [...l, { who: "tyrone", text: t }]));
    const r = await ask(mine, desk.id, (t) => {
      const next = got + t;
      put(next);
      got = next;
      mumble(0.5);
    }, ctrl.signal, pic?.id);
    if (r.noted) setNote("Tyrone wrote something in your memory.");
    if (r.did?.length) { setNote(DID[r.did[0]] ?? ""); void turnOut(); }
    stop.current = null;
    const line = { "enough for today": MOON.enough, asleep: MOON.asleep, practice: MOON.practice }[r.error ?? ""] ?? (r.error ? MOON.asleep : null);
    if (line && !got) {
      const t = pick(r.error!, line);
      setLines((l) => [...l, { who: "tyrone", text: t, aside: true }]);
      mumble(2);
    } else if (r.error) setLines((l) => [...l, { who: "tyrone", text: "Lost my train of thought there, partner. Ask me again.", aside: true }]);
    setBusy(false);
    done.current = Date.now();
    desk.id = r.id;
    void past();
    if (r.fire && !r.error) lit.current(r.fire);
  };
  /** What happens when he decides to make something: see `picture`. */
  const lit = useRef<(o: Order) => void>(() => undefined);
  const once = useRef(false);
  useEffect(() => { if (!first || once.current) return; once.current = true; onFirst(); desk.id = null; setLines([]); void send(first); }, [first]); // eslint-disable-line react-hooks/exhaustive-deps
  const attach = async (f?: File) => {
    if (!f) return;
    setNote("Opening your photo.");
    const p = await shrink(f);
    if (typeof p === "string") return setNote(WHY[p]);
    const up = await sendMedia(p.blob, { w: p.w, h: p.h });
    if (!up.ok) return setNote(WHY[up.error] ?? WHY.unavailable);
    setNote("");
    setPhoto({ id: up.id, url: URL.createObjectURL(p.blob) });
    box.current?.focus();
  };
  /** From a pocket straight into the conversation. */
  const from = (t: string) => { setWhich(""); void send(t); };
  // Something held up for him from another screen, their bulletin board say.
  useEffect(() => { const p = forTyrone.pic; forTyrone.pic = null; if (p) { desk.id = null; setLines([]); void showSketch(p.blob, p.words); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const showSketch = async (b: Blob, words: string) => {
    setWhich("");
    setNote("Holding it up for him.");
    const up = await sendMedia(b, { w: 1400, h: 1750 });
    if (!up.ok) return setNote(WHY[up.error] ?? WHY.unavailable);
    setNote("");
    void send(words, { id: up.id, url: "" });
  };
  /** A drawing, up on their board. */
  const pinSketch = async (b: Blob) => { const up = await sendMedia(b, { w: 1400, h: 1750 }); return up.ok ? pinUp({ m: up.id, w: 1000, h: 1250, look: "plain" }) : ("stuck" as const); };
  /** A drawing, off to be finished properly. */
  const finishSketch = async (b: Blob) => {
    const up = await sendMedia(b, { w: 1400, h: 1750 });
    if (!up.ok) return false;
    setWhich("");
    setSeed(plainOrder({ prompt: "", kind: "sketch", refs: [up.id], ratio: "3:4", style: "toon" }));
    setShelf("picture");
    return true;
  };
  const postSketch = async (b: Blob) => { const up = await sendMedia(b, { w: 1400, h: 1750 }); return up.ok && (await fire({ do: "say", text: "", to: null, media: up.id })).ok; };
  // ---- pictures ----
  const { all: works, on: canDraw } = useWorks();
  const [seed, setSeed] = useState<Order | null>(null);
  const begin = (a: Order) => { const n = desk.n; return start(a, desk.id, (t) => { if (desk.n === n) desk.id = t; void past(); }); };
  const picture = (a: Order, his = false) => {
    setShelf("");
    setSeed(null);
    const w = begin(a);
    if (!w) { if (his) setNote("One's still in the kiln. Ask me again when it's out."); return; }
    stuck.current = true;
    // When he's the one who lit it, his own words are already there, so only the picture goes under them.
    setLines((l) => [...l, ...(his ? [] : [{ who: "me", text: pictureLine(a) } as Line]), { who: "tyrone", text: "", work: w.key }]);
    act("", his ? "cheer" : "nod");
  };
  lit.current = (o) => picture(o, true);
  const redo = (was: Work) => { const w = begin(was); if (w) setLines((l) => l.map((x) => (x.work === was.key ? { ...x, work: w.key } : x))); };
  const reword = (a: Order) => { setSeed(a); setShelf("picture"); };
  // One that was still developing when the page was closed gets its place back.
  useEffect(() => { void refresh().then((l) => { const t = l[l.length - 1]?.thread; if (t && !desk.lines.some((x) => !x.aside)) void open(t); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = () => {
    stop.current?.abort();
    desk.n += 1;
    desk.id = null;
    setLines([]);
    setShelf("");
    act("", "wave");
    box.current?.focus();
  };
  const open = async (id: string) => {
    stop.current?.abort();
    setShelf("");
    const t = await getThread(id);
    if (!t) return;
    desk.id = id;
    desk.n += 1;
    stuck.current = true;
    setLines([...t, ...workIn(id).map((w): Line => ({ who: "tyrone", text: "", work: w.key }))]);
  };
  const forget = async (id: string) => {
    if (sure !== id) return setSure(id);
    setSure("");
    if (!(await forgetThread(id)).ok) return;
    if (id === "all" || id === desk.id) { desk.id = null; desk.n += 1; setLines([]); }
    void past();
  };
  const trick = (t: (typeof TRICKS)[number]) => {
    const l = pick(t.name, t.say);
    act("", t.move as Move);
    mumble(1.6);
    stuck.current = true;
    setLines((x) => [...x.filter((y, i) => !y.aside || i < x.length - 2), { who: "tyrone", text: l, aside: true }]);
  };
  const dictate = () => {
    if (hearing) return ear.current?.stop();
    if (Date.now() - done.current < 700) return; // Meant for the stop button that was here a moment ago.
    const Maker = earMaker();
    if (!Maker) return;
    const e = new Maker();
    ear.current = e;
    const before = text ? `${text.trimEnd()} ` : "";
    e.lang = navigator.language || "en-CA";
    e.interimResults = true;
    e.continuous = true;
    e.onresult = (r) => setText(before + Array.from(r.results).map((x) => x[0].transcript).join(""));
    e.onend = () => setHearing(false);
    e.onerror = () => setHearing(false);
    try {
      e.start();
      setHearing(true);
    } catch {
      setHearing(false);
    }
  };
  return (
    <>
    <section id="chat" aria-label="Talk to Tyrone" className={real ? "on" : undefined}>
      <header>
        <button aria-label="Past conversations" aria-expanded={shelf === "past"} onClick={() => setShelf(shelf === "past" ? "" : "past")}><Icon d="M4 7h16M4 12h10M4 17h13" /></button>
        <span />
        <button aria-label="New conversation" disabled={!lines.length} onClick={fresh}><Icon d="M12 5v14M5 12h14" /></button>
      </header>
      <div className="said" ref={list} role="log" aria-live="polite" aria-busy={busy} tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        <i className="room" />
        {!real && (
          <div className="hello">
            <h3><span>{hour()}</span>, <span translate="no">{name}</span>.</h3>
            <p>{awake || isPractice() ? "What's on your mind?" : "My thinking's switched off till Brent plugs it in, but I've still got my tricks."}</p>
            <div className="chips">{(canDraw || isPractice()) && <button className="hot3" onClick={() => setShelf("picture")}>Make a picture</button>}{STARTERS.map((s) => <button key={s} onClick={() => void send(s)}>{s}</button>)}</div>
          </div>
        )}
        {lines.map((l, i) => {
          const work = l.work ? works.get(l.work) : undefined;
          const asked = l.who === "tyrone" && l.photo ? pullPicture(lines[i - 1]?.text ?? "") : null;
          if (work || (l.who === "tyrone" && l.photo)) return <div key={l.work ?? l.photo} className="tyrone pic3"><PictureCard work={work} photo={l.photo} prompt={work?.prompt ?? asked?.prompt ?? ""} ratio={work?.ratio ?? asked?.ratio ?? "1:1"} still={still} grew={() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }} again={redo} edit={reword} /></div>;
          return (
            <div key={i} className={`${l.who}${l.aside ? " aside" : ""}`}>
              {l.photo && <img className="mypic" src={mediaUrl(l.photo)} alt="Your photo" loading="lazy" />}{l.who === "me" ? pullPicture(l.text) ? <Asked text={l.text} /> : <Mine text={l.text} still={still} /> : <div className="words" translate={l.aside ? undefined : "no"}><Words text={l.text} still={still} /></div>}
              {l.who === "tyrone" && !l.aside && !(busy && i === lines.length - 1) && <button className="copy" aria-label="Copy what he said" onClick={() => void navigator.clipboard?.writeText(l.text).then(() => { setCopied(i); setTimeout(() => setCopied(-1), 1600); })}>{copied === i ? "Copied" : <Icon d="M9 9h10v10H9zM5 15V5h10" />}</button>}
            </div>
          );
        })}
        {busy && lines[lines.length - 1]?.who === "me" && <div className="tyrone wait" aria-label="Tyrone is thinking"><i /><i /><i /></div>}
      </div>
      {(note || photo) && <div className="chatnote">{photo && <span className="held2"><img src={photo.url} alt="Photo ready to send" /><button type="button" aria-label="Take the photo off" onClick={() => setPhoto(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></span>}{note && (note.startsWith("Tyrone wrote something") ? <button className="link" onClick={() => setWhich("memory")}>{note}</button> : Object.values(DID).includes(note) ? <button className="link" onClick={() => setWhich(note === DID.note ? "notes" : "goals")}>{note}</button> : <p role="status">{note}</p>)}</div>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void attach(e.target.files?.[0]); e.target.value = ""; }} />
      {shelf === "tricks" && (
        <div className="tricks">
          <button onClick={() => { setSeed(null); setShelf("picture"); }}><Icon d="M5 19L15 9M14 4l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1L13 6.5zM19 12l.6 1.4 1.4.6-1.4.6L19 16l-.6-1.4L17 14l1.4-.6z" /><span>Picture</span></button>
          <button onClick={() => { setShelf(""); file.current?.click(); }}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" /><span>Photo</span></button>
          <button onClick={() => setShelf("gifs")}><i translate="no">GIF</i><span>A GIF</span></button>
          {TRICKS.map((t) => <button key={t.name} onClick={() => trick(t)}>{t.icon}<span>{t.name}</span></button>)}
        </div>
      )}
      {shelf === "picture" && <Maker again={seed} make={picture} close={() => { setSeed(null); setShelf((s) => (s === "picture" ? "" : s)); }} />}
      {shelf === "gifs" && <GifSheet ours close={() => setShelf("")} send={(g) => { setShelf(""); if ("own" in g) void send(`${text.trim()}\n${gifLine(g.own)}`); }} />}
      <form onSubmit={(e: { preventDefault(): void }) => { e.preventDefault(); void send(text); }}>
        <button type="button" className="plus" aria-label="Make a picture, or add a photo, GIF or trick" aria-expanded={shelf === "tricks"} onClick={() => setShelf(shelf === "tricks" ? "" : "tricks")}><Icon d="M12 5v14M5 12h14" /></button>
        <textarea ref={box} rows={1} value={text} maxLength={8000} aria-label="Say something to Tyrone" placeholder={hearing ? "I'm listening, partner" : "Talk to Tyrone"} enterKeyHint="send"
          onChange={(e: { target: { value: string } }) => setText(e.target.value)}
          onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} />
        {busy ? <button type="button" className="go2" aria-label="Stop him" onClick={() => stop.current?.abort()}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg></button>
          : text.trim() || photo || !earMaker() ? <button className="go2" aria-label="Send" disabled={!text.trim() && !photo}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
          : <button type="button" className={`go2${hearing ? " hot" : ""}`} aria-label={hearing ? "Stop listening" : "Speak instead of typing"} onClick={dictate}><Icon d="M12 4a2.6 2.6 0 0 1 2.6 2.6v5a2.6 2.6 0 0 1-5.2 0v-5A2.6 2.6 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21" /></button>}
      </form>
      <Pockets open={setWhich} left={leftToday(pock)} />
      {shelf === "past" && (
        <div className="past" role="dialog" aria-label="Past conversations">
          <button className="b pri" onClick={fresh}>New conversation</button>
          {threads.length > 0 && <Box label="Search what you've said" type="search" value={find} onChange={setFind} autoComplete="off" />}
          {hits ? <ul>{hits.map((h, i) => <li key={i}><button onClick={() => { setFind(""); void open(h.id); }}><b translate="no">{pullPicture(h.text)?.prompt ?? h.text}</b><small translate="no">{h.title}</small></button></li>)}{!hits.length && <li><p className="soft">Nothing about that yet.</p></li>}</ul> : threads.length ? <ul>{threads.map((t) => <li key={t.id} className={t.id === desk.id ? "here" : undefined}><button onClick={() => void open(t.id)}><b translate="no">{t.title}</b><small>{ago(t.at)}</small></button><button className={sure === t.id ? "sure" : undefined} aria-label={`Forget "${t.title}"`} onClick={() => void forget(t.id)}>{sure === t.id ? "Sure?" : <Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" />}</button></li>)}</ul> : <p className="soft">{isPractice() ? "Conversations are kept on the real site, not here." : "Nothing here yet. Say something and I'll remember it."}</p>}
          {threads.length > 1 && <button className="b sec" onClick={() => void forget("all")}>{sure === "all" ? "Tap again to forget them all" : "Forget every conversation"}</button>}
          <button className="b sec" onClick={() => go("memory")}>What he remembers about me</button>
          <button className="b sec" onClick={() => go("@tyrone")}>About Tyrone</button>
          <p className="fine">He's a robot and can be wrong. Your conversations are saved with your account so he can pick up where you left off. Other members can't see them.</p>
        </div>
      )}
    </section>
      {which === "goals" && <Goals p={pock} act={pocketAct} ask={from} close={() => setWhich("")} />}
      {which === "notes" && <Notes p={pock} act={pocketAct} ask={from} close={() => setWhich("")} />}
      {which === "memory" && <MemorySheet close={() => setWhich("")}>{memory}</MemorySheet>}
      {which === "sketch" && <Sketch mini={mini} critters={critters} show={(b, t) => void showSketch(b, t)} post={postSketch} pin={pinSketch} finish={canDraw || isPractice() ? finishSketch : undefined} close={() => setWhich("")} />}
    </>
  );
}
const DID: Record<string, string> = { goal: "Tyrone added that to your goals.", note: "Tyrone put that in your notes.", tick: "Tyrone ticked that off your goals." };
const hour = (h = new Date().getHours()) => (h < 5 ? "Up late" : h < 12 ? "Mornin'" : h < 17 ? "Afternoon" : "Evenin'");

const BOLD = /\*\*([^*\n]+)\*\*/;
/** The few words he leans on. */
const lean = (t: string): ReactNode[] => t.split(/(\*\*[^*\n]+\*\*)/).map((x, i) => (BOLD.test(x) ? <b key={i}>{x.slice(2, -2)}</b> : x));
type Block = { kind: "h" | "p" | "ul" | "ol"; rows: string[]; from?: number };
/** Headings, paragraphs, lists and steps, however he's spaced them. Anything else stays exactly as he wrote it. */
function blocks(text: string): Block[] {
  const out: Block[] = [];
  let gap = true;
  for (const raw of text.trim().split("\n")) {
    const r = raw.trimEnd();
    if (/^\s*::\s*gif\b/i.test(r)) { out.push({ kind: "p", rows: [r] }); gap = true; continue; }
    if (!r.trim()) { gap = true; continue; }
    const h = /^#{1,4}\s+(.+)$/.exec(r.trim());
    const dot = /^\s*[-*•]\s+(.+)$/.exec(r);
    const step = /^\s*(\d+)[.)]\s+(.+)$/.exec(r);
    const last = out[out.length - 1];
    if (h) out.push({ kind: "h", rows: [h[1].replace(/\*\*/g, "")] });
    else if (dot) { if (last?.kind === "ul") last.rows.push(dot[1]); else out.push({ kind: "ul", rows: [dot[1]] }); }
    else if (step) { if (last?.kind === "ol") last.rows.push(step[2]); else out.push({ kind: "ol", rows: [step[2]], from: Number(step[1]) }); }
    else if (!gap && last?.kind === "p") last.rows.push(r);
    else out.push({ kind: "p", rows: [r] });
    gap = false;
  }
  return out;
}
/** What they said, with the GIF they sent under it. */
function Mine({ text, still }: { text: string; still: boolean }) {
  const { text: t, gif } = pullGif(text);
  return <>{t && <p translate="no">{t}</p>}{gif && <GifPic g={gif} still={still} />}</>;
}
function Words({ text, still = false }: { text: string; still?: boolean }) {
  return (
    <>
      {blocks(text).map((b, i) => {
        if (b.kind === "h") return <h4 key={i}>{b.rows[0]}</h4>;
        if (b.kind === "ul") return <ul key={i}>{b.rows.map((r, k) => <li key={k}>{lean(r)}</li>)}</ul>;
        if (b.kind === "ol") return <ol key={i} start={b.from}>{b.rows.map((r, k) => <li key={k}>{lean(r)}</li>)}</ol>;
        const g = b.rows.length === 1 ? pullGif(b.rows[0]) : null;
        if (g && !g.text) return g.gif ? <GifPic key={i} g={g.gif} still={still} /> : null;
        return <p key={i}>{b.rows.map((r, k) => <span key={k}>{k > 0 && <br />}{lean(r)}</span>)}</p>;
      })}
    </>
  );
}
