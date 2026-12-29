import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fits, gifName, type Gif } from "../lib/home/gifs";
import { MARKS, MOST_SAID, type Fire as Room, type Mark, type Said } from "../lib/home/fire";
import { findFire, fire, getFire, mediaUrl, sendMedia } from "./api";
import { Face, Icon, plate } from "./bits";
import type { Engine } from "./engine";
import { tr } from "./lang";
import { draft } from "./now";
import { Places } from "./Places";
import { CheerCard, Clip, FileCard, FILES, GifPic, GifSheet, keep, MOST_FILE, Pic, PollCard, PollSheet, Recorder, Shared, shrink, StickerSheet, Voice, WHY } from "./share";
import { atsIn, doorAt } from "../lib/home/doors";
import { DoorCards, DoorWord, Offers, useOffers, type Art, type Offer } from "./Doors";
import { season, type Backdrop } from "../lib/home/backdrop";
import { homeDay } from "../lib/home/zone";
import { Backdrop as Back } from "./Backdrop";
import { dye, RoleTag } from "./Looks";
import type { Spot } from "./skymap";

const MARK: Record<Mark, string> = { heart: "❤️", laugh: "😂", moon: "🌙", fire: "🔥", wow: "😮" };
const MARK_NAME: Record<Mark, string> = { heart: "Love", laugh: "Ha", moon: "Moon", fire: "Fire", wow: "Wow" };
const NAMED = /((?:^|[^\p{L}\p{N}@])@?tyrone(?:bot)?(?![\p{L}\p{N}]))|(@[a-z0-9_]{3,20})|((?:https?:\/\/)?(?:[\w-]+\.)*(?:tiktok\.com|youtube\.com|youtu\.be|spotify\.com|thehollowrealm\.com)[^\s]*)/giu;
/** Their words, with names you can tap and links that work. Everything else is left exactly as typed. */
function Text({ body, go, art, names, me }: { body: string; go(p: string): void; art: Art; /** What people we can see are called, by username. */ names: Map<string, string>; me: string }) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of body.matchAll(NAMED)) {
    const i = m.index;
    if (i > at) out.push(body.slice(at, i));
    if (m[1]) { const lead = /^[^\p{L}@]/u.test(m[1]) ? m[1][0] : ""; out.push(lead, <b key={i} className="ty">{m[1].slice(lead.length)}</b>); }
    else if (m[2]) {
      const u = m[2].slice(1).toLowerCase();
      const d = doorAt(u);
      out.push(d ? <DoorWord key={i} d={d} art={art} go={go} /> : <button key={i} className={u === me ? "atname you" : "atname"} onClick={() => go(`@${u}`)}>@{names.get(u) ?? m[2].slice(1)}</button>);
    }
    else out.push(<a key={i} href={/^https?:/i.test(m[3]) ? m[3] : `https://${m[3]}`} target="_blank" rel="noopener noreferrer nofollow">{m[3].replace(/^https?:\/\/(www\.)?/i, "")}</a>);
    at = i + m[0].length;
  }
  out.push(body.slice(at));
  return <p translate="no">{out}</p>;
}
const clock = (iso: string) => new Date(iso).toLocaleTimeString(document.documentElement.lang || [], { hour: "numeric", minute: "2-digit" });
const day = (iso: string) => { const d = new Date(iso); const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); if (n === 0 || n === 1) { const w = new Intl.RelativeTimeFormat(document.documentElement.lang || "en", { numeric: "auto" }).format(-n, "day"); return w.charAt(0).toUpperCase() + w.slice(1); } return d.toLocaleDateString(document.documentElement.lang || [], { weekday: "long", month: "long", day: "numeric" }); };

