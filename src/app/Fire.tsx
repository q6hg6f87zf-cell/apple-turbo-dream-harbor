import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fits, gifName, type Gif } from "../lib/home/gifs";
import { MOST_SAID, readFire, type Fire as Camp, type Missed, type Said, type Someone } from "../lib/home/fire";
import { inOrder, readSix, START_SIX, type Mark } from "../lib/home/marks";
import { fitting } from "../lib/home/replies";
import { mediaUrl, onGroup, sendMedia } from "./api";
import { CAMP, ChatAt, lastSeen, type Chat } from "./chats";
import { Face, Icon } from "./bits";
import type { Engine } from "./engine";
import { tr } from "./lang";
import { draft } from "./now";
import { DropHere, Going, letPicked, PackTray, pasted, sendPack, useDrop, usePack, type Picked } from "./Pack";
import { FILES, GifPic, GifSheet, keep, PollSheet, Recorder, Shared, StickerSheet, WHY } from "./share";
import { atsIn } from "../lib/home/doors";
import { Offers, useOffers, type Art, type Offer } from "./Doors";
import { season, type Backdrop } from "../lib/home/backdrop";
import { homeDay } from "../lib/home/zone";
import { Backdrop as Back } from "./Backdrop";
import { HereSheet, WhileAway, Writing } from "./Catch";
import { askFriend, BlockSheet, LAMP, useFriends } from "./Lanterns";
import { Lift, LinesSheet, type Deed } from "./Lift";
import { dye } from "./Looks";
import { boom, burst, hurrah, knowsBig, MarkSheet, PLENTY, used, useBooms, WhoSheet } from "./Marks";
import { PaperSheet, wallOf, type Trying } from "./Paper";
import type { Pin } from "./Pins";
import { PlanSheet, PlanStrip } from "./Plan";
import { GroupSheet, NewsSheet, RoomFace, roomTitle } from "./Rooms";
import { ReportSheet } from "./Report";
import type { Stats } from "../lib/home/goods";
import { MOST_IN, MOST_NEWS, NEWS, type RoomInfo } from "../lib/home/rooms";
import type { Spot } from "./skymap";
import { buzz } from "./sound";
import { brief, clock, Line, Post, touches, type Hub } from "./Talk";

const day = (iso: string) => { const d = new Date(iso); const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); if (n === 0 || n === 1) { const w = new Intl.RelativeTimeFormat(document.documentElement.lang || "en", { numeric: "auto" }).format(-n, "day"); return w.charAt(0).toUpperCase() + w.slice(1); } return d.toLocaleDateString(document.documentElement.lang || [], { weekday: "long", month: "long", day: "numeric" }); };

