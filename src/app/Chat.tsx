import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { gifLine, pullGif } from "../lib/home/gifs";
import { fileLine, isOpened, MOST_FILE_MB, MOST_PAPER, OPENED, PAPERS, PAPERS_A_DAY, PAPERS_AT_ONCE, paperLines, plainly, pullFile, pullPapers, type Paper } from "../lib/home/papers";
import { filmLine, LONG_SECS, MOST_SECS, MOST_SECS_OWNER, plainFilm, secsIn, pullFilm, pullReel, type FilmOrder } from "../lib/home/films";
import { hasDoc, pieces, unmarkedDocs } from "../lib/make/page";
import { lookedLine, pullLooked } from "../lib/home/look";
import { pullLive } from "../lib/home/recap";
import { Places } from "./Places";
import { pictureLine, plainOrder, pullPicture, type Order } from "../lib/home/images";
import type { Mini, Thread, Turn } from "../lib/home/shape";
import { forTyrone, pinUp } from "./walls";
import { fixFilm, ask, findTalk, fire, forgetThread, getThread, getThreads, isPractice, mediaUrl, sendMedia, sendPaper } from "./api";
import { ago, Icon } from "./bits";
import { Box } from "./fields";
import { STARTERS } from "./content";
import type { Engine } from "./engine";
import { tr } from "./lang";
import { draft } from "./now";
import { AskedFilm, FilmCard, FilmLens, reelsLeft } from "./Films";
import { anyLeft, dressReels, reelsIn, refreshReels, startReel, useReels, type ReelWork } from "./film/reelworks";
import { DocCard } from "./Papers";
import { Goals, leftToday, MemorySheet, Notes, Pockets, usePocket, type Which } from "./Pockets";
import { Asked, leftLine, Maker, nextSize, PictureCard } from "./Pictures";
import { Sketch } from "./Sketch";
import { refresh, start, useWorks, workIn, type Work } from "./works";
import { GifPic, GifSheet, shrink, WHY } from "./share";
import { MOON, pick } from "./voice";

type Line = Turn & { /** A picture on its way, or just in: see works.ts. */ work?: string; /** The same for a video: see film/reelworks.ts. */ reel?: string; /** A trick or a hello: said out loud, not part of the conversation. */ aside?: boolean };
/** What was on screen when you left the tab, so coming back doesn't lose your place. */
const desk: { lines: Line[]; id: string | null; /** Goes up whenever the conversation changes. */ n: number } = { lines: [], id: null, n: 0 };