type Held = { kind: "file"; url: string; blob: Blob; name: string } | { kind: "photo"; url: string; blob: Blob; w: number; h: number } | { kind: "sticker"; id: string; url: string; name: string } | { kind: "gif"; url: string; gif: Gif };
/** A wallpaper nobody's arrived to late: it fades in over the plain fire once it's there. */
const Hung = ({ b, spot, lang, still }: { b: Backdrop; spot: Spot | null; lang: string; still: boolean }) => <div className="hung"><Back b={b} spot={spot} lang={lang} still={still} /></div>;
/** Everybody round one fire. Say Tyrone's name and he pulls up a chair. */
export function Fire({ owner, me, go, art, live = false, say, onSeen, still = false, back, spot, lang, onCamp, onWallpaper, fresh }: { /** Their own wallpaper for it, if they've hung one. Only they see it. */ back: Backdrop | null; spot: Spot | null; lang: string; onCamp(c: { back: Backdrop | null; auto: boolean }): void; onWallpaper(): void; /** Goes up when Brent's just changed it. */ fresh: number; still?: boolean; owner: boolean; me: string; go(p: string): void; /** The picture on each app's icon. */ art: Art; live?: boolean; say: Engine["say"]; onSeen(id: number): void }) {
  const [said, setSaid] = useState<Said[] | null>(null);
  const [here, setHere] = useState<Room["here"] | null>(null);
  const [text, setText] = useState(() => draft.get("fire"));
  const [tray, setTray] = useState<"" | "more" | "stickers" | "gifs" | "poll" | "voice">("");
  const [find, setFind] = useState<string | null>(null);
  const [hits, setHits] = useState<Said[] | null>(null);
  const [camp, setCamp] = useState<Backdrop | null>(null);
  const [pinned, setPinned] = useState<Said | null>(null);
  const [change, setChange] = useState<Said | null>(null);
  const [glow, setGlow] = useState(0);
  const [box2, setBox2] = useState(false);
  const papers = useRef<HTMLInputElement>(null);
  /** Looking at an older stretch, with a gap between it and now. */
  const [away, setAway] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [to, setTo] = useState<Said | null>(null);
  /** Picked, but still on their device. It goes when they press Send, with whatever they write. */
  const [held, setHeld] = useState<Held | null>(null);
  const [going, setGoing] = useState(false);
  const hold = useCallback((h: Held | null) => setHeld((old) => { if (old?.kind === "photo") URL.revokeObjectURL(old.url); return h; }), []);
  useEffect(() => () => hold(null), [hold]);
  const [pick, setPick] = useState(0);
  const [note, setNote] = useState("");
  useEffect(() => { if (!change) draft.set("fire", text); }, [text, change]);
  useEffect(() => { if (!find?.trim()) return setHits(null); let old = false; const t = setTimeout(() => void findFire(find.trim()).then((h) => !old && setHits(h)), 300); return () => { old = true; clearTimeout(t); }; }, [find]);
  const [lost, setLost] = useState(false);
  const [more, setMore] = useState(true);
  const [below, setBelow] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const rev = useRef<number | null>(null);
  const stuck = useRef(true);
  const busy = useRef(false);
  const quick = useRef<() => void>(() => undefined);
  useEffect(() => { if (fresh) quick.current(); }, [fresh]);

  const merge = useCallback((next: Said[]) => setSaid((now) => { const m = new Map((now ?? []).map((s) => [s.id, s])); for (const s of next) m.set(s.id, s); return [...m.values()].sort((a, b) => a.id - b.id); }), []);
  // Looks for new words often while people are talking, less when it's quiet, and never in a tab nobody's looking at.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lull = 0;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const first = rev.current === null;
      const r = await getFire(first ? {} : { after: rev.current! });
      if (stop) return;
      if (r) {
        const fresh = first || r.rev > rev.current!;
        lull = fresh ? 0 : lull + 1;
        rev.current = r.rev;
        setHere(r.here);
        setPinned(r.pinned);
        setCamp((c) => (JSON.stringify(c) === JSON.stringify(r.back) ? c : r.back));
        onCamp({ back: r.back, auto: r.auto });
        if (first && r.said.length < 50) setMore(false);
        merge(r.said);
      }
      setLost(!r);
      timer = setTimeout(load, !r ? 8000 : lull < 12 ? 2500 : lull < 40 ? 6000 : 15_000);
    };
    quick.current = () => { lull = 0; void load(); };
    const wake = () => { if (!document.hidden) quick.current(); };
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [merge]);
  const last = said?.at(-1)?.id ?? 0;
  useEffect(() => { if (last) onSeen(last); }, [last, onSeen]);
  const count = said?.length ?? 0;
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (stuck.current) { el.scrollTop = el.scrollHeight; setBelow(0); }
    else setBelow((n) => n + 1);
  }, [count]);
  useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [said]);
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "auto"; b.style.height = `${Math.min(b.scrollHeight, 132)}px`; }, [text]);
  // The box sits on top of the keyboard.
  useEffect(() => {
    const v = window.visualViewport;
    const fit = () => { document.documentElement.style.setProperty("--kb", `${v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0}px`); const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; };
    v?.addEventListener("resize", fit);
    v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.removeProperty("--kb"); };
  }, []);

  const older = async () => {
    const el = list.current;
    const first = said?.[0]?.id;
    if (!first || !el) return;
    const tall = el.scrollHeight - el.scrollTop;
    const r = await getFire({ before: first });
    if (!r) return;
    stuck.current = false;
    if (r.said.length < 50) setMore(false);
    merge(r.said);
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - tall; setBelow(0); });
  };
  /** Back to the newest words, dropping the older stretch. */
  const newest = async () => {
    if (away) { rev.current = null; stuck.current = true; setSaid([]); setMore(true); setAway(false); quick.current(); return; }
    stuck.current = true;
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
    setBelow(0);
  };
  /** To one message, however long ago it was. */
  const jump = async (id: number) => {
    setFind(null);
    stuck.current = false;
    if (!said?.some((s) => s.id === id)) {
      const r = await getFire({ around: id });
      if (!r?.said.length) return setNote("That one's been taken down.");
      setSaid(r.said);
      setMore(true);
      setAway(true);
    }
    setGlow(id);
    setTimeout(() => document.getElementById(`s${id}`)?.scrollIntoView({ block: "center" }), 60);
    setTimeout(() => setGlow(0), 2600);
  };
  /** Says it, whatever it's made of. False means it didn't go, and nothing they picked or wrote is lost. */
  const put = async (words: string, extra: { media?: string; sticker?: string; gif?: Gif } = {}): Promise<boolean> => {
    const re = to;
    if (away) await newest();
    stuck.current = true;
    const r = await fire({ do: "say", text: words, to: re?.id ?? null, ...extra });
    if (!r.ok) { setNote(r.error === "text" ? "Keep it to words, partner. Only TikTok, YouTube and Spotify links work here." : r.error === "slow down" ? "Easy, partner. Give it a few seconds." : "That didn't send. Try again."); return false; }
    setTo(null);
    setNote("");
    if (r.woke) { void fire({ do: "wake", id: Number(r.id) }).then(() => quick.current()); setTimeout(() => quick.current(), 350); }
    quick.current();
    return true;
  };
  const photo = async (f?: File) => {
    if (!f) return;
    setTray("");
    setNote("Opening your photo.");
    const p = await shrink(f);
    if (typeof p === "string") return setNote(WHY[p]);
    setNote("");
    hold({ kind: "photo", url: URL.createObjectURL(p.blob), blob: p.blob, w: p.w, h: p.h });
    box.current?.focus();
  };
  const paper = (f?: File) => {
    if (!f) return;
    setTray("");
    if (f.type.startsWith("image/")) return void photo(f);
    if (!FILES.some((x) => f.name.toLowerCase().endsWith(x))) return setNote("That kind of file can't go up here. PDFs, Word, Excel, PowerPoint, text files and MP3s can.");
    if (f.size > MOST_FILE) return setNote("That one's over 2.9 MB, which is as much as fits. Try a smaller copy.");
    setNote("");
    hold({ kind: "file", url: "", blob: f, name: f.name });
    box.current?.focus();
  };
  const send = async () => {
    const body = text.trim();
    if ((!body && !held) || busy.current) return;
    if (change) {
      const r = await fire({ do: "edit", id: change.id, text: body });
      if (!r.ok) return setNote("You can only fix a message in its first hour.");
      setChange(null);
      setText("");
      return quick.current();
    }
    busy.current = true;
    setGoing(true);
    // Words clear straight away so the next line can be started. If it doesn't go, they come back.
    if (!held) setText("");
    let sent = false;
    if (held?.kind === "photo") {
      setNote("Sending your photo.");
      const up = await sendMedia(held.blob, { w: held.w, h: held.h });
      if (up.ok) sent = await put(body, { media: up.id });
      else setNote(WHY[up.error] ?? WHY.unavailable);
    } else if (held?.kind === "file") {
      setNote("Sending your file.");
      const up = await sendMedia(held.blob, { name: held.name });
      if (up.ok) sent = await put(body, { media: up.id });
      else setNote(up.error === "file" ? "That file isn't what its name says it is, so it can't go up." : WHY[up.error] ?? WHY.unavailable);
    } else sent = await put(body, held?.kind === "sticker" ? { sticker: held.id } : held?.kind === "gif" ? { gif: held.gif } : {});
    busy.current = false;
    setGoing(false);
    if (sent && held) { setText(""); hold(null); }
    if (!sent && !held) setText((now) => now || body);
  };
  const act = async (s: Said, body: { do: "drop" | "flag" } | { do: "pin"; on: boolean }, line: string) => { setPick(0); const r = await fire({ ...body, id: s.id }); if (r.ok) say(line, "nod"); quick.current(); };
  const mark = (s: Said, m: Mark) => {
    const [n, mine] = s.marks[m] ?? [0, false];
    const next = { ...s.marks, [m]: [n + (mine ? -1 : 1), !mine] as [number, boolean] };
    if (next[m]![0] <= 0) delete next[m];
    merge([{ ...s, marks: next }]);
    setPick(0);
    void fire({ do: "mark", id: s.id, mark: m, on: !mine }).then(() => quick.current());
  };
  /** A message in the reader's own language, under the one that was written. Only they see it. */
  const [tongues, setTongues] = useState<Record<number, { text: string; note: string }>>({});
  const translate = async (s: Said) => {
    setPick(0);
    const put = (text: string, note: string) => setTongues((t) => ({ ...t, [s.id]: { text, note } }));
    put("", "Translating.");
    const r = await fire({ do: "tongue", id: s.id });
    put(r.ok ? String(r.text ?? "") : "", r.ok ? "That's already in your language." : r.error === "slow down" ? "That's a lot of translating for one day. More tomorrow." : "Couldn't translate that just now. Try again in a minute.");
  };
  const reply = (s: Said) => { setTo(s); setPick(0); box.current?.focus(); };
  // An @ to finish for them: somebody who's about, an app, or anybody in the squad.
  const half = /(?:^|[\s(])@([a-z0-9_]{0,20})$/i.exec(text)?.[1]?.toLowerCase();
  const about = useMemo(() => [...(here?.faces ?? []), ...[...(said ?? [])].reverse().flatMap((s) => (s.from ? [s.from] : []))], [here, said]);
  const offered = useOffers(change ? undefined : half, about, me, owner);
  const [on, setOn] = useState(0);
  useEffect(() => setOn(0), [half]);
  const finish = (o: Offer) => { setText(text.replace(/@[a-z0-9_]*$/i, `@${o.at} `)); box.current?.focus(); };
  const called = useMemo(() => new Map(about.map((p) => [p.u, p.name])), [about]);
  /** Georgies we've already got to hand, by whose they are. */
  const faces = new Map([...(here?.faces ?? []), ...(said ?? []).flatMap((s) => (s.from ? [s.from] : []))].map((p) => [p.u, p.mini]));
  const quickly = useMemo(() => fits(text), [text]);
  const shown = (said ?? []).filter((s) => !s.gone || s.re || s.mine);
  const wall = back ?? camp;
  /** Nothing but the view, for as long as they like. */
  const [view, setView] = useState(false);
  const [first, setFirst] = useState(false);
  // The first time each day that there's something new up, everybody gets a look at it before the talking starts.
  const worth = wall && (season(wall.k) || wall.k.startsWith("place:")) ? wall.k : "";
  useEffect(() => { if (!worth) return; try { const tag = `${worth} ${homeDay()}`; if (localStorage.getItem("camp-seen") === tag) return; localStorage.setItem("camp-seen", tag); setFirst(true); } catch { /* They'll see it behind the words. */ } }, [worth]);
  return (
    <>
    {wall && <Hung key={wall.k} b={wall} spot={spot} lang={lang} still={still} />}
    <div className={`fire${wall ? " walled" : ""}${view ? " gazing" : first ? " firstlook" : ""}`}>
      {view && <button className="lookaway" aria-label="Back to the campfire" onClick={() => setView(false)} />}
      <div className="firebar">
        {find === null ? (
          <>
            {pinned ? <button className="pinned2" onClick={() => void jump(pinned.id)}><Icon d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" /><span><b translate="no">{pinned.from?.name ?? "Tyrone"}</b> <span translate="no">{pinned.body || pinned.poll?.question || "\u2026"}</span></span></button> : <span />}
            {wall && <button className="round" aria-label="Just the view" aria-pressed={view} onClick={() => { setFirst(false); setView(true); }}><Icon d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z" /></button>}
            <button className="round" aria-label="Pictures and files" onClick={() => setBox2(true)}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" /></button>
            <button className="round" aria-label="Search the campfire" onClick={() => setFind("")}><Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L21 21" /></button>
          </>
        ) : (
          <>
            <input type="search" autoFocus value={find} aria-label="Search the campfire" placeholder="Find a word" onChange={(e: { target: { value: string } }) => setFind(e.target.value)} />
            <button className="round" aria-label="Close the search" onClick={() => setFind(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
          </>
        )}
      </div>
      {hits && <ul className="hits">{hits.map((h) => <li key={h.id}><button onClick={() => void jump(h.id)}><Face u={h.from?.u ?? "tyrone"} face={h.from?.face} mini={h.from?.mini} /><span><b translate="no">{h.from?.name ?? "Tyrone"}</b> <small translate="no">{day(h.at)}, {clock(h.at)}</small><span translate="no">{h.body}</span></span></button></li>)}{!hits.length && <li className="soft">Nobody's said that yet.</li>}</ul>}
      <div className="said2" ref={list} role="log" aria-live="polite" aria-label="Campfire messages" tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; if (stuck.current) setBelow(0); }}>
        <div className="hearth">
          <div className="seats">{here?.faces.slice(0, 6).map((f) => <button key={f.u} onClick={() => go(`@${f.u}`)} aria-label={f.name}><Face u={f.u} face={f.face} mini={f.mini} /></button>)}</div>
          <p>{here ? (here.n === 1 ? "Just you and the fire so far." : `${here.n} round the fire right now.`) : "Finding you a seat."} Say Tyrone's name and he'll answer.</p>
          {more && count > 0 && <button className="b sec" onClick={() => void older()}>Earlier</button>}
        </div>
        {shown.map((s, i) => {
          const b4 = shown[i - 1];
          const newDay = !b4 || day(b4.at) !== day(s.at);
          const run = !newDay && !s.re && b4 && !b4.gone && (b4.from?.u ?? "") === (s.from?.u ?? "") && Date.parse(s.at) - Date.parse(b4.at) < 300_000;
          const marks = MARKS.filter((m) => s.marks[m]);
          return (
            <div key={s.id} id={`s${s.id}`} className={`wrap${glow === s.id ? " glow" : ""}`}>
              {newDay && <h3 className="day" translate="no">{day(s.at)}</h3>}
              {s.event && !s.gone ? <article className="msg event"><CheerCard e={s.event} body={s.body} go={go} mini={faces.get(s.event.u ?? "") ?? s.event.mini} wave={s.event.u && s.event.u !== me ? () => { setTo(s); setText((t) => t || `@${s.event!.u} `); box.current?.focus(); } : undefined} /><button className="tap2" aria-label="React" aria-expanded={pick === s.id} onClick={() => setPick(pick === s.id ? 0 : s.id)}>{marks.length ? null : <Icon d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z" />}</button>{marks.length > 0 && <div className="marks">{marks.map((m) => <button key={m} aria-pressed={s.marks[m]![1]} aria-label={`${MARK_NAME[m]}, ${s.marks[m]![0]}`} onClick={() => mark(s, m)}>{MARK[m]} {s.marks[m]![0]}</button>)}</div>}</article> : (
              <article style={s.mine || s.from ? dye(s.from?.bubble) : undefined} className={`msg${s.from?.bubble ? " dyed" : ""}${(s.sticker || (s.gif && !s.body)) && !s.gone ? " stick" : ""}${s.mine ? " own" : ""}${run ? " run" : ""}${s.from ? "" : " tyrone"}${!s.mine && !s.gone && atsIn(s.body).includes(me) ? " tome" : ""}`}>
                {!s.mine && <button className="who" tabIndex={run ? -1 : 0} onClick={() => go(`@${s.from?.u ?? "tyrone"}`)} aria-label={s.from?.name ?? "Tyrone"}>{!run && <Face u={s.from?.u ?? "tyrone"} face={s.from?.face} mini={s.from?.mini} />}</button>}
                <div className="bub">
                  {!run && !s.mine && <header><b translate="no" className={s.from ? plate(s.from.ink, s.from.mini) : "k-mint"}>{s.from?.name ?? "Tyrone"}</b>{s.from?.owner ? <em className="role founder">Founder</em> : s.from?.role && <RoleTag n={s.from.role.n} c={s.from.role.c} />}{!s.from && <em>Steward</em>}<time translate="no">{clock(s.at)}</time></header>}
                  {s.re && <button className="re" onClick={() => void jump(s.re!.id)}><b translate="no">{s.re.name}</b> <span translate="no">{s.re.body || "\u2026"}</span></button>}
                  {s.gone ? <p className="soft">Taken down.</p> : s.thinking ? <div className="wait" aria-label="Tyrone is thinking"><i /><i /><i /></div> : <button className="tap" aria-label="Reply, react or report" aria-expanded={pick === s.id} onClick={() => setPick(pick === s.id ? 0 : s.id)} />}
                  {!s.gone && s.media?.kind === "photo" && <Pic m={s.media} name={s.from?.name ?? "Tyrone"} />}
                  {!s.gone && s.media?.kind === "video" && <Clip m={s.media} name={s.from?.name ?? "Tyrone"} />}
                  {!s.gone && s.media?.kind === "file" && <FileCard m={s.media} />}
                  {!s.gone && s.media?.kind === "voice" && <Voice url={mediaUrl(s.media.id)} seconds={s.media.seconds} seed={s.id} />}
                  {!s.gone && s.sticker && <img className="stk" src={mediaUrl(s.sticker.media)} alt={s.sticker.name} loading="lazy" />}
                  {!s.gone && s.gif && <GifPic g={s.gif} still={still} />}
                  {!s.gone && s.poll && <PollCard p={s.poll} mine={s.mine || owner} again={() => quick.current()} />}
                  {!s.gone && !s.thinking && s.body && <Text body={s.body} go={go} art={art} names={called} me={me} />}
                  {!s.gone && !s.thinking && s.body && <DoorCards body={s.body} art={art} go={go} live={live} />}
                  {!s.gone && s.places && <Places from={s.places} />}
                  {tongues[s.id] && !s.gone && <div className="intongue" role="status">{tongues[s.id].text ? <p translate="no">{tongues[s.id].text}</p> : <p>{tongues[s.id].note}</p>}<small>{tongues[s.id].text ? "Translated by Tyrone" : ""}</small><button onClick={() => setTongues(({ [s.id]: _, ...rest }) => rest)}>Hide</button></div>}
                  {s.edited && !s.gone && <small className="fixed">Edited</small>}
                  {marks.length > 0 && <div className="marks">{marks.map((m) => <button key={m} aria-pressed={s.marks[m]![1]} aria-label={`${MARK_NAME[m]}, ${s.marks[m]![0]}`} onClick={() => mark(s, m)}>{MARK[m]} {s.marks[m]![0]}</button>)}</div>}
                </div>
              </article>)}
              {pick === s.id && !s.gone && (
                <div className={`menu${s.mine ? " own" : ""}`}>
                  <span>{MARKS.map((m) => <button key={m} aria-label={MARK_NAME[m]} onClick={() => mark(s, m)}>{MARK[m]}</button>)}</span>
                  <button onClick={() => reply(s)}>Reply</button>
                  {s.media && s.media.kind !== "voice" && <button onClick={() => { setPick(0); void keep(s.media!).then((ok) => !ok && setNote("That didn't download. Try again.")); }}>{s.media.kind === "file" ? "Save the file" : s.media.kind === "video" ? "Save the video" : "Save the picture"}</button>}
                  {s.body && !s.mine && <button onClick={() => void translate(s)}>Translate</button>}
                  {s.body && <button onClick={() => { void navigator.clipboard?.writeText(s.body); setPick(0); }}>Copy</button>}
                  {s.mine && s.body && Date.now() - Date.parse(s.at) < 3_600_000 && <button onClick={() => { hold(null); setChange(s); setTo(null); setText(s.body); setPick(0); box.current?.focus(); }}>Fix it</button>}
                  {owner && <button onClick={() => void act(s, { do: "pin", on: !s.pinned }, s.pinned ? "Unpinned, boss." : "Pinned it up, boss.")}>{s.pinned ? "Unpin" : "Pin it"}</button>}
                  {(s.mine || owner) && <button onClick={() => void act(s, { do: "drop" }, "Off the record, partner.")}>Take down</button>}
                  {!s.mine && s.from && <button onClick={() => void act(s, { do: "flag" }, "Brent will have a look, partner.")}>Report</button>}
                </div>
              )}
            </div>
          );
        })}
        {said && !shown.length && <p className="soft mid">Nobody's said a word yet. You go first.</p>}
      </div>
      {(below > 0 || away) && <button className="b pri newer" onClick={() => void newest()}>{away ? "Back to now" : "New messages"}</button>}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {(note || lost) && <p className="fine" role="status">{note || "Lost the campfire for a moment. Trying again."}</p>}
        {to && <div className="to"><span>Replying to <b translate="no">{to.from?.name ?? "Tyrone"}</b></span><button type="button" aria-label="Don't reply" onClick={() => setTo(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
        {held && (
          <div className="holding">
            {held.kind === "file" ? <i className="filedot"><Icon d="M6 3h8l4 4v14H6zM14 3v4h4" /></i> : <img src={held.url} alt={held.kind === "photo" ? "Photo ready to send" : held.kind === "gif" ? "" : held.name} className={held.kind} />}
            <span>{held.kind === "file" ? <b translate="no">{held.name}</b> : <b>{held.kind === "sticker" ? "Sticker ready" : "Ready when you are"}</b>}<small>{going ? "Sending" : "Add some words, or just press Send."}</small></span>
            <button type="button" aria-label="Take it off" disabled={going} onClick={() => { hold(null); setNote(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button>
          </div>
        )}
        {change && <div className="to"><span>Fixing your message</span><button type="button" aria-label="Leave it as it was" onClick={() => { setChange(null); setText(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
        {offered.length > 0 && <Offers list={offered} at={on} pick={finish} art={art} />}
        {!held && !change && quickly.length > 0 && <div className="quickgifs">{quickly.map((id) => <button type="button" key={id} aria-label={tr(gifName(id))} onClick={() => { setText(""); hold({ kind: "gif", gif: { own: id }, url: `/gifs/${id}.webp` }); }}><img src={`/gifs/${id}${still ? "-0" : ""}.webp`} alt="" /></button>)}</div>}
        {tray === "more" && (
          <div className="bring">
            <button type="button" onClick={() => file.current?.click()}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />Photo</button>
            <button type="button" onClick={() => papers.current?.click()}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 16.5h6" />File</button>
            <button type="button" onClick={() => setTray("stickers")}><Icon d="M20 13V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6zM20 13h-4a3 3 0 0 0-3 3v4M9 9.5h.01M14.5 9.5h.01" />Sticker</button>
            <button type="button" onClick={() => setTray("voice")}><Icon d="M12 4a2.6 2.6 0 0 1 2.6 2.6v5a2.6 2.6 0 0 1-5.2 0v-5A2.6 2.6 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21" />Voice</button>
            <button type="button" onClick={() => setTray("poll")}><Icon d="M5 20V11M12 20V4M19 20v-6" />Poll</button>
            <button type="button" onClick={() => { setTray(""); onWallpaper(); }}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2-.7-1.500.3-2.800 2-2.800h2.300c1.600 0 2.700-1.300 2.700-3.200 0-5-3.800-9-8.500-9zM8 10.500h.01M11.500 7.500h.01M15.500 9h.01" />Colours</button>
          </div>
        )}
        <input ref={papers} type="file" accept={FILES.join(",")} hidden onChange={(e: { target: HTMLInputElement }) => { paper(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void photo(e.target.files?.[0]); e.target.value = ""; }} />
        {tray === "voice" ? <Recorder close={() => setTray("")} send={async (b, seconds) => { const up = await sendMedia(b, { seconds }); if (!up.ok) return setNote(WHY[up.error] ?? WHY.unavailable); if (await put("", { media: up.id })) setTray(""); }} /> :
        <div className="line">
          <button type="button" className="plus2" aria-label="Add something" aria-expanded={tray === "more"} onClick={() => setTray(tray ? "" : "more")}><Icon d="M12 5v14M5 12h14" /></button>
          <button type="button" className="call" aria-label="Call Tyrone over" onClick={() => { setText((t) => (/tyrone/i.test(t) ? t : `Tyrone, ${t}`)); box.current?.focus(); }}><img src="/icons/tyrone.webp" alt="" /></button>
          <textarea ref={box} rows={1} value={text} maxLength={MOST_SAID} aria-label="Say something to everybody" placeholder={held ? "Add some words" : "Say something"} enterKeyHint="send" onPaste={(e: { clipboardData: DataTransfer; preventDefault(): void }) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); void photo(f); } }} onChange={(e: { target: { value: string } }) => { setText(e.target.value); setNote(""); }}
            onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => {
              if (offered.length && !e.nativeEvent.isComposing) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); return setOn((n) => (n + (e.key === "ArrowDown" ? 1 : -1) + offered.length) % offered.length); }
                // Enter finishes a name they've started. With a bare @, or one that's already whole, it sends.
                if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && half && offered[on]?.at !== half)) { e.preventDefault(); return finish(offered[on] ?? offered[0]); }
              }
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
          <button type="button" className="gifkey" aria-label="GIFs" onClick={() => setTray("gifs")} translate="no">GIF</button>
          <button className="go2" aria-label="Send" disabled={going || (!text.trim() && !held)}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
        </div>}
      </form>
      {box2 && <Shared close={() => setBox2(false)} jump={(n) => void jump(n)} />}
      {tray === "stickers" && <StickerSheet owner={owner} close={() => setTray("")} send={(s) => { hold({ kind: "sticker", id: s.id, url: mediaUrl(s.media), name: s.name }); setTray(""); setNote(""); }} />}
      {tray === "gifs" && <GifSheet close={() => setTray("")} send={(g) => { hold({ kind: "gif", gif: g, url: "own" in g ? `/gifs/${g.own}.webp` : g.src }); setTray(""); setNote(""); }} />}
      {tray === "poll" && <PollSheet close={() => setTray("")} done={() => { setTray(""); stuck.current = true; quick.current(); }} />}
    </div>
    </>
  );
}