type Held = { kind: "sticker"; id: string; url: string; name: string } | { kind: "gif"; url: string; gif: Gif };
/** Something of theirs that's on its way. It's on the page from the moment they press Send. */
type Ours = { nonce: string; body: string; at: string; re: Said | null; held: Held | null; pack: Picked[]; /** Where each picture went, so trying again doesn't send one twice. */ done: Map<string, string>; /** How many have gone up. */ sent: number; id?: number; stuck: string; /** An update that rings everybody's phone. */ ring?: boolean };
/** The way back to the rest of their messages. */
export type Top = { back(): void; /** New ones waiting in the other chats. */ n: number; /** The list's beside it, so there's nowhere to go back to. */ wide: boolean; help?(): void };
export const BackKey = ({ top }: { top: Top }) => (top.wide ? null : <button type="button" className="ltback" aria-label={top.n ? `Back to messages, ${top.n} new` : "Back to messages"} onClick={top.back}><Icon d="M14 6l-6 6 6 6" />{top.n > 0 && <b translate="no">{top.n > 99 ? "99+" : top.n}</b>}</button>);
type Kept = { said: Said[]; here: Camp["here"] | null; folk: Record<string, Someone>; camp: Backdrop | null; pinned: Said | null; info: RoomInfo | null };
/** A wallpaper nobody's arrived to late: it fades in over the plain fire once it's there. */
export const Hung = ({ b, spot, lang, still }: { b: Backdrop; spot: Spot | null; lang: string; still: boolean }) => <div className="hung"><Back b={b} spot={spot} lang={lang} still={still} /></div>;
/** The same thing as last time, if nothing in it has changed, so what's drawn from it isn't drawn again. */
function useSame<T>(v: T, key: string): T { const kept = useRef({ v, key }); if (kept.current.key !== key) kept.current = { v, key }; return kept.current.v; }
const onPage = (id: number) => document.getElementById(`s${id}`);
/** Everybody round one fire, or a few of them in a group. At the campfire, say Tyrone's name and he pulls up a chair. He never comes into a group. The updates are the same page again, with Brent's posts as cards. */
export function Fire({ chat = CAMP, top, gone, moved, pin, stats, owner: boss, me, go, art, live = false, say, onSeen, still = false, back, spot, lang, onCamp, onWallpaper, fresh, bubble, six, lines, met, onPrefs, shut, onShut }: { chat?: Chat; top: Top; /** They aren't in this group any more. */ gone(): void; /** Something about the group has changed. */ moved(): void; /** Whether it's kept at the top of the list. The campfire always is. */ pin: Pin | null; stats: Stats; /** People they've blocked. */ shut: string[]; onShut(): void; /** Their own wallpaper for it, if they've hung one. Only they see it. */ back: Backdrop | null; spot: Spot | null; lang: string; onCamp(c: { back: Backdrop | null; auto: boolean }): void; onWallpaper(): void; /** Goes up when Brent's just changed it. */ fresh: number; still?: boolean; owner: boolean; me: string; go(p: string): void; /** The picture on each app's icon. */ art: Art; live?: boolean; say: Engine["say"]; onSeen(id: number): void; /** The colour they talk in. */ bubble?: string; six: Mark[]; lines: string[]; /** Critters they've got, by id. */ met: Record<string, number>; onPrefs(p: { six?: Mark[]; lines?: string[] }): Promise<boolean> }) {
  const { room, act: fire } = chat;
  /** Brent looks after the campfire. In a group he's the same as anybody. */
  const owner = boss && !room;
  /** The updates: Brent's posts, for everybody to read. The rest of the squad can only write there if he's opened it up. */
  const news = room === NEWS;
  const most = news && boss ? MOST_NEWS : MOST_SAID;
  const [ring, setRing] = useState(false);
  const [paper, setPaper] = useState(false);
  const [trying, setTrying] = useState<Trying | null>(null);
  const [was] = useState(() => lastSeen.get<Kept>(me, chat.key));
  const [said, setSaid] = useState<Said[] | null>(was?.said ?? null);
  /** What's on the page is what's there now, and not what was there last time. */
  const [fetched, setFetched] = useState(false);
  const [info, setInfo] = useState<RoomInfo | null>(was?.info ?? null);
  const [about2, setAbout2] = useState(false);
  const may = !news || Boolean(info?.may);
  const [tell, setTell] = useState<Said | null>(null);
  const [here, setHere] = useState<Camp["here"] | null>(was?.here ?? null);
  const [folk, setFolk] = useState<Record<string, Someone>>(was?.folk ?? {});
  const [writing, setWriting] = useState<Someone[]>([]);
  const [missed, setMissed] = useState<Missed | null>(null);
  /** The card's been read, or put away. */
  const [told, setTold] = useState(false);
  /** Messages for them they haven't got to yet. */
  const [calls, setCalls] = useState<number[]>([]);
  const [ours, setOurs] = useState<Ours[]>([]);
  const [text, setText] = useState(() => draft.get(chat.key));
  const [tray, setTray] = useState<"" | "more" | "stickers" | "gifs" | "poll" | "plan" | "voice">("");
  const [find, setFind] = useState<string | null>(null);
  const [hits, setHits] = useState<Said[] | null>(null);
  const [camp, setCamp] = useState<Backdrop | null>(was?.camp ?? null);
  const [pinned, setPinned] = useState<Said | null>(was?.pinned ?? null);
  const [change, setChange] = useState<Said | null>(null);
  const [glow, setGlow] = useState(0);
  const [box2, setBox2] = useState(false);
  const [round, setRound] = useState(false);
  const [mineOpen, setMineOpen] = useState(false);
  /** A message that's been lifted, one that's being reacted to, and one whose reactions are being read. */
  const [lift, setLift] = useState<{ s: Said; el: HTMLElement; down: boolean } | null>(null);
  const [marking, setMarking] = useState<Said | null>(null);
  const [who, setWho] = useState<{ id: number; k?: Mark } | null>(null);
  /** One conversation by itself. */
  const [talk, setTalk] = useState<{ root: number; said: Said[] } | null>(null);
  /** Their friends, so nobody's offered one they've got. */
  const mates = useFriends(Boolean(lift));
  const [bar, setBar] = useState<Said["from"] | null>(null);
  /** Folded away because of who said it, but they've asked to see it. */
  const [peek, setPeek] = useState<number[]>([]);
  const papers = useRef<HTMLInputElement>(null);
  /** Looking at an older stretch, with a gap between it and now. */
  const [away, setAway] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [to, setTo] = useState<Said | null>(null);
  const [note, setNote] = useState("");
  /** Picked, but still on their device. It goes when they press Send, with whatever they write. */
  const [held, setHeld] = useState<Held | null>(null);
  const pk = usePack(setNote);
  const { add } = pk;
  const bring = useCallback((files: Iterable<File>) => { setTray(""); setHeld(null); setChange(null); void add(files).then(() => box.current?.focus({ preventScroll: true })); }, [add]);
  const drop = useDrop(bring);
  useEffect(() => { if (!change) draft.set(chat.key, text); }, [text, change, chat.key]);
  useEffect(() => { if (!find?.trim()) return setHits(null); let old = false; const t = setTimeout(() => void chat.find(find.trim()).then((h) => !old && setHits(h)), 300); return () => { old = true; clearTimeout(t); }; }, [find, chat]);
  const [lost, setLost] = useState(false);
  const [more, setMore] = useState(true);
  const [below, setBelow] = useState(0);
  /** They've scrolled up from the newest. */
  const [high, setHigh] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const rev = useRef<number | null>(null);
  const stuck = useRef(true);
  const quick = useRef<() => void>(() => undefined);
  /** When a key was last pressed, so everybody else can see them writing. */
  const typed = useRef(0);
  const asked = useRef(0);
  const opened = useRef(false);
  const landed = useRef(false);
  const latest = useRef<Said[]>([]);
  latest.current = said ?? [];
  useEffect(() => { if (fresh) quick.current(); }, [fresh]);

  /** Anything that hasn't changed stays the very same thing, so it isn't drawn again every couple of seconds. */
  const merge = useCallback((next: Said[]) => setSaid((now) => { const m = new Map((now ?? []).map((s) => [s.id, s])); let changed = !now; for (const s of next) { const had = m.get(s.id); if (had && JSON.stringify(had) === JSON.stringify(s)) continue; m.set(s.id, s); changed = true; } return changed ? [...m.values()].sort((a, b) => a.id - b.id) : now; }), []);
  /** Somebody's just reacted to something that's on the screen: it jumps, and if it was theirs they feel it. */
  const cheerOn = useCallback((next: Said[]) => {
    const had = new Map(latest.current.map((s) => [s.id, s]));
    for (const s of next) {
      const b4 = had.get(s.id);
      if (!b4 || s.gone) continue;
      const k = inOrder(s.marks).find((x) => s.marks[x][0] - Number(s.marks[x][1]) > (b4.marks[x]?.[0] ?? 0) - Number(b4.marks[x]?.[1] ?? false));
      if (!k || (s.marks[k][4] ?? 0) > (b4.marks[k]?.[4] ?? 0)) continue; // A big one's about to be all over the screen.
      if (s.mine) buzz(12);
      requestAnimationFrame(() => requestAnimationFrame(() => burst(k, onPage(s.id)?.querySelector(`.cfchips [data-k="${k}"]`) ?? null, s.mine ? 7 : 3)));
    }
  }, []);
  // Looks for new words often while people are talking, less when it's quiet, and never in a tab nobody's looking at.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lull = 0;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const first = rev.current === null;
      const open = !opened.current;
      const busy = Date.now() - typed.current < 4000;
      asked.current = Date.now();
      const r = await chat.get({ ...(first ? {} : { after: rev.current! }), open, writing: busy });
      if (stop) return;
      if (r === "gone") return gone();
      if (r) {
        const fresh = first || r.rev > rev.current!;
        lull = fresh || busy || r.writing.length ? 0 : lull + 1;
        rev.current = r.rev;
        opened.current = true;
        setHere(r.here);
        setPinned(r.pinned);
        if (r.room) setInfo((i) => (JSON.stringify(i) === JSON.stringify(r.room) ? i : r.room!));
        setWriting(r.writing);
        setFolk((f) => (Object.entries(r.folk).every(([u, x]) => JSON.stringify(f[u]) === JSON.stringify(x)) ? f : { ...f, ...r.folk }));
        setCamp((c) => (JSON.stringify(c) === JSON.stringify(r.back) ? c : r.back));
        if (!room) onCamp({ back: r.back, auto: r.auto });
        if (first && r.said.length < 50) setMore(false);
        if (r.missed) { setMissed(r.missed); setCalls(r.missed.calls); }
        if (!first) {
          cheerOn(r.said);
          const last = latest.current.at(-1)?.id ?? 0;
          const mine = new Set(latest.current.filter((s) => s.mine).map((s) => s.id));
          const forMe = r.said.filter((s) => s.id > last && !s.mine && !s.gone && !s.thinking && (atsIn(s.body).includes(me) || (s.re && mine.has(s.re.id)))).map((s) => s.id);
          if (forMe.length && !stuck.current) setCalls((c) => [...new Set([...c, ...forMe])]);
        }
        // The first time, it's what's there now and nothing else: something on the page from last time may have been taken down.
        if (first) { setSaid(r.said); setFetched(true); } else merge(r.said);
      }
      setLost(!r);
      timer = setTimeout(load, !r ? 8000 : lull < 12 ? 2500 : lull < 40 ? 6000 : 15_000);
    };
    quick.current = () => { lull = 0; void load(); };
    const wake = () => { if (!document.hidden) quick.current(); };
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [merge, cheerOn, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useBooms(chat.key, fetched && !away ? said : null, still);
  const last = said?.at(-1)?.id ?? 0;
  useEffect(() => { if (last && fetched) onSeen(last); }, [last, onSeen, fetched]);
  const keepsake = useRef<Kept | null>(null);
  keepsake.current = said && fetched && !away ? { said: said.slice(-50), here, folk, camp, pinned, info } : null;
  useEffect(() => () => { if (keepsake.current) lastSeen.set(me, chat.key, keepsake.current); }, [me, chat.key]);
  // Once it's really there, the one that was on its way goes.
  useEffect(() => { const ids = new Set((said ?? []).map((s) => s.id)); setOurs((l) => { const n = l.filter((o) => !o.id || !ids.has(o.id)); for (const o of l) if (!n.includes(o)) letPicked(o.pack); return n.length === l.length ? l : n; }); }, [said, ours]);

  // ---- what's on the page ----
  /** Everything in the one conversation: what was fetched, brought up to date, and anything that's come in since. */
  const chain = useMemo(() => {
    if (!talk) return null;
    const now = new Map((said ?? []).map((s) => [s.id, s]));
    const all = new Map(talk.said.map((s) => [s.id, now.get(s.id) ?? s]));
    for (const s of said ?? []) if (s.re && all.has(s.re.id)) all.set(s.id, s);
    return [...all.values()].sort((a, b) => a.id - b.id);
  }, [talk, said]);
  const shown = useMemo(() => (chain ?? said ?? []).filter((s) => !s.gone || (s.from && (s.re || s.mine))), [chain, said]);
  /** The first one they haven't seen. */
  const firstNew = useMemo(() => (missed?.n && !chain ? shown.find((s) => s.id > missed.since && !s.mine)?.id ?? 0 : 0), [missed, shown, chain]);
  const far = Boolean(missed && said?.length && missed.n > 0 && said[0].id > missed.since + 1 && more);
  const days = useMemo(() => { const out: { d: string; list: Said[] }[] = []; for (const s of shown) { const d = day(s.at); if (out.at(-1)?.d === d) out.at(-1)!.list.push(s); else out.push({ d, list: [s] }); } return out; }, [shown]);
  const count = shown.length + ours.length;
  const lastShown = shown.at(-1)?.id ?? 0;
  const seenLast = useRef(0);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !count) return;
    // Last time's, till this time's is here.
    if (!fetched) { el.scrollTop = el.scrollHeight; return; }
    // The first time, they start where they left off, if there's more than a screen of it.
    if (!landed.current && !talk) {
      landed.current = true;
      seenLast.current = lastShown;
      el.scrollTop = el.scrollHeight;
      const line = el.querySelector<HTMLElement>(".cfnew");
      if (line && el.scrollHeight - line.offsetTop > el.clientHeight - 20) { stuck.current = false; setHigh(true); setBelow(missed?.n ?? 0); el.scrollTop = line.offsetTop - 40; }
      return;
    }
    const added = shown.filter((s) => s.id > seenLast.current && !s.mine).length;
    seenLast.current = Math.max(seenLast.current, lastShown);
    if (stuck.current) { el.scrollTop = el.scrollHeight; setBelow(0); }
    else if (added) setBelow((n) => n + added);
  }, [count, lastShown, fetched]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [said, ours, writing.length, told, to, pk.pack.length, paper]);
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "auto"; if (text) b.style.height = `${Math.min(b.scrollHeight, 132)}px`; }, [text]);
  // The box sits on top of the keyboard.
  useEffect(() => {
    const v = window.visualViewport;
    const fit = () => { document.documentElement.style.setProperty("--kb", `${v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0}px`); const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; };
    v?.addEventListener("resize", fit);
    v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.removeProperty("--kb"); };
  }, []);

  const digging = useRef(false);
  const older = async () => {
    const el = list.current;
    const first = said?.[0]?.id;
    if (!first || !el || digging.current) return;
    digging.current = true;
    const r = await chat.get({ before: first });
    digging.current = false;
    if (!r || r === "gone") return;
    stuck.current = false;
    if (r.said.length < 50) setMore(false);
    const tall = el.scrollHeight - el.scrollTop;
    setFolk((f) => ({ ...r.folk, ...f }));
    merge(r.said);
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - tall; });
  };
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrolled = (el: HTMLElement) => {
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setHigh(!stuck.current && el.scrollHeight - el.scrollTop - el.clientHeight > 220);
    if (stuck.current) { setBelow(0); if (landed.current && el.scrollHeight > el.clientHeight + 200) setTold(true); }
    el.classList.remove("cfatrest");
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      const r = el.getBoundingClientRect();
      // One that's been on the screen has been seen.
      setCalls((c) => { const n = c.filter((id) => { const b = onPage(id)?.getBoundingClientRect(); return !b || b.top > r.bottom - 20 || b.bottom < r.top + 20; }); return n.length === c.length ? c : n; });
      if (el.scrollTop < 60 && more && !talk && said?.length) void older();
      // The date that's floating over somebody's words steps back once they've stopped to read.
      rest.current = setTimeout(() => { for (const d of el.querySelectorAll(".day")) d.classList.toggle("cfover", d.getBoundingClientRect().top - r.top < 20 && (d.nextElementSibling?.getBoundingClientRect().top ?? 0) < d.getBoundingClientRect().bottom); el.classList.add("cfatrest"); }, 900);
    }, 160);
  };
  /** Back to the newest words, dropping the older stretch. */
  const newest = async () => {
    setCalls([]);
    if (away) { rev.current = null; stuck.current = true; setSaid([]); setMore(true); setAway(false); quick.current(); return; }
    stuck.current = true;
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: still || el.scrollHeight - el.scrollTop > el.clientHeight * 5 ? "auto" : "smooth" });
    setBelow(0);
  };
  /** To one message, however long ago it was. */
  const jump = async (id: number) => {
    setFind(null);
    stuck.current = false;
    setHigh(true);
    if (talk && !shown.some((s) => s.id === id)) leave();
    if (!latest.current.some((s) => s.id === id) && !chain?.some((s) => s.id === id)) {
      const r = await chat.get({ around: id });
      if (!r || r === "gone" || !r.said.length) return setNote("That one's been taken down.");
      setFolk((f) => ({ ...r.folk, ...f }));
      setSaid(r.said);
      setMore(true);
      setAway(true);
    }
    setGlow(id);
    setTimeout(() => onPage(id)?.scrollIntoView({ block: "center" }), 60);
    setTimeout(() => setGlow(0), 2600);
  };
  const kept = useRef(0);
  const enter = async (id: number) => {
    setNote("");
    const r = await chat.talk(id);
    if (!r?.said.length) return setNote("Couldn't open that one. Try again in a minute.");
    kept.current = list.current?.scrollTop ?? 0;
    setFolk((f) => ({ ...r.folk, ...f }));
    stuck.current = true;
    setTo(null);
    setTalk({ root: r.said[0].id, said: r.said });
  };
  const leave = () => { setTalk(null); setTo(null); stuck.current = false; requestAnimationFrame(() => { const el = list.current; if (el) { el.scrollTop = kept.current; scrolled(el); } }); };

  // ---- saying things ----
  const line = useRef<Promise<void>>(Promise.resolve());
  const touch = (o: Ours, p: Partial<Ours>) => setOurs((l) => l.map((x) => (x.nonce === o.nonce ? { ...x, ...p } : x)));
  /** Sends one. If it doesn't go, it stays on the page saying so, and nothing they picked or wrote is lost. */
  const post = async (o: Ours): Promise<void> => {
    const media = await sendPack(o.pack, o.done, Boolean(room), (sent) => touch(o, { sent }));
    if ("bad" in media) return touch(o, { stuck: media.bad });
    const r = await fire({ do: "say", text: o.body, to: o.re?.id ?? null, nonce: o.nonce, ...(media.length && { media }), ...(o.held?.kind === "sticker" && { sticker: o.held.id }), ...(o.held?.kind === "gif" && { gif: o.held.gif }), ...(o.ring && { ring: true }) });
    if (!r.ok) return touch(o, { stuck: r.error === "slow down" ? "Easy, partner. Give it a few seconds." : r.error === "off" ? "You've switched messages off." : "That didn't send." });
    touch(o, { id: Number(r.id), stuck: "" });
    if (r.woke) { void fire({ do: "wake", id: Number(r.id) }).then(() => quick.current()); setTimeout(() => quick.current(), 350); }
    quick.current();
  };
  /** On the page straight away, and off to the server in the order they were said. */
  const put = (body: string, held: Held | null = null, re: Said | null = to, pack: Picked[] = []) => {
    if (body && !readFire(body, most)) { setNote("Keep it to words, partner. Only TikTok, YouTube and Spotify links work here."); return false; }
    const o: Ours = { nonce: crypto.randomUUID(), body: readFire(body, most), at: new Date().toISOString(), re: re ?? (talk ? chain?.filter((s) => !s.gone).at(-1) ?? null : null), held, pack, done: new Map(), sent: 0, stuck: "", ring: news && ring };
    setRing(false);
    if (away) void newest();
    stuck.current = true;
    typed.current = 0;
    setOurs((l) => [...l, o]);
    setTo(null);
    setNote("");
    line.current = line.current.then(() => post(o), () => post(o));
    return true;
  };
  const again = (o: Ours) => { touch(o, { stuck: "" }); line.current = line.current.then(() => post(o), () => post(o)); };
  /** Something that's already up there on its own, like a voice message. */
  const direct = async (media: string) => {
    stuck.current = true;
    const r = await fire({ do: "say", text: "", to: to?.id ?? null, media, nonce: crypto.randomUUID() });
    if (!r.ok) { setNote("That didn't send. Try again."); return false; }
    setTo(null);
    setNote("");
    quick.current();
    return true;
  };
  /** A sticker or a GIF waits for words, unless there are pictures waiting already. Then it goes by itself, and they stay put. */
  const hold = (h: Held | null) => { if (h && pk.pack.length) { put("", h); return; } setHeld(h); };
  const send = async () => {
    const body = text.trim();
    if (pk.busy || (!body && !held && !pk.pack.length)) return;
    if (change) {
      const r = await fire({ do: "edit", id: change.id, text: body });
      if (!r.ok) return setNote("You can only fix a message in its first hour.");
      setChange(null);
      setText("");
      return quick.current();
    }
    if (body && !readFire(body, most)) return void put(body);
    put(body, held, to, pk.take());
    setText("");
    setHeld(null);
  };
  const act = async (s: Said, body: { do: "drop" | "flag" } | { do: "pin"; on: boolean }, line: string) => { const r = await fire({ ...body, id: s.id }); if (r.ok) say(line, "nod"); quick.current(); };
  const mark = (s: Said, k: Mark, only = false, big = false) => {
    const [n, had, , bigs = 0, lastBig, hadBig] = s.marks[k] ?? [0, false];
    // A big one goes on top of theirs, and never takes it off.
    const mine = had && !big;
    // Two quick taps only ever love it. They never take it back by accident.
    if (mine && only) return burst(k, onPage(s.id)?.querySelector(".bub,.cheer") ?? null, 1, true);
    const next: Said["marks"] = { ...s.marks, [k]: [n + (mine ? -1 : had ? 0 : 1), !mine, s.marks[k]?.[2] ?? Date.now() * 1000, bigs + (big && !hadBig ? 1 : mine && hadBig ? -1 : 0), lastBig, big] };
    if (next[k][0] <= 0) delete next[k];
    merge([{ ...s, marks: next }]);
    if (talk) setTalk((t) => t && { ...t, said: t.said.map((x) => (x.id === s.id ? { ...x, marks: next } : x)) });
    if (big) { used(k); knowsBig(); hurrah(); boom(k, onPage(s.id)?.querySelector(`.cfchips [data-k="${k}"]`) ?? onPage(s.id)?.querySelector(".bub,.cheer") ?? null, still); }
    else if (!mine) {
      used(k);
      buzz(10);
      if (only) burst(k, onPage(s.id)?.querySelector(".bub,.cheer") ?? null, 1, true);
      setTimeout(() => burst(k, onPage(s.id)?.querySelector(`.cfchips [data-k="${k}"]`) ?? null, 6), only ? 480 : 40);
    }
    void fire({ do: "mark", id: s.id, mark: k, on: !mine, ...(big && { big }) }).then((r) => {
      if (r.ok && big && !r.big) setNote(PLENTY);
      if (!r.ok) { merge([s]); setNote(r.error === "full" ? "There's no more room on that one." : r.error === "slow down" ? "Easy, partner. Give it a few seconds." : "That didn't stick. Try again."); }
      quick.current();
    });
  };
  /** A message in the reader's own language, under the one that was written. Only they see it. */
  const [tongues, setTongues] = useState<Record<number, { text: string; note: string }>>({});
  const translate = async (s: Said) => {
    const put = (text: string, note: string) => setTongues((t) => ({ ...t, [s.id]: { text, note } }));
    put("", "Translating.");
    const r = await fire({ do: "tongue", id: s.id });
    put(r.ok ? String(r.text ?? "") : "", r.ok ? "That's already in your language." : r.error === "slow down" ? "That's a lot of translating for one day. More tomorrow." : "Couldn't translate that just now. Try again in a minute.");
  };
  const reply = (s: Said) => { if (!may) return; setTo(s); setChange(null); box.current?.focus(); };
  const mySix = readSix(six).length ? six : START_SIX;
  const byId = (id: number) => latest.current.find((s) => s.id === id) ?? chain?.find((s) => s.id === id);
  const hub = useRef<Hub & { love(id: number): void; answer(id: number): void }>(null!);
  hub.current = {
    go, jump: (id) => void jump(id), mark: (s, k) => mark(byId(s.id) ?? s, k), who: (id, k) => setWho({ id, k }), reply, talk: (id) => void enter(id), again: () => quick.current(),
    lift: (id, down = false) => { const [s, el] = [byId(id), onPage(id)?.querySelector<HTMLElement>(".msg")]; if (s && el && !s.gone) { box.current?.blur(); setLift({ s, el, down }); } },
    wave: (s) => { setTo(s); setText((t) => t || `@${s.event!.u} `); box.current?.focus(); },
    hide: (id) => setTongues(({ [id]: _, ...rest }) => rest),
    love: (id) => { const s = byId(id); if (s && !s.gone) mark(s, mySix[0], true); }, answer: (id) => { const s = byId(id); if (s) reply(s); },
  };
  /** The same one for as long as the page is open, passing everything on to whatever's true now. */
  const steady = useMemo<Hub>(() => ({ go: (p) => hub.current.go(p), jump: (id) => hub.current.jump(id), mark: (s, k) => hub.current.mark(s, k), who: (id, k) => hub.current.who(id, k), lift: (id, down) => hub.current.lift(id, down), reply: (s) => hub.current.reply(s), talk: (id) => hub.current.talk(id), again: () => hub.current.again(), wave: (s) => hub.current.wave(s), hide: (id) => hub.current.hide(id) }), []);
  useEffect(() => (list.current ? touches(list.current, hub) : undefined), [talk?.root]);
  const deeds = (s: Said): Deed[] => [
    ...(may ? [{ key: "reply", name: "Reply", icon: "M10 7L4 12l6 5M4.500 12H14c3.500 0 6 2 6 6", run: () => reply(s) }] : []),
    ...(inOrder(s.marks).length ? [{ key: "who", name: "Who reacted", icon: "M9 11a3.200 3.200 0 1 0 0-6.400A3.200 3.200 0 0 0 9 11zM3 19c.4-3.400 2.800-5.200 6-5.200s5.600 1.800 6 5.200M16 4.900a3 3 0 0 1 0 5.800M18 14.200c1.700.7 2.700 2.300 3 4.800", run: () => setWho({ id: s.id }) }] : []),
    ...(!talk && (s.kids || s.re) ? [{ key: "talk", name: "Conversation", icon: "M4 5h12v8H9l-3 3v-3H4zM9 16v1.500h6l3 2.500v-2.500h2V9h-1.500", run: () => void enter(s.id) }] : []),
    ...(s.body && !s.event ? [{ key: "copy", name: "Copy", icon: "M9 9h11v11H9zM5 15H4V4h11v1", run: () => void navigator.clipboard?.writeText(s.body) }] : []),
    ...(s.body && !s.mine && !s.event && !room ? [{ key: "tongue", name: "Translate", icon: "M3 6h9M7.500 4v2c0 4-2 7-4.500 8.500M5 9.500c1 2.500 3 4.300 6 5M12.500 20l4-10 4 10M14 16.500h5", run: () => void translate(s) }] : []),
    ...(s.media && !s.pack && s.media.kind !== "voice" ? [{ key: "save", name: s.media.kind === "file" ? "Save the file" : s.media.kind === "video" ? "Save the video" : "Save the picture", icon: "M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14", run: () => void keep(s.media!).then((ok) => { if (!ok) setNote("That didn't download. Try again."); }) }] : []),
    ...(s.mine && s.body && !s.event && !s.plan && Date.now() - Date.parse(s.at) < (news && boss ? 86_400_000 : 3_600_000) ? [{ key: "fix", name: "Fix it", icon: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", run: () => { setHeld(null); setChange(s); setTo(null); setText(s.body); box.current?.focus(); } }] : []),
    ...(owner ? [{ key: "pin", name: s.pinned ? "Unpin" : "Pin it", icon: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7", run: () => void act(s, { do: "pin", on: !s.pinned }, s.pinned ? "Unpinned, boss." : "Pinned it up, boss.") }] : []),
    ...(!s.mine && s.from && !(news && s.from.owner) && !shut.includes(s.from.u) ? [...(mates?.friends.some((f) => f.u === s.from!.u) ? [] : [{ key: "friend", name: "Add friend", icon: LAMP, run: () => { const f = s.from!; void askFriend(f.u, f.name).then((r) => (r.tie ? say(r.line) : setNote(r.line))); } }]), ...(s.from.owner ? [] : [{ key: "shut", name: "Block", icon: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM6 6l12 12", run: () => setBar(s.from!), bad: true }])] : []),
    ...(!s.mine && s.from && !(news && (s.from.owner || boss)) ? [{ key: "flag", name: "Report", icon: "M6 21V4h12l-2.500 4L18 12H6", run: () => (room ? setTell(s) : void act(s, { do: "flag" }, "Brent will have a look, partner.")), bad: true }] : []),
    ...(s.mine || owner || (news && boss) ? [{ key: "drop", name: "Take down", icon: "M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13", run: () => void act(s, { do: "drop" }, "Off the record, partner."), bad: true }] : []),
  ];
  // An @ to finish for them: somebody who's about, an app, or anybody in the squad.
  // What they're answering stays where they can see it, with the bar and the keyboard up.
  useEffect(() => {
    if (!to) return;
    const see = () => { const [el, m] = [list.current, onPage(to.id)]; if (!el || !m || stuck.current) return; const over = m.getBoundingClientRect().bottom + 10 - el.getBoundingClientRect().bottom; if (over > 0) el.scrollBy({ top: Math.min(over, m.getBoundingClientRect().top - el.getBoundingClientRect().top - 8) }); };
    const t = [setTimeout(see, 40), setTimeout(see, 420)];
    return () => t.forEach(clearTimeout);
  }, [to]);
  const half = /(?:^|[\s(])@([a-z0-9_]{0,20})$/i.exec(text)?.[1]?.toLowerCase();
  const about = useMemo(() => [...(here?.faces ?? []), ...[...(said ?? [])].reverse().flatMap((s) => (s.from ? [s.from] : []))], [here, said]);
  const offered = useOffers(change ? undefined : half, about, me, owner);
  const [on, setOn] = useState(0);
  useEffect(() => setOn(0), [half]);
  const finish = (o: Offer) => { setText(text.replace(/@[a-z0-9_]*$/i, `@${o.at} `)); box.current?.focus(); };
  const nameKey = useMemo(() => [...new Set(about.map((p) => `${p.u}\n${p.name}`))].sort().join("\t"), [about]);
  const called = useSame(new Map(about.map((p) => [p.u, p.name])), nameKey);
  /** Georgies we've already got to hand, by whose they are. */
  const known = useMemo(() => { const m: Record<string, Someone> = {}; for (const p of about) if (!m[p.u]) m[p.u] = { u: p.u, name: p.name, mini: p.mini, face: p.face }; return { ...folk, ...m }; }, [about, folk]);
  const faces = useSame(known, JSON.stringify(known));
  const quickly = useMemo(() => fits(text), [text]);
  const wall = room ? (info ? wallOf(trying, info.mine, info.back) : camp) : back ?? camp;
  /** Nothing but the view, for as long as they like. */
  const [view, setView] = useState(false);
  const [first, setFirst] = useState(false);
  // The first time each day that there's something new up, everybody gets a look at it before the talking starts.
  const worth = wall && (season(wall.k) || wall.k.startsWith("place:")) ? wall.k : "";
  useEffect(() => { if (!worth) return; try { const tag = `${worth} ${homeDay()}`; if (localStorage.getItem("camp-seen") === tag) return; localStorage.setItem("camp-seen", tag); setFirst(true); } catch { /* They'll see it behind the words. */ } }, [worth]);
  const title = news ? "Updates" : room ? roomTitle(info?.name ?? "", (info?.people ?? []).filter((p) => !p.you).map((p) => p.name)) : "Campfire";
  /** The same chat, and who's in it, for anything further down that has to know. */
  const inIt = useRef(info);
  inIt.current = info;
  const here2 = useMemo<Chat>(() => ({ ...chat, people: () => inIt.current?.people ?? [] }), [chat]);
  const answers = to && !text && !held && !pk.pack.length && !change && !to.mine ? [...fitting(to), ...lines] : [];
  return (
    <ChatAt.Provider value={here2}>
    {wall && <Hung key={wall.k} b={wall} spot={spot} lang={lang} still={still} />}
    <div className={`fire${wall ? " walled" : ""}${view ? " gazing" : first ? " firstlook" : ""}`} {...drop.on}>
      {drop.over && <DropHere />}
      {view && <button className="lookaway" aria-label={news ? "Back to the updates" : room ? "Back to the group" : "Back to the campfire"} onClick={() => setView(false)} />}
      <div className="firebar">
        {talk ? (
          <button type="button" className="cfback" onClick={leave}><Icon d="M14 6l-6 6 6 6" /><span><b>One conversation</b><small>Back to everybody</small></span></button>
        ) : find === null ? (
          <>
            <BackKey top={top} />
            <button type="button" className="ltwho" onClick={() => (room ? setAbout2(true) : setRound(true))}>
              {news ? <span className="ltface ltmega"><img src="/icons/news.webp" alt="" /></span> : room ? <RoomFace faces={(info?.people ?? []).filter((p) => !p.you)} /> : <span className="ltface ltfire"><img src="/icons/fire.webp" alt="" /></span>}
              <span><b translate={room && !news ? "no" : undefined}>{title}</b><small>{news ? (info?.open ? "Everybody can write here" : "What's new on the site") : room ? (info ? (info.people.length === 1 ? "Just you" : `${info.people.length} people`) : "\u2026") : here ? (here.n === 1 ? "Just you" : `${here.n} here`) : "\u2026"}</small></span>
            </button>
            {wall && <button className="round cfview" aria-label="Just the view" aria-pressed={view} onClick={() => { setFirst(false); setView(true); }}><Icon d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z" /></button>}
            <button className="round" aria-label="Pictures and files" onClick={() => setBox2(true)}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" /></button>
            <button className="round" aria-label={news ? "Search the updates" : room ? "Search the group" : "Search the campfire"} onClick={() => setFind("")}><Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L21 21" /></button>
            {top.wide && top.help && <button className="round" aria-label="How this page works" onClick={top.help}><Icon d="M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.100-1.500 2.300M12 18.500v.1" /></button>}
          </>
        ) : (
          <>
            <input type="search" autoFocus value={find} aria-label={news ? "Search the updates" : room ? "Search the group" : "Search the campfire"} placeholder="Find a word" onChange={(e: { target: { value: string } }) => setFind(e.target.value)} />
            <button className="round" aria-label="Close the search" onClick={() => setFind(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
          </>
        )}
      </div>
      {pinned && !talk && find === null && <button className="pinned2" onClick={() => void jump(pinned.id)}><Icon d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" /><span><b translate="no">{pinned.from?.name ?? "Tyrone"}</b> <span translate="no">{pinned.body || pinned.poll?.question || "\u2026"}</span></span></button>}
      {room && info?.next && !talk && find === null && <PlanStrip key={info.next.id} next={info.next} open={() => void jump(info.next!.id)} />}
      {missed && !told && !talk && find === null && (missed.calls.length > 0 || missed.loved.length > 0 || far) && <WhileAway m={missed} far={far} close={() => setTold(true)} onCalls={() => { setTold(true); void jump(missed.calls[0]); setCalls((c) => c.slice(1)); }} onStart={() => { setTold(true); void jump(missed.since); }} onOne={(id) => { setTold(true); void jump(id); }} />}
      {hits && <ul className="hits">{hits.map((h) => <li key={h.id}><button onClick={() => void jump(h.id)}><Face u={h.from?.u ?? "tyrone"} face={h.from?.face} mini={h.from?.mini} /><span><b translate="no">{h.from?.name ?? "Tyrone"}</b> <small translate="no">{day(h.at)}, {clock(h.at)}</small><span translate="no">{h.body}</span></span></button></li>)}{!hits.length && <li className="soft">Nobody's said that yet.</li>}</ul>}
      <div className="cfroom">
      <div className="said2" key={talk?.root ?? 0} ref={list} data-hush={may ? undefined : ""} role="log" aria-live="polite" aria-label={news ? "Updates" : room ? "Messages in this group" : "Campfire messages"} tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => scrolled(e.currentTarget)}>
        {!talk && <div className="hearth">
          {!more && !room && <p>Say Tyrone's name and he'll answer. Hold a message to react or reply.</p>}
          {!more && news && <div className="ltbegin"><span className="ltface ltmega ltmegabig"><img src="/icons/news.webp" alt="" /></span><b>Updates</b><p>{boss ? "Everything new on the site goes here, so the campfire stays for talking. The whole squad can read it and react." : "Everything new on the site, from Brent. Hold one to react to it."}</p></div>}
          {!more && room && !news && info && <div className="ltbegin"><RoomFace big faces={info.people.filter((p) => !p.you)} /><b translate="no">{title}</b><p>Only the people in this group can read it. Tyrone can't, and nothing said before somebody joins is shown to them.</p>{info.people.length < MOST_IN && <button type="button" className="b sec" onClick={() => setAbout2(true)}>Add people</button>}</div>}
          {more && count > 0 && <button className="b sec" onClick={() => void older()}>Earlier</button>}
        </div>}
        {days.map(({ d, list: l }) => (
          <section key={d} className="cfday">
            <h3 className="day" translate="no">{d}</h3>
            {l.map((s, i) => {
              const [b4, next] = [l[i - 1], l[i + 1]];
              const after = (a: Said | undefined, b: Said | undefined) => Boolean(a && b && !a.gone && !a.event && !b.event && !b.re && (a.from?.u ?? "") === (b.from?.u ?? "") && Date.parse(b.at) - Date.parse(a.at) < 300_000);
              return (
                <div key={s.id} className="cfrow">
                  {s.id === firstNew && <div className="cfnew" role="separator"><span>{missed!.n === 1 ? "1 new message" : `${missed!.n} new messages`}</span></div>}
                  {s.from && !s.mine && shut.includes(s.from.u) && !peek.includes(s.id) ? <div id={`s${s.id}`} className="cfshut"><button type="button" onClick={() => setPeek((p) => [...p, s.id])}><span>Somebody you've blocked said something</span><b>Show it</b></button></div> : <Line s={s} hub={steady} run={s.id !== firstNew && after(b4, s)} last={!after(s, next) && !(ours.length && i === l.length - 1 && d === days.at(-1)!.d)} glow={glow === s.id} me={me} owner={owner} art={art} live={live} still={still} names={called} folk={faces} tongue={tongues[s.id]} bare={Boolean(talk && s.re && (s.re.id === talk.root || s.re.id === shown[shown.indexOf(s) - 1]?.id))} alone={Boolean(talk)} news={news} hush={!may} />}
                </div>
              );
            })}
          </section>
        ))}
        {ours.map((o) => (
          <div key={o.nonce} className="wrap cfours">
            <article className={news && boss ? "msg ltpost" : `msg own${bubble ? " dyed" : ""}${o.held && !o.body ? " stick" : ""}`} style={news && boss ? undefined : dye(bubble)}>
              <div className={`bub${o.stuck ? " cfstuck" : ""}`}>
                {o.re && !talk && <span className="re"><b translate="no">{o.re.from?.name ?? "Tyrone"}</b> <span translate="no">{brief(o.re.body)}</span></span>}
                {o.held?.kind === "gif" ? <GifPic g={o.held.gif} still={still} /> : o.held ? <img className="stk" src={o.held.url} alt="" /> : null}
                {o.pack.length > 0 && <Going pack={o.pack} n={o.sent} />}
                {o.body && (news && boss ? <Post body={o.body} /> : <p translate="no">{o.body}</p>)}
              </div>
              {o.stuck ? <div className="cfstuckbar" role="alert"><span>{o.stuck}</span><button type="button" onClick={() => again(o)}>Try again</button><button type="button" onClick={() => { setOurs((l) => l.filter((x) => x.nonce !== o.nonce)); if (o.body && !text) setText(o.body); pk.back(o.pack); }}>Take it off</button></div> : <small className="cfwhen">{o.pack.length > 1 && o.sent < o.pack.length ? `Sending ${o.sent + 1} of ${o.pack.length}` : "Sending"}</small>}
            </article>
          </div>
        ))}
        {!talk && <Writing who={writing} />}
        {said && !shown.length && !ours.length && <p className="soft mid">{news ? (boss ? "Nothing up yet. Your first one goes here." : "Nothing new yet. It'll be here when there is.") : "Nobody's said a word yet. You go first."}</p>}
      </div>
      {!talk && calls.length > 0 && (high || away) && <button type="button" className="cfjump cfcall" aria-label={calls.length === 1 ? "A message for you" : `${calls.length} messages for you`} onClick={() => { const [n, ...rest] = calls; setCalls(rest); setTold(true); void jump(n); }}><span translate="no">@</span><b translate="no">{calls.length}</b></button>}
      {(high || away) && <button type="button" className="cfjump" aria-label={below ? `${below} new messages` : "Down to the newest"} onClick={() => void newest()}><Icon d="M12 5v14M6 13l6 6 6-6" />{below > 0 && <b translate="no">{below > 99 ? "99+" : below}</b>}</button>}
      </div>
      {!may && <div className="cfhush">{(note || lost) ? <p className="fine" role="status">{note || "Lost the line for a moment. Trying again."}</p> : <p>Hold an update to react to it.</p>}</div>}
      {may && <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {news && boss && !change && <button type="button" className="cfring" role="switch" aria-checked={ring} onClick={() => { buzz(8); setRing(!ring); }}><Icon d={ring ? "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 20.500h4" : "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 20.500h4M4 4l16 17"} /><span>{ring ? "This one rings everybody's phone" : "This one won't ring any phones"}</span></button>}
        {(note || lost) && <p className="fine" role="status">{note || (room ? "Lost the line for a moment. Trying again." : "Lost the campfire for a moment. Trying again.")}</p>}
        {to && (
          <div className="cfto">
            <button type="button" className="cftoo" onClick={() => void jump(to.id)}><Face u={to.from?.u ?? "tyrone"} face={to.from?.face} mini={to.from?.mini} /><span><b>{to.mine ? "Adding to your own" : <>Replying to <span translate="no">{to.from?.name ?? "Tyrone"}</span></>}</b><small translate={to.body ? "no" : undefined}>{to.body || (to.poll ? to.poll.question : to.event ? "The announcement" : whatIs(to) || "A picture")}</small></span></button>
            <button type="button" className="cfx" aria-label="Don't reply" onClick={() => setTo(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
            {answers.length > 0 && <div className="cfquick" role="group" aria-label="Quick answers">{answers.map((q, i) => <button type="button" key={q} translate={i < answers.length - lines.length ? undefined : "no"} onPointerDown={(e: { preventDefault(): void }) => e.preventDefault()} onClick={() => put(i < answers.length - lines.length ? tr(q) : q)}>{q}</button>)}</div>}
          </div>
        )}
        {held && (
          <div className="holding">
            <img src={held.url} alt={held.kind === "gif" ? "" : held.name} className={held.kind} />
            <span><b>{held.kind === "sticker" ? "Sticker ready" : "Ready when you are"}</b><small>Add some words, or just press Send.</small></span>
            <button type="button" aria-label="Take it off" onClick={() => { setHeld(null); setNote(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button>
          </div>
        )}
        <PackTray p={pk} more={() => (pk.pack.at(-1)?.kind === "file" ? papers : file).current?.click()} />
        {change && <div className="to"><span>Fixing your message</span><button type="button" aria-label="Leave it as it was" onClick={() => { setChange(null); setText(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
        {offered.length > 0 && <Offers list={offered} at={on} pick={finish} art={art} />}
        {!held && !pk.pack.length && !change && quickly.length > 0 && <div className="quickgifs">{quickly.map((id) => <button type="button" key={id} aria-label={tr(gifName(id))} onClick={() => { setText(""); hold({ kind: "gif", gif: { own: id }, url: `/gifs/${id}.webp` }); }}><img src={`/gifs/${id}${still ? "-0" : ""}.webp`} alt="" /></button>)}</div>}
        {tray === "more" && (
          <div className="bring">
            <button type="button" onClick={() => file.current?.click()}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />Photos</button>
            <button type="button" onClick={() => papers.current?.click()}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 16.5h6" />Files</button>
            <button type="button" onClick={() => setTray("stickers")}><Icon d="M20 13V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6zM20 13h-4a3 3 0 0 0-3 3v4M9 9.5h.01M14.5 9.5h.01" />Sticker</button>
            <button type="button" onClick={() => setTray("voice")}><Icon d="M12 4a2.6 2.6 0 0 1 2.6 2.6v5a2.6 2.6 0 0 1-5.2 0v-5A2.6 2.6 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21" />Voice</button>
            <button type="button" onClick={() => setTray("poll")}><Icon d="M5 20V11M12 20V4M19 20v-6" />Poll</button>
            {room && !news && <button type="button" onClick={() => setTray("plan")}><Icon d="M4 6h16v14H4zM4 10h16M8 3.500v4M16 3.500v4M8.500 15l2.500 2.500 4.500-4.500" />Plan</button>}
            <button type="button" onClick={() => { setTray(""); if (room) setPaper(true); else onWallpaper(); }}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2-.7-1.500.3-2.800 2-2.800h2.300c1.600 0 2.700-1.300 2.700-3.200 0-5-3.800-9-8.500-9zM8 10.500h.01M11.500 7.500h.01M15.500 9h.01" />{room ? "Background" : "Colours"}</button>
          </div>
        )}
        <input ref={papers} type="file" accept={FILES.join(",")} multiple hidden onChange={(e: { target: HTMLInputElement }) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e: { target: HTMLInputElement }) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
        {tray === "voice" ? <Recorder close={() => setTray("")} send={async (b, seconds) => { const up = await sendMedia(b, { seconds, ...(room && { hush: true }) }); if (!up.ok) return setNote(WHY[up.error] ?? WHY.unavailable); if (await direct(up.id)) setTray(""); }} /> :
        <div className="line">
          <button type="button" className="plus2" aria-label="Add something" aria-expanded={tray === "more"} onClick={() => setTray(tray ? "" : "more")}><Icon d="M12 5v14M5 12h14" /></button>
          {!room && <button type="button" className="call" aria-label="Call Tyrone over" onClick={() => { setText((t) => (/tyrone/i.test(t) ? t : `Tyrone, ${t}`)); box.current?.focus(); }}><img src="/icons/tyrone.webp" alt="" /></button>}
          <textarea ref={box} rows={1} value={text} maxLength={most} aria-label={news ? "Write an update" : room ? "Say something to the group" : "Say something to everybody"} placeholder={held || pk.pack.length ? "Add some words" : talk ? "Join in" : news && boss ? "What's new?" : "Say something"} enterKeyHint={news && boss ? "enter" : "send"} onPaste={(e: { clipboardData: DataTransfer; preventDefault(): void }) => pasted(e, bring)} onChange={(e: { target: { value: string } }) => { setText(e.target.value); setNote(""); if (e.target.value && !change) { typed.current = Date.now(); if (Date.now() - asked.current > 2600) quick.current(); } }}
            onKeyDown={(e: { key: string; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => {
              if (offered.length && !e.nativeEvent.isComposing) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); return setOn((n) => (n + (e.key === "ArrowDown" ? 1 : -1) + offered.length) % offered.length); }
                // Enter finishes a name they've started. With a bare @, or one that's already whole, it sends.
                if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && half && offered[on]?.at !== half)) { e.preventDefault(); return finish(offered[on] ?? offered[0]); }
              }
              // An update runs to a few lines, so there Enter starts a new one.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && (!(news && boss) || e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }} />
          <button type="button" className="gifkey" aria-label="GIFs" onClick={() => setTray("gifs")} translate="no">GIF</button>
          <button className="go2" aria-label="Send" disabled={pk.busy || (!text.trim() && !held && !pk.pack.length)}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
        </div>}
      </form>}
      {box2 && <Shared close={() => setBox2(false)} jump={(n) => void jump(n)} />}
      {tray === "stickers" && <StickerSheet owner={owner} close={() => setTray("")} send={(s) => { hold({ kind: "sticker", id: s.id, url: mediaUrl(s.media), name: s.name }); setTray(""); setNote(""); }} />}
      {tray === "gifs" && <GifSheet close={() => setTray("")} send={(g) => { hold({ kind: "gif", gif: g, url: "own" in g ? `/gifs/${g.own}.webp` : g.src }); setTray(""); setNote(""); }} />}
      {tray === "poll" && <PollSheet close={() => setTray("")} done={() => { setTray(""); stuck.current = true; quick.current(); }} />}
      {tray === "plan" && <PlanSheet act={fire} done={() => { setTray(""); stuck.current = true; quick.current(); moved(); }} close={() => setTray((t) => (t === "plan" ? "" : t))} />}
      {about2 && info && news && <NewsSheet info={info} boss={boss} pin={pin} paper={() => { setAbout2(false); setPaper(true); }} changed={() => { quick.current(); moved(); }} close={() => setAbout2(false)} />}
      {about2 && info && !news && <GroupSheet info={info} me={me} say={say} go={go} pin={pin} paper={() => { setAbout2(false); setPaper(true); }} changed={() => { quick.current(); moved(); }} left={gone} close={() => setAbout2(false)} />}
      {paper && info && <PaperSheet shared={info.back} own={info.mine} everybody={news && !boss ? "" : "Everybody"} plain="Plain night" stats={stats} onTry={setTrying} hang={async (b, all) => { const r = await onGroup({ do: "back", room, back: b, alone: !all }); if (!r.ok) return r.error; setInfo((i) => i && (all ? { ...i, back: b, mine: null } : { ...i, mine: b })); quick.current(); return ""; }} done={setNote} close={() => setPaper(false)} />}
      {tell?.from && <ReportSheet name={tell.from.name} owner={tell.from.owner} blocked={shut.includes(tell.from.u)} u={tell.from.u} send={(b) => onGroup({ ...b, room, do: "report", who: tell.from!.u })} all={(said ?? []).filter((s) => !s.did && s.from).slice(-30).map((s) => ({ id: s.id, name: s.mine ? tr("You") : s.from!.name, gone: s.gone, words: s.body || s.poll?.question || "", sort: whatIs(s) }))} start={[tell.id]} close={() => setTell(null)} done={(b) => { setTell(null); setNote(b ? "Brent will have a look. They're blocked, and won't be told." : "Brent will have a look. They won't be told."); if (b) onShut(); }} />}
      {round && <HereSheet close={() => setRound(false)} go={go} />}
      {lift && <Lift s={lift.s} el={lift.el} down={lift.down} six={mySix} lines={lines} deeds={deeds(lift.s)} onMark={(k, big) => mark(byId(lift.s.id) ?? lift.s, k, false, big)} onMore={() => setMarking(lift.s)} onSay={may ? (q) => put(lines.includes(q) ? q : tr(q), null, lift.s) : undefined} onLines={() => setMineOpen(true)} close={() => setLift(null)} />}
      {marking && <MarkSheet six={mySix} met={met} owner={owner} on={inOrder((byId(marking.id) ?? marking).marks).filter((k) => (byId(marking.id) ?? marking).marks[k][1])} pick={(k, big) => { const s = byId(marking.id) ?? marking; setMarking(null); mark(s, k, false, big); }} onSix={(s) => void onPrefs({ six: s })} close={() => setMarking(null)} />}
      {who && <WhoSheet id={who.id} start={who.k} close={() => setWho(null)} go={go} onTake={(k) => { const s = byId(who.id); if (s?.marks[k]?.[1]) mark(s, k); }} />}
      {bar && <BlockSheet u={bar.u} name={bar.name} done={(l) => { say(l); onShut(); }} close={() => setBar(null)} />}
      {mineOpen && <LinesSheet lines={lines} save={(l) => onPrefs({ lines: l })} close={() => setMineOpen(false)} />}
    </div>
    </ChatAt.Provider>
  );
}
/** What a message is, when it's got no words on it. */
export const whatIs = (s: Pick<Said, "media" | "pack" | "sticker" | "gif" | "poll" | "plan">) => (s.plan ? "A plan" : s.poll ? "A poll" : s.gif ? "A GIF" : s.sticker ? "A sticker" : s.pack ? (s.media?.kind === "file" ? "Some files" : "Some pictures") : s.media?.kind === "voice" ? "A voice message" : s.media?.kind === "file" ? "A file" : s.media ? "A picture" : "");