type Ear = { start(): void; stop(): void; lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const earMaker = () => (typeof window === "undefined" ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as (new () => Ear) | undefined;

/** Talking to Tyrone. The whole screen is his: he's right there above the words, and he moves while he talks. */
/** Who can turn up in a video, if they'd like. Anything else, they just describe. */
const STARS = ["Tyrone", "My Georgie"];
export function Chat({ flat, onWallpaper, mini, critters, still = false, name, act, mumble, go, first, onFirst, memory, owner }: { /** Their own wallpaper's up, so there's no Tyrone standing over the words. */ flat: boolean; onWallpaper(): void; owner: boolean; mini: Mini; critters: string[]; still?: boolean; /** What he remembers, ready to open in a sheet. */ memory: ReactNode; name: string; /** Something to ask him the moment this opens. */ first: string; onFirst(): void; act: Engine["say"]; mumble(seconds: number): void; go(p: string): void }) {
  const [lines, setLines] = useState<Line[]>(desk.lines);
  const [text, setText] = useState(() => draft.get("chat"));
  useEffect(() => { draft.set("chat", text); }, [text]);
  const [photo, setPhoto] = useState<{ id: string; url: string; w?: number; h?: number } | null>(null);
  /** A file they're about to hand over. */
  const [paper, setPaper] = useState<{ name: string; body: string } | null>(null);
  /** Files Grok opens himself. They go up as soon as they're picked, so sending is instant. */
  const [papers, setPapers] = useState<{ n: number; name: string; far: number; got: Paper | null }[]>([]);
  const uploading = papers.some((p) => !p.got);
  /** The bar's set to make a picture, or a video, out of whatever's typed next. */
  const [lens, setLens] = useState<"" | "image" | "film" | "look">("");
  /** He's gone to look something up, and where. */
  const [away, setAway] = useState<"" | "web" | "x">("");
  const [cut, setCut] = useState<Pick<FilmOrder, "shape" | "secs"> & { was?: string }>({ shape: "9:16", secs: 10 });
  const [note, setNote] = useState("");
  const [which, setWhich] = useState<Which | "">("");
  const { p: pock, act: pocketAct, load: turnOut } = usePocket();
  const [find, setFind] = useState("");
  const [hits, setHits] = useState<Awaited<ReturnType<typeof findTalk>> | null>(null);
  useEffect(() => { if (!find.trim()) return setHits(null); let old = false; const t = setTimeout(() => void findTalk(find.trim()).then((h) => !old && setHits(h)), 300); return () => { old = true; clearTimeout(t); }; }, [find]);
  const file = useRef<HTMLInputElement>(null);
  const doc = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [awake, setAwake] = useState(true);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [shelf, setShelf] = useState<"" | "past" | "plus" | "gifs" | "picture">("");
  const [sure, setSure] = useState("");
  const [hearing, setHearing] = useState(false);
  const [copied, setCopied] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const stop = useRef<AbortController | null>(null);
  const ear = useRef<Ear | null>(null);
  /** Following the newest words. Only a finger going up lets go: a card growing underneath doesn't count. */
  const stuck = useRef(true);
  const rode = useRef(0);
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

  const send = async (said: string, drawn?: { id: string; url: string }, looking = false) => {
    const pic = drawn ?? photo;
    const handed = drawn ? [] : papers.flatMap((p) => (p.got ? [p.got] : []));
    const words = said.trim() || (pic ? "What do you make of this?" : paper || handed.length ? "Have a read of this." : "");
    if (!words || busy || (uploading && !drawn)) return;
    const mine = paper && !drawn ? `${words}\n${fileLine(paper.name, paper.body)}` : words;
    setPhoto(null);
    setPaper(null);
    if (!drawn) setPapers([]);
    setNote("");
    ear.current?.stop();
    stuck.current = true;
    setText("");
    setShelf("");
    setBusy(true);
    setLines((l) => [...l, { who: "me", text: paperLines(mine, handed), photo: pic?.id }]);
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
    }, ctrl.signal, pic?.id, handed, { asked: looking, gone: setAway });
    setAway("");
    if (r.from?.length && got) put(got + lookedLine(r.from));
    if (r.noted) setNote("Tyrone wrote something in your memory.");
    if (r.did?.length) { setNote(DID[r.did[0]] ?? ""); void turnOut(); }
    stop.current = null;
    if (r.error === "file" && !got) { setLines((l) => [...l, { who: "tyrone", text: "I couldn't get that file open, partner. Try sending it again, or a photo of the page.", aside: true }]); setBusy(false); desk.id = r.id; return; }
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
    if (r.film && !r.error) rolled.current(r.film);
  };
  /** What happens when he decides to make something: see `picture`. */
  const lit = useRef<(o: Order) => void>(() => undefined);
  const rolled = useRef<(o: FilmOrder) => void>(() => undefined);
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
    setPhoto({ id: up.id, url: URL.createObjectURL(p.blob), w: p.w, h: p.h });
    box.current?.focus();
  };
  /** A PDF, a Word file and the like go up for Grok to open. So does anything typed that's too long to carry in the message. */
  const upload = async (f: File) => {
    if (papers.length >= PAPERS_AT_ONCE) return setNote("Three at a time, partner. Send those first.");
    if (f.size > MOST_FILE_MB * 1024 * 1024) return setNote(PAPER_WHY.big);
    const n = Date.now() + Math.random();
    setNote("");
    setPapers((l) => [...l, { n, name: f.name, far: 0, got: null }]);
    const r = await sendPaper(f, (far) => setPapers((l) => l.map((p) => (p.n === n ? { ...p, far } : p))));
    if (r.ok) setPapers((l) => l.map((p) => (p.n === n ? { ...p, got: r.paper } : p)));
    else { setPapers((l) => l.filter((p) => p.n !== n)); setNote(PAPER_WHY[r.error] ?? PAPER_WHY.unavailable); }
  };
  /** Something short that's only words travels in the message, so he reads it where they are and nothing's uploaded. */
  const read = async (f?: File) => {
    if (!f) return;
    if (f.type.startsWith("image/")) return attach(f);
    if (isOpened(f.name)) return upload(f);
    if (!PAPERS.some((x) => f.name.toLowerCase().endsWith(x))) return setNote(PAPER_WHY.file);
    const all = f.size > 4_000_000 ? null : plainly(f.name, await f.text().catch(() => ""));
    if (all === "") return setNote(PAPER_WHY.empty);
    if (all === null || all.length > MOST_PAPER || paper) return upload(f);
    setPaper({ name: f.name, body: all });
    setNote("");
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
  // ---- making one straight from the bar ----
  const { quota, paused, busy: baking } = useWorks();
  const lensOn = () => {
    setNote("");
    // Shut, used up or not plugged in: the full page explains it better than a bar can.
    if (paused || !nextSize(quota) || !(canDraw || isPractice())) { setSeed(null); return setShelf("picture"); }
    setShelf("");
    setPaper(null);
    setPapers([]);
    setLens("image");
    box.current?.focus();
  };
  // ---- videos ----
  const reels = useReels();
  useEffect(() => dressReels(mini), [mini]);
  /** Fix Prompt: what they typed before it was fixed, in case they liked it better. */
  const [rough, setRough] = useState("");
  const [fixing, setFixing] = useState(false);
  const fixIt = async () => {
    if (fixing || !text.trim()) return;
    setFixing(true);
    setNote("Finding better words.");
    const r = await fixFilm({ idea: text.trim(), secs: secsIn(text) || cut.secs, shape: cut.shape, change: Boolean(cut.was) });
    setFixing(false);
    if (!r.ok) return setNote(r.error === "slow down" ? "That's a lot of fixing, partner. Give it an hour." : "Couldn't find the words just now. Yours still work.");
    setRough(text);
    setText(String(r.brief));
    setNote("There. Change anything you like.");
  };
  const [stars, setStars] = useState<string[]>([]);
  const film = (o: FilmOrder, his = false) => {
    const n = desk.n;
    const w = startReel(o, desk.id, (t) => { if (desk.n === n) desk.id = t; void past(); });
    if (!w) { setNote("I'm still writing the last one. Ask me again when it's done."); return; }
    stuck.current = true;
    setLines((l) => [...l, ...(his ? [] : [{ who: "me", text: filmLine(o) } as Line]), { who: "tyrone", text: "", reel: w.key }]);
    act("", his ? "cheer" : "nod");
  };
  rolled.current = (o) => film(o, true);
  const filmOn = (was?: { id: string; shape: FilmOrder["shape"]; secs: number }) => {
    setNote("");
    setShelf("");
    if (reels.paused) return setNote("Videos are closed for upgrades, partner. They'll be back soon.");
    if (!anyLeft(reels.quota)) return setNote("That's all of today's videos. More at midnight in Alberta.");
    if (!reels.on && !isPractice()) return setNote("My thinking's switched off till Brent plugs it in. Come back soon, partner.");
    setPaper(null);
    setPapers([]);
    setPhoto(null);
    setCut(was ? { shape: was.shape, secs: was.secs, was: was.id } : (c) => ({ shape: c.shape, secs: c.secs }));
    setLens("film");
    box.current?.focus();
  };
  const shootIt = () => {
    const brief = text.trim();
    if (!brief || reels.busy) return;
    // What they typed beats the button: "a 6 second video" is six seconds.
    const secs = Math.min(cut.was ? cut.secs : secsIn(brief) || cut.secs, owner ? MOST_SECS_OWNER : MOST_SECS);
    if (secs > LONG_SECS && reels.quota?.longGone) return setNote("That's today's long one used up. You can still have one up to 30 seconds.");
    film(plainFilm({ brief: `${brief.slice(0, 2900)}${stars.length ? `\n(${tr("Starring")}: ${stars.map((s) => tr(s)).join(", ")})` : ""}`, shape: cut.shape, secs, was: cut.was ?? "" }));
    setRough("");
    setStars([]);
    setText("");
    setLens("");
  };
  const reshoot = (was: ReelWork) => { const n = desk.n; const w = startReel(was, desk.id, (t) => { if (desk.n === n) desk.id = t; }); if (w) setLines((l) => l.map((x) => (x.reel === was.key ? { ...x, reel: w.key } : x))); };
  const press = () => (lens === "look" ? (setLens(""), void send(text, undefined, true)) : lens === "image" ? develop() : lens === "film" ? shootIt() : void send(text));
  /** Asking for a document is only asking. This starts the sentence, so nobody has to wonder how. */
  const paperwork = () => { setShelf(""); setLens(""); setText((t) => t || `${tr("Make me a PDF of")} `); requestAnimationFrame(() => { const b = box.current; b?.focus(); b?.setSelectionRange(b.value.length, b.value.length); }); };
  const develop = () => {
    const prompt = text.trim();
    const size = nextSize(quota);
    if (!prompt || baking || !size) return;
    picture(plainOrder({ prompt, size, ...(photo && { kind: "like", refs: [photo.id] }) }));
    setText("");
    setPhoto(null);
    setLens("");
  };
  /** Style, shape, size and the rest, with what they've typed already filled in. */
  const options = () => { setSeed(plainOrder({ prompt: text.trim(), size: nextSize(quota) ?? "1k", ...(photo && { kind: "like", refs: [photo.id] }) })); setText(""); setPhoto(null); setLens(""); setShelf("picture"); };
  const redo = (was: Work) => { const w = begin(was); if (w) setLines((l) => l.map((x) => (x.work === was.key ? { ...x, work: w.key } : x))); };
  const reword = (a: Order) => { setSeed(a); setShelf("picture"); };
  // One that was still developing when the page was closed gets its place back.
  useEffect(() => { void refresh().then((l) => { const t = l[l.length - 1]?.thread; if (t && !desk.lines.some((x) => !x.aside)) void open(t); }); void refreshReels().then((l) => { const t = l[l.length - 1]?.thread; if (t && !desk.lines.some((x) => !x.aside)) void open(t); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
    setLines([...t, ...workIn(id).map((w): Line => ({ who: "tyrone", text: "", work: w.key })), ...reelsIn(id).map((w): Line => ({ who: "tyrone", text: "", reel: w.key }))]);
  };
  const forget = async (id: string) => {
    if (sure !== id) return setSure(id);
    setSure("");
    if (!(await forgetThread(id)).ok) return;
    if (id === "all" || id === desk.id) { desk.id = null; desk.n += 1; setLines([]); }
    void past();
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
    <section id="chat" aria-label="Talk to Tyrone" className={`${real ? "on" : ""}${flat ? " flat" : ""}` || undefined}>
      <header>
        <button aria-label="Past conversations" aria-expanded={shelf === "past"} onClick={() => setShelf(shelf === "past" ? "" : "past")}><Icon d="M4 7h16M4 12h10M4 17h13" /></button>
        <span />
        <button aria-label="New conversation" disabled={!lines.length} onClick={fresh}><Icon d="M12 5H6.500A2.500 2.500 0 0 0 4 7.500v10A2.500 2.500 0 0 0 6.500 20h10a2.500 2.500 0 0 0 2.500-2.500V12M10 14l.6-2.900L18 3.700a1.600 1.600 0 0 1 2.300 2.300l-7.400 7.400z" /></button>
      </header>
      <div className="said" ref={list} role="log" aria-live="polite" aria-busy={busy} tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; const up = el.scrollTop < rode.current - 2; rode.current = el.scrollTop; if (el.scrollHeight - el.scrollTop - el.clientHeight < 60) stuck.current = true; else if (up) stuck.current = false; }}>
        <i className="room" />
        {!real && (
          <div className="hello">
            {flat && <img className="hisface" src="/icons/tyrone.webp" alt="" />}
            <h3><span>{hour()}</span>, <span translate="no">{name}</span>.</h3>
            <p>{awake || isPractice() ? "What's on your mind?" : "My thinking's switched off till Brent plugs it in. Come back soon, partner."}</p>
            <div className="chips">{(canDraw || isPractice()) && <button className="hot3" onClick={lensOn}>Create an image</button>}{(reels.on || isPractice()) && <button className="hot3" onClick={() => filmOn()}>Create a video</button>}{STARTERS.map((s) => <button key={s} onClick={() => void send(s)}>{s}</button>)}</div>
          </div>
        )}
        {lines.map((l, i) => {
          const work = l.work ? works.get(l.work) : undefined;
          const asked = l.who === "tyrone" && l.photo ? pullPicture(lines[i - 1]?.text ?? "") : null;
          if (work || (l.who === "tyrone" && l.photo)) return <div key={l.work ?? l.photo} className="tyrone pic3"><PictureCard work={work} photo={l.photo} prompt={work?.prompt ?? asked?.prompt ?? ""} ratio={work?.ratio ?? asked?.ratio ?? "1:1"} still={still} grew={() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }} again={redo} edit={reword} /></div>;
          const reel = l.who === "tyrone" ? pullReel(l.text) : null;
          if (l.reel || reel) return <div key={l.reel ?? reel} className="tyrone pic3"><FilmCard work={l.reel ? reels.works.get(l.reel) : undefined} id={reel ?? undefined} owner={owner} still={still} grew={() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }} again={reshoot} edit={(id, shape, secs) => filmOn({ id, shape, secs })} /></div>;
          return (
            <div key={i} className={`${l.who}${l.aside ? " aside" : ""}`}>
              {l.photo && <img className="mypic" src={mediaUrl(l.photo)} alt="Your photo" loading="lazy" />}{l.who === "me" ? pullPicture(l.text) ? <Asked text={l.text} /> : pullFilm(l.text) ? <AskedFilm text={l.text} /> : <Mine text={l.text} still={still} /> : <Told text={l.text} aside={l.aside} still={still} writing={busy && i === lines.length - 1} grew={() => { const el = list.current; if (el && i === lines.length - 1) el.scrollTop = el.scrollHeight; }} />}
              {l.who === "tyrone" && !l.aside && !(busy && i === lines.length - 1) && <button className="copy" aria-label="Copy what he said" onClick={() => void navigator.clipboard?.writeText(unmarkedDocs(pullLooked(l.text).said)).then(() => { setCopied(i); setTimeout(() => setCopied(-1), 1600); })}>{copied === i ? "Copied" : <Icon d="M9 9h10v10H9zM5 15V5h10" />}</button>}
              {!busy && !lens && i === lines.length - 1 && moreToIt(l) && <button className="gofurther" onClick={() => void send(tr("Tell me more about that."))}>Tell me more</button>}
            </div>
          );
        })}
        {busy && lines[lines.length - 1]?.who === "me" && <div className="tyrone wait" role="status" aria-label={away ? undefined : "Tyrone is thinking"}><i /><i /><i />{away && <span>{away === "x" ? "Checking what people are posting" : "Looking it up"}</span>}</div>}
      </div>
      {(note || photo || paper || papers.length > 0) && <div className="chatnote">{papers.map((p) => <span key={p.n} className={`paperchip${p.got ? "" : " going"}`} style={{ "--far": p.far } as Record<string, number>}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 15.500h6" /><b translate="no">{p.name}</b>{!p.got && <small role="status">{p.far < 1 ? "Sending" : "Opening"}</small>}<button type="button" aria-label="Take the file off" onClick={() => setPapers((l) => l.filter((x) => x.n !== p.n))}><Icon d="M5 5l14 14M19 5L5 19" /></button></span>)}{paper && <span className="paperchip"><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 15.500h6" /><b translate="no">{paper.name}</b><button type="button" aria-label="Take the file off" onClick={() => { setPaper(null); setNote(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button></span>}{photo && <span className="held2"><img src={photo.url} alt="Photo ready to send" /><button type="button" aria-label="Take the photo off" onClick={() => setPhoto(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></span>}{note && (note.startsWith("Tyrone wrote something") ? <button className="link" onClick={() => setWhich("memory")}>{note}</button> : Object.values(DID).includes(note) ? <button className="link" onClick={() => setWhich(note === DID.note ? "notes" : "goals")}>{note}</button> : <p role="status">{note}</p>)}</div>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void attach(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={doc} type="file" accept={`${[...OPENED, ...PAPERS].join(",")},text/*,application/pdf`} hidden onChange={(e: { target: HTMLInputElement }) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
      {shelf === "plus" && (
        <div className="plusmenu" role="menu" aria-label="Add something">
          <button role="menuitem" className="first" onClick={lensOn}><Icon d="M4 5h16v14H4zM4 16l4.500-4.500 3.500 3.500 2.500-2.500L20 18M15.500 9.500h.01" /><span><b>Create an image</b><small>{paused ? "Closed for upgrades" : quota && nextSize(quota) ? leftLine(quota, nextSize(quota)!) : quota ? "None left today" : "Say what you want to see"}</small></span></button>
          <button role="menuitem" onClick={() => filmOn()}><Icon d="M4 6h11v12H4zM15 10l5-3v10l-5-3z" /><span><b>Create a video</b><small>{reels.paused ? "Closed for upgrades" : reelsLeft(reels.quota) || "He writes it, your phone films it"}</small></span></button>
          <button role="menuitem" onClick={paperwork}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6" /><span><b>Make a document</b><small>PDF, Word or Excel, yours to save</small></span></button>
          <button role="menuitem" onClick={() => { setShelf(""); setNote(""); setLens("look"); box.current?.focus(); }}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c2.500 2.300 3.700 5.200 3.700 8.500s-1.200 6.200-3.700 8.500c-2.500-2.300-3.700-5.200-3.700-8.500s1.200-6.200 3.700-8.500z" /><span><b>Look something up</b><small>News, scores, prices, anything on the web</small></span></button>
          <button role="menuitem" className="after" onClick={() => { setShelf(""); file.current?.click(); }}><Icon d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10.200a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400z" /><span><b>Add a photo</b><small>Take one or pick one, and he'll have a look</small></span></button>
          <button role="menuitem" onClick={() => { setShelf(""); doc.current?.click(); }}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 15.500h6" /><span><b>Add a file</b><small>PDF, Word, Excel, slides or notes</small></span></button>
          <button role="menuitem" onClick={() => setShelf("gifs")}><i translate="no">GIF</i><span><b>Send a GIF</b><small>From the squad's own</small></span></button>
          <button role="menuitem" className="after" onClick={() => { setShelf(""); onWallpaper(); }}><Icon d="M5 4h14v16H5zM5 15l4-4 3.500 3.500 2-2L19 16.500M14.500 8.500h.01" /><span><b>Change the wallpaper</b><small>What's behind this chat</small></span></button>
        </div>
      )}
      {shelf === "picture" && <Maker again={seed} make={picture} close={() => { setSeed(null); setShelf((s) => (s === "picture" ? "" : s)); }} />}
      {shelf === "gifs" && <GifSheet ours close={() => setShelf("")} send={(g) => { setShelf(""); if ("own" in g) void send(`${text.trim()}\n${gifLine(g.own)}`); }} />}
      {lens === "film" && <div className="lens forfilm" role="status"><i /><p><b>{cut.was ? "Change the video" : "Create a video"}</b>{reels.quota && <small>{reelsLeft(reels.quota)}</small>}</p><button type="button" className="x" aria-label="Never mind the video" onClick={() => setLens("")}><Icon d="M5 5l14 14M19 5L5 19" /></button><FilmLens owner={owner} o={cut} set={(o) => setCut({ ...cut, ...o })} /><div className="reelhelp"><button type="button" disabled={fixing || !text.trim()} onClick={() => void fixIt()}><Icon d="M5 19L15 9M14 4l1 2.5L17.5 7.5 15 8.5 14 11 13 8.5 10.5 7.5 13 6.5zM19 12l.6 1.4L21 14l-1.4.6L19 16l-.6-1.4L17 14l1.4-.6z" />{fixing ? "Fixing" : "Fix Prompt"}</button>{rough && !fixing && <button type="button" onClick={() => { setText(rough); setRough(""); setNote(""); }}>Put mine back</button>}{!cut.was && STARS.map((s) => <button type="button" key={s} aria-pressed={stars.includes(s)} onClick={() => setStars((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]))}>{s}</button>)}</div></div>}
      {lens === "look" && <div className="lens forlook" role="status"><i /><p><b>Look something up</b><small>He checks the web before he answers</small></p><button type="button" className="x" aria-label="Never mind looking it up" onClick={() => setLens("")}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
      {lens === "image" && <div className="lens" role="status"><i /><p><b>Create an image</b>{quota && nextSize(quota) && <small>{leftLine(quota, nextSize(quota)!)}</small>}</p><button type="button" onClick={options}>Options</button><button type="button" className="x" aria-label="Never mind the image" onClick={() => setLens("")}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
      <form className={lens ? "lit" : undefined} onSubmit={(e: { preventDefault(): void }) => { e.preventDefault(); press(); }}>
        <button type="button" className="plus" hidden={lens === "film" || lens === "look"} aria-label={lens ? "Add a photo for it to go by" : "Make or add something"} aria-expanded={shelf === "plus"} onClick={() => (lens ? file.current?.click() : setShelf(shelf === "plus" ? "" : "plus"))}><Icon d="M12 5v14M5 12h14" /></button>
        <textarea ref={box} rows={1} value={text} maxLength={8000} aria-label="Say something to Tyrone" placeholder={hearing ? "I'm listening, partner" : lens === "film" ? (cut.was ? "What should change?" : "Describe your video") : lens === "look" ? "What should he look up?" : lens ? "Describe your image" : "Talk to Tyrone"} enterKeyHint="send"
          onChange={(e: { target: { value: string } }) => setText(e.target.value)}
          onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); press(); } }} />
        {busy ? <button type="button" className="go2" aria-label="Stop him" onClick={() => stop.current?.abort()}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg></button>
          : text.trim() || photo || paper || papers.length || !earMaker() ? <button className="go2" aria-label={lens && lens !== "look" ? "Make it" : "Send"} disabled={lens ? !text.trim() || (lens === "film" ? reels.busy : lens === "image" && baking) : uploading || (!text.trim() && !photo && !paper && !papers.length)}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
          : <button type="button" className={`go2${hearing ? " hot" : ""}`} aria-label={hearing ? "Stop listening" : "Speak instead of typing"} onClick={dictate}><Icon d="M12 4a2.6 2.6 0 0 1 2.6 2.6v5a2.6 2.6 0 0 1-5.2 0v-5A2.6 2.6 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21" /></button>}
      </form>
      <Pockets open={setWhich} left={leftToday(pock)} />
      {shelf === "past" && (
        <div className="past" role="dialog" aria-label="Past conversations">
          <button className="b pri" onClick={fresh}>New conversation</button>
          {threads.length > 0 && <Box label="Search what you've said" type="search" value={find} onChange={setFind} autoComplete="off" />}
          {hits ? <ul>{hits.map((h, i) => <li key={i}><button onClick={() => { setFind(""); void open(h.id); }}><b translate="no">{pullPicture(h.text)?.prompt ?? pullFilm(h.text)?.brief ?? unmarkedDocs(pullLive(pullLooked(pullPapers(h.text).said || h.text).said).said)}</b><small translate="no">{h.title}</small></button></li>)}{!hits.length && <li><p className="soft">Nothing about that yet.</p></li>}</ul> : threads.length ? <ul>{threads.map((t) => <li key={t.id} className={t.id === desk.id ? "here" : undefined}><button onClick={() => void open(t.id)}><b translate="no">{t.title}</b><small>{ago(t.at)}</small></button><button className={sure === t.id ? "sure" : undefined} aria-label={`Forget "${t.title}"`} onClick={() => void forget(t.id)}>{sure === t.id ? "Sure?" : <Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" />}</button></li>)}</ul> : <p className="soft">{isPractice() ? "Conversations are kept on the real site, not here." : "Nothing here yet. Say something and I'll remember it."}</p>}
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
const PAPER_WHY: Record<string, string> = {
  file: "I couldn't make sense of that one. PDF, Word, Excel, PowerPoint and anything typed all work, as long as they aren't locked with a password.",
  empty: "There's nothing written in that one. If it's a scan, send me a photo of the page.",
  big: `That one's over ${MOST_FILE_MB} MB. Send me the part that matters.`,
  "slow down": `That's ${PAPERS_A_DAY} files today, partner. More tomorrow.`,
  asleep: "My thinking's switched off till Brent plugs it in. Come back soon, partner.",
  unavailable: "That didn't send. Try again.",
};
const DID: Record<string, string> = { goal: "Tyrone added that to your goals.", note: "Tyrone put that in your notes.", tick: "Tyrone ticked that off your goals.", library: "Tyrone wrote that in the squad library." };
/** A short answer with something behind it gets a way to hear the rest. Small talk, documents, questions back and long answers don't. */
const moreToIt = (l: Line) => { if (l.who !== "tyrone" || l.aside || hasDoc(l.text)) return false; const t = pullLooked(l.text).said.trim(); return t.length > 110 && t.length < 900 && !/[?\uff1f]\W*$/.test(t); };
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
  const { said: all, papers } = pullPapers(pullLive(text).said);
  const { said, file } = pullFile(all);
  const { text: t, gif } = pullGif(said);
  return <>{papers.map((p) => <span key={p.id} className="paperchip"><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 15.500h6" /><b translate="no">{p.name}</b></span>)}{file && <span className="paperchip"><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 15.500h6" /><b translate="no">{file.name}</b></span>}{t && <p translate="no">{t}</p>}{gif && <GifPic g={gif} still={still} />}</>;
}
/** What he said, with any documents in it as cards. */
function Told({ text, aside, still, writing, grew }: { text: string; aside?: boolean; still: boolean; writing: boolean; grew(): void }) {
  const { said, from } = pullLooked(text);
  return <>{pieces(said).map((p, i) => (typeof p === "string" ? <div key={i} className="words" translate={aside ? undefined : "no"}><Words text={p} still={still} /></div> : <DocCard key={i} d={p} writing={writing} grew={grew} />))}<Places from={from} /></>;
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
