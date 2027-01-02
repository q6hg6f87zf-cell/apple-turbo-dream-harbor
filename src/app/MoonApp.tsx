import { glowOf } from "../lib/home/dust";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Bonus } from "../lib/home/bonus";
import { statsOf, waiting, type Act, type Bag, type Gave } from "../lib/home/bag";
import { fitLayout, type Layout, type Widget } from "../lib/home/settings";
import type { Slot } from "../lib/home/goods";
import type { Home } from "../lib/home/shape";
import type { Pulse } from "../lib/squad/contract";
import { news, partOf } from "../lib/home/habits";
import { homeDay } from "../lib/home/zone";
import { change, club as clubDo, diaryDue, getClub, listen, openGift, type Club as Purse } from "./api";
import { isPale, TWO_TONE, type Backdrop as Back } from "../lib/home/backdrop";
import { Arcade } from "./Arcade";
import { Backdrop } from "./Backdrop";
import { Pour } from "./Pour";
import { Roam } from "./Roam";
import { Runs, useYard } from "./Runs";
import { DiaryBook, DiaryCover } from "./Diary";
import { Looks, type Where } from "./Looks";
import { Face, Icon, MiniPic, num, snap, Wordmark } from "./bits";
import { Battles } from "./Battles";
import { Standings } from "./Board";
import { Calendar } from "./Calendar";
import { Chat } from "./Chat";
import { MoonClub } from "./Club";
import { ALL, APPS, JOINED, MOVED, START_LAYOUT, TIKTOK, type App } from "./content";
import { usePulse } from "./data";
import { StylePage } from "./Flair";
import { sendAlong } from "./packing";
import { Draws } from "./Draws";
import { Engine } from "./engine";
import { Garden } from "./Garden";
import { Help, HelpHere } from "./Help";
import { HomeGrid } from "./HomeGrid";
import { tr, useLanguage } from "./lang";
import { Live } from "./Live";
import { Memory } from "./Memory";
import { Present, PresentWaiting } from "./Bonus";
import { FanUp } from "./Fan";
import { fanOwed } from "../lib/home/fan";
import { useNow } from "./now";
import { chirp, PARTIES, Party } from "./Party";
import { listenForHim } from "./chirps";
import { Playground } from "./Playground";
import { Messages } from "./Messages";
import { chatHere, hashOf, MOVED_TO } from "./writeto";
import { Folks, PorchPage } from "./Porch";
import { Rings } from "./Rings";
import { AboutTyrone, You } from "./sections";
import { Settings, WidgetPicker } from "./Settings";
import { spotIn } from "./spot";
import { Stars } from "./Stars";
import { StorePage, StoreSheet, type Shop } from "./Store";
import { Stories } from "./Stories";
import { Studio } from "./Studio";
import { StoreDoor, type OpenStore } from "./till";
import { MOON, pick } from "./voice";
import { Widgets } from "./Widgets";
import { Page, Win, type Come, type Go } from "./Win";
import { Georgie } from "./Georgie";
import { FreshHabit } from "./Habits";
import { PlanBell } from "./Plan";
import { WorldMap } from "./World";

/** The same nobody every time, so nothing's drawn again for it. */
const NOBODY: never[] = [];

/** Where you are: the home screen, an app, or somebody's page ("@jess"). It's also what's in the address bar. */
type Place = "home" | App | `@${string}`;
/** Before their bag's arrived. The very same one each time, so nothing's drawn again for it. */
const NO_CRITTERS: Record<string, number> = {};
const readPlace = (h: string): Place | null => (/^@[a-z0-9_]{3,20}$/.test(h) ? (h as Place) : h === "home" || h in APPS ? (h as Place) : MOVED[h] ?? null);
const here = (): Place => readPlace(location.hash.slice(1)) ?? "home";
/** How many pages deep we are, kept in the browser's own history so Back always knows. */
const depth = () => Number((history.state as { deep?: number } | null)?.deep ?? 0);
type Window = { place: Exclude<Place, "home">; id: number; come: Come; leave: Go };
type InHome = Extract<Home, { state: "in" }>;
/** A home screen that hasn't reached the account yet. One per person, so two people on one phone never mix. */
const unsaved = {
  get(u: string): Layout | null { try { return JSON.parse(localStorage.getItem(`layout-${u}`) ?? "null") as Layout | null; } catch { return null; } },
  set(u: string, l: Layout | null) { try { if (l) localStorage.setItem(`layout-${u}`, JSON.stringify(l)); else localStorage.removeItem(`layout-${u}`); } catch { /* It just won't survive a closed tab. */ } },
};

export function MoonApp({ home, refresh, fresh }: { home: InHome; refresh(): Promise<void>; fresh: boolean }) {
  const [wins, setWins] = useState<Window[]>([]);
  const [settled, setSettled] = useState(true);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<{ line: string; id: number } | null>(null);
  const [demo, setDemo] = useState(false);
  const [still, setStill] = useState(false);
  const [sky, setSky] = useState("");
  const [purse, setPurse] = useState<Purse | null>(null);
  const [seen, setSeen] = useState(0);
  /** Goes up when Brent changes the campfire, so it shows straight away. */
  const [camped, setCamped] = useState(0);
  const [clubTab, setClubTab] = useState<"mine" | "more">("mine");
  const [asked, setAsked] = useState("");
  const [toDraw, setToDraw] = useState("");
  /** One battle to open, and one LIVE (or "mine", for the switch). */
  const [toBattle, setToBattle] = useState("");
  const [toLive, setToLive] = useState("");
  /** The part of You that dresses your page. */
  const [styling, setStyling] = useState(false);
  const [edit, setEdit] = useState(false);
  const [picking, setPicking] = useState(false);
  const [party, setParty] = useState("");
  const [stuckIn, setStuckIn] = useState("");
  /** Choosing a wallpaper, and for which screen. */
  const [looks, setLooks] = useState<Where | "">("");
  const [camp, setCamp] = useState<{ back: Back | null; auto: boolean } | null>(null);
  /** The part of the site the ? is open for. */
  const [ask, setAsk] = useState("");
  const [read, setRead] = useState(0);
  /** The Store, on top of whatever they were doing, at the shelf they came from. */
  const [pouring, setPouring] = useState(false);
  const [shelf, setShelf] = useState<{ slot: Slot; use?(id: string): void } | null>(null);
  const openStore = useCallback<OpenStore>((slot, use) => setShelf({ slot, use }), []);
  const doorway = useMemo(() => ({ open: openStore, up: Boolean(shelf) }), [openStore, shelf]);
  useLanguage(home.settings.lang);
  const pulse = usePulse();
  const engine = useRef<Engine | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const now = useRef<Place>("home");
  const ids = useRef(0);
  const deep = useRef(0);
  const live = pulse?.live ?? null;
  const name = home.profile.callName;
  const top = wins.at(-1);
  const place: Place = top && !(top.leave && wins.length === 1) ? (top.leave ? wins[wins.length - 2].place : top.place) : "home";

  // ---- wallpapers ----
  const { wallHome, wallChat, wallFire, icons, tint } = home.settings;
  const [paper, chatPaper] = [wallHome?.k === "moon" ? null : wallHome, wallChat?.k === "moon" ? null : wallChat];
  /** Which screens still have Tyrone's own moon behind them. */
  const moonAt = useRef({ home: !paper, chat: !chatPaper });
  moonAt.current = { home: !paper, chat: !chatPaper };
  const [wideHome, setWideHome] = useState(false);
  useEffect(() => { const on = () => setWideHome(innerWidth >= 840 || (innerWidth > innerHeight * 1.25 && innerWidth >= 640)); on(); addEventListener("resize", on); return () => removeEventListener("resize", on); }, []);
  const behind = place === "tyrone" ? chatPaper : paper;
  const moonUp = !behind;
  useEffect(() => { const r = document.documentElement; r.classList.toggle("papered", Boolean(paper)); r.classList.toggle("pale", isPale(paper)); r.classList.toggle("clean", Boolean(paper && TWO_TONE.includes(paper.k))); return () => r.classList.remove("papered", "pale", "clean"); }, [paper]);

  const { now: town, stale } = useNow(place === "home" && !edit && !picking);
  // ---- something from Brent ----
  const [met, setMet] = useState(false);
  /** They've been through to the lanterns this time. */
  const [lit, setLit] = useState(false);
  /** They're being shown what he's picked up. */
  const [habit, setHabit] = useState(false);
  /** His diary: whether it's open, and whether there's a page in it they haven't seen. */
  const [book, setBook] = useState(false);
  const [penned, setPenned] = useState(false);
  useEffect(() => { if (place !== "home" || book) return; let old = false; const look = () => { if (!document.hidden) void diaryDue().then((d) => !old && setPenned(d.fresh), () => undefined); }; const first = setTimeout(look, 2500); const t = setInterval(look, 300_000); document.addEventListener("visibilitychange", look); return () => { old = true; clearTimeout(first); clearInterval(t); document.removeEventListener("visibilitychange", look); }; }, [place, book]);
  useEffect(() => { if (place === "play") setMet(true); }, [place]);
  useEffect(() => setMet(false), [town]);
  const [unwrapped, setUnwrapped] = useState<number[]>([]);
  const [later, setLater] = useState(false);
  const [gift, setGift] = useState<Bonus | null>(null);
  const waits = town?.gifts?.find((g) => !unwrapped.includes(g.id)) ?? null;
  // On the home screen it opens itself up. Anywhere else it waits at the top till they're done.
  useEffect(() => { if (waits && !gift && !later && place === "home" && !edit && !picking && !pouring && !looks) setGift(waits); }, [waits, gift, later, place, edit, picking, pouring, looks]);
  /** Tickets with an answer they haven't seen, less any they've opened since we last asked. */
  const answers = Math.max(0, (town?.help.mine ?? 0) - read);
  useEffect(() => setRead(0), [town]);

  // ---- moving between the home screen and the apps ----
  const show = useCallback((to: Place, back: boolean) => {
    const from = now.current;
    if (to === from) return;
    now.current = to;
    engine.current?.cover(false);
    setSettled(false);
    setWins((w) => {
      const open = w.filter((x) => !x.leave);
      if (to === "home") return open.slice(-1).map((x) => ({ ...x, leave: "icon" }));
      const next: Window = { place: to, id: (ids.current += 1), come: from === "home" ? "icon" : back ? "none" : "side", leave: "" };
      if (from === "home") return [next];
      return back ? [next, ...open.slice(-1).map((x): Window => ({ ...x, leave: "side" }))] : [...open.slice(-1), next];
    });
    setSky("");
    engine.current?.show(to === "tyrone" ? "tyrone" : "home");
    if (to === "tyrone" && moonAt.current.chat) engine.current?.need();
  }, []);
  const go = useCallback((p: string) => {
    if (p === "style" || p === "you") setStyling(p === "style");
    // Straight to his wardrobe, or along with somebody from Moon Club.
    const him = p === "dress" || p.startsWith("ride:");
    if (p.startsWith("ride:")) sendAlong(p.slice(5));
    // Or to one thing in the Store: "store:house:castle".
    const ware = p.startsWith("store:") ? p.slice(6) : "";
    // One LIVE, or one battle: "live:tt_123", "battles:tt_123:456".
    const inner = /^(live|battles):(.+)$/.exec(p);
    if (inner) (inner[1] === "live" ? setToLive : setToBattle)(inner[2]);
    // One chat in Messages: "chat:@jess", or the campfire.
    const chat = p === "fire" || p === "join" ? "fire" : p === "updates" ? "news" : p.startsWith("chat:") ? p.slice(5) : "";
    const to = chat ? "letters" : him ? "mini" : ware ? "store" : inner ? (inner[1] as Place) : readPlace(p === "style" ? "you" : p);
    if (to === "letters" && now.current === "letters" && chat && chat !== chatHere()) {
      deep.current = depth() + 1;
      history.pushState({ deep: deep.current, chat, inner: true }, "", hashOf(chat));
      dispatchEvent(new Event(MOVED_TO));
      return;
    }
    if (!to || to === now.current) return;
    if (to === "home") {
      const n = depth();
      if (n > 0) return history.go(-n); // The address bar catches up, and that closes the app.
      history.replaceState({ deep: 0 }, "", location.pathname);
      return show("home", true);
    }
    deep.current = depth() + 1;
    history.pushState({ deep: deep.current, ...(p === "dress" && { him: "dress" }), ...(ware && { shop: { room: "try", at: ware } }), ...(chat && { chat }) }, "", chat ? hashOf(chat) : `#${to}`);
    show(to, false);
  }, [show]);
  /** Opens a fresh conversation with something already asked. */
  const tyrone = (q: string) => { setAsked(q); go("tyrone"); };
  const done = useCallback((id: number, gone: boolean) => {
    // Whatever just finished moving decides what's left: the closed one goes, or everything under the new one does.
    setWins((w) => (gone ? w.filter((x) => x.id !== id) : w.slice(Math.max(0, w.findIndex((x) => x.id === id)))));
    setSettled(true);
  }, []);
  useEffect(() => {
    // The apps with their own scene, or none at all, let Tyrone's rest.
    engine.current?.cover((settled && place !== "home" && place !== "tyrone") || !moonUp);
    if (moonUp) engine.current?.need();
  }, [settled, place, moonUp]);
  const spotOf = useCallback((p: Place) => {
    const id = p.startsWith("@") ? "folks" : p;
    return document.querySelector<HTMLElement>(`[data-icon="${id}"]`)?.getBoundingClientRect() ?? null;
  }, []);
  const last = useRef<Place>("home");
  useEffect(() => {
    if (place === "home" && last.current !== "home") document.querySelector<HTMLElement>(`[data-icon="${last.current}"]`)?.closest("button")?.focus({ preventScroll: true });
    last.current = place;
  }, [place]);

  // ---- what Tyrone says ----
  const say = useCallback<Engine["say"]>((line, move) => {
    if ((now.current === "home" && moonAt.current.home) || (now.current === "tyrone" && moonAt.current.chat)) return engine.current?.say(tr(line), move);
    if (line) setToast({ line, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600 + toast.line.length * 45);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const e = new Engine({ sky: canvas.current!, hero: hero.current!, say: bubble.current! }, { onNote: setNote, onMoon: () => shine.current(), awake: here() === "tyrone" ? moonAt.current.chat : moonAt.current.home, hello: fresh ? MOON.first(name) : tr(MOON.back(name)) });
    engine.current = e;
    // Back from linking Discord, or opened on a link such as /#club or /#@jess.
    const auth = new URLSearchParams(location.search).get("auth");
    const at = auth === "ok" ? "you" : here();
    const chat = at === "letters" ? chatHere() : "";
    history.replaceState({ deep: 0, ...(chat && { chat }) }, "", location.pathname + (at === "home" ? "" : chat ? hashOf(chat) : `#${at}`));
    if (auth && auth !== "ok") setNote("Discord didn't go through. Try again.");
    if (auth === "ok") void change({ discord: true }).then((r) => { setNote(r.ok ? "Discord linked." : "That Discord is already linked to somebody else."); void refresh(); });
    if (at !== "home") show(at, false);
    const moved = () => { const d = depth(); show(here(), d < deep.current || here() === "home"); deep.current = d; };
    addEventListener("popstate", moved);
    return () => {
      removeEventListener("popstate", moved);
      e.destroy();
      engine.current = null;
    };
    // Once, on arrival. The greeting doesn't change under you.
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- what you're carrying ----
  const load = useCallback(async () => { const c = await getClub(); if (c) setPurse(c); }, []);
  const stamp = pulse?.updatedAt;
  const dropId = pulse?.drop?.id;
  useEffect(() => { void load(); }, [load, stamp, dropId, place === "home", home.owner]); // eslint-disable-line react-hooks/exhaustive-deps
  const bag = useCallback((b: Bag) => setPurse((p) => p && { ...p, bag: b }), []);
  const act = useCallback(async (a: Act): Promise<Gave | null> => {
    const r = await clubDo(a);
    if (r.ok) {
      bag(r.bag);
      return r.gave;
    }
    say({ dust: "You're a little light on dust, partner.", eggs: "Nest's empty, partner.", already: "Already done that one, partner.", nothing: "Nothing there to pick up, partner." }[r.error] ?? "That didn't take. Try again in a moment, partner.");
    void load();
    return null;
  }, [bag, load, say]);
  // He notices when they turn up. It's said once each time it could matter: a new day, or the hour going late or early.
  const noticed = useRef("");
  const carrying = Boolean(purse);
  useEffect(() => {
    if (!carrying) return;
    const notice = () => {
      if (document.hidden) return;
      const hour = new Date().getHours();
      const key = `${homeDay()}${partOf(hour) ?? ""}`;
      if (noticed.current === key) return;
      noticed.current = key;
      void clubDo({ do: "around", hour }).then((r) => r.ok && bag(r.bag), () => undefined);
    };
    notice();
    const t = setInterval(notice, 60_000);
    document.addEventListener("visibilitychange", notice);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", notice); };
  }, [carrying, bag]);
  const novel = Boolean(purse && news(purse.bag.habits));
  const buy = useCallback(async (id: string) => {
    const g = await act({ do: "buy", item: id });
    if (g) say(pick("bought", MOON.bought), "cheer");
    return Boolean(g);
  }, [act, say]);
  const stats = useMemo(() => (purse ? statsOf(purse.bag, { ...purse.facts, owner: home.owner }) : { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, hop: 0, jars: 0, maps: 0, got: [], owner: home.owner }), [purse, home.owner]);
  const left = purse && waiting(purse.bag, { ...purse.facts, drop: pulse?.drop?.id ?? null }, Date.now());
  const openPurse = purse && pulse ? { ...purse, facts: { ...purse.facts, drop: pulse.drop?.id ?? null } } : purse;
  useEffect(() => { try { setSeen(Number(localStorage.getItem("fire-seen") ?? 0)); } catch { /* The dot just stays on. */ } }, []);
  const sawFire = useCallback((id: number) => { setSeen((s) => Math.max(s, id)); try { localStorage.setItem("fire-seen", String(id)); } catch { /* Not remembered. */ } }, []);

  // ---- the crescent in the name ----
  const shine = useRef<() => void>(() => undefined);
  const last5 = useRef(-1);
  shine.current = () => {
    let k = Math.floor(Math.random() * PARTIES.length);
    if (k === last5.current) k = (k + 1) % PARTIES.length;
    last5.current = k;
    const p = PARTIES[k];
    chirp(k);
    engine.current?.moon(p.id);
    say(p.line, p.move);
    setParty("");
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches) requestAnimationFrame(() => setParty(p.id));
  };
  useEffect(() => { if (!party) return; const t = setTimeout(() => setParty(""), 7000); return () => clearTimeout(t); }, [party]);

  // Going up a level is a big deal, so it gets the screen to itself, once whatever Brent's left them has been opened.
  const [fanUp, setFanUp] = useState<number[] | null>(null);
  const [fanLater, setFanLater] = useState(false);
  const climbed = useMemo(() => fanOwed(purse?.facts.fan), [purse]);
  useEffect(() => { if (climbed.length && !fanUp && !fanLater && !gift && !waits && place === "home" && !edit && !picking && !pouring && !looks) setFanUp(climbed); }, [climbed, fanUp, fanLater, gift, waits, place, edit, picking, pouring, looks]);

  // Georgie's on the step. Said once a trip, and only on the home screen.
  const back = left?.home ? purse!.bag.trip!.back : 0;
  const hailed = useRef(0);
  useEffect(() => {
    if (!back || place !== "home" || hailed.current === back) return;
    hailed.current = back;
    say("Georgie's back, partner. He's hiding something behind his back.", "wave");
  }, [back, place, say]);

  // ---- where everything sits on the home screen ----
  // The account has the real one. If a change never got there (no signal, tab closed), this device still has it and sends it again.
  const owed = useRef(unsaved.get(home.username));
  const layout = useMemo(() => fitLayout(owed.current ?? home.settings.layout, ALL, START_LAYOUT, JOINED), [home.settings.layout]);
  const [placed, setPlaced] = useState(layout);
  useEffect(() => { setPlaced(layout); }, [layout]);
  const keepLayout = useCallback(async (l: Layout) => {
    setPlaced(l);
    owed.current = l;
    unsaved.set(home.username, l);
    const r = await change({ settings: { layout: l } });
    if (owed.current !== l) return; // Moved something else meanwhile. That one's on its way.
    if (!r.ok) return setNote("No signal, so your home screen is saved on this device. It'll catch up by itself.");
    owed.current = null;
    unsaved.set(home.username, null);
    setNote("");
  }, [home.username]);
  useEffect(() => {
    const send = () => { if (owed.current && !document.hidden) void keepLayout(owed.current); };
    send();
    addEventListener("online", send);
    document.addEventListener("visibilitychange", send);
    return () => { removeEventListener("online", send); document.removeEventListener("visibilitychange", send); };
  }, [keepLayout]);
  const setWidgets = (widgets: Widget[]) => void keepLayout({ ...placed, widgets });
  // A new version went up. Take it while they're on the home screen, never in the middle of something.
  useEffect(() => {
    if (!stale || place !== "home" || edit || picking) return;
    const t = setTimeout(() => location.reload(), 4000);
    return () => clearTimeout(t);
  }, [stale, place, edit, picking]);

  // Tap Georgie anywhere on the site and he answers.
  useEffect(() => listenForHim(), []);
  // ---- the scene behind it all ----
  useEffect(() => { try { setStill(localStorage.getItem("still") === "1"); } catch { /* Private browsing: it just starts moving. */ } }, []);
  useEffect(() => { engine.current?.setStill(still); }, [still]);
  const pause = () => { setStill(!still); try { localStorage.setItem("still", still ? "0" : "1"); } catch { /* Not remembered, still works. */ } };
  // Somebody has to call the next listener. It may as well be whoever's here.
  const knock = pulse?.knock;
  useEffect(() => { if (knock) void listen(); }, [knock, stamp, live?.viewers]);
  const mumble = useCallback((s: number) => engine.current?.mumble(s), []);
  // Asking for a trick while paused means you want to see it.
  const trick: typeof say = (l, move) => { if (still && move) { engine.current?.setStill(false); pause(); } if (moonAt.current.chat) engine.current?.say(l, move); else if (l) say(l); };
  const isLive = Boolean(live);
  useEffect(() => { engine.current?.setLive(isLive || demo); }, [isLive, demo]);
  useEffect(() => { engine.current?.layout(); }, [isLive, Boolean(purse), edit, placed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (isLive) say("Porch light's on, partner. He's LIVE.", "cheer"); }, [isLive, say]);
  useEffect(() => { if (!demo) return; const t = setTimeout(() => setDemo(false), 14_000); return () => clearTimeout(t); }, [demo]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && now.current !== "home" && !document.querySelector("dialog[open]") && history.back();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);

  const look = home.look;
  const till = (q: Purse): Shop => ({
    look, name, username: home.username, face: look.show === "photo" ? home.face : undefined, home, stats, bag: q.bag, still, act, buy, refresh, go, earn: () => { setClubTab("more"); go("club"); },
    save: (goal) => { void change({ settings: { goal } }).then((r) => { if (r.ok) return refresh(); say("That didn't save. Try again in a moment, partner."); }); },
    pinned: placed.widgets.includes("goal"), pin: (on) => setWidgets(on ? [...placed.widgets, "goal"] : placed.widgets.filter((w) => w !== "goal")),
  });
  const inside = (p: Window["place"]) => {
    if (p.startsWith("@")) return <Page><PorchPage who={p.slice(1)} mini={look.mini} refresh={() => void refresh()} owner={home.owner} say={say} go={go} onSky={setSky}><AboutTyrone /></PorchPage></Page>;
    switch (p as App) {
      case "world": return <WorldMap home={home} still={still} live={isLive} say={say} go={go} refresh={refresh} />;
      case "tyrone": return <Chat flat={!moonAt.current.chat} onWallpaper={() => setLooks("chat")} owner={home.owner} mini={home.look.mini} critters={stats.critters} still={still} memory={<Memory home={home} refresh={refresh} say={say} go={go} />} name={name} act={trick} mumble={mumble} go={go} first={asked} onFirst={() => setAsked("")} />;
      case "you": return styling && openPurse ? <StylePage look={look} name={name} username={home.username} face={look.show === "photo" ? home.face : undefined} stats={stats} onSaved={refresh} say={say} go={go} /> : <You home={home} refresh={refresh} say={say} go={go} live={isLive} />;
      case "calendar": return <Calendar owner={home.owner} say={say} go={go} />;
      case "stars": return <Stars home={home} refresh={refresh} say={say} ask={tyrone} />;
      case "memory": return <Memory home={home} refresh={refresh} say={say} go={go} />;
      case "draws": return <Draws key={toDraw} start={toDraw} owner={home.owner} proven={home.proven} say={say} go={go} />;
      case "settings": return <Settings go={go} onWallpaper={() => setLooks("home")} home={home} widgets={placed.widgets} setWidgets={setWidgets} resetHome={() => void keepLayout(START_LAYOUT)} still={still} pause={pause} refresh={refresh} say={say} />;
      case "battles": return <Battles key={toBattle} start={toBattle} home={home} go={go} />;
      case "live": return <Live key={toLive} start={toLive} pulse={pulse} home={home} eggs={left?.live ?? 0} claim={async () => { if (await act({ do: "live" })) say("Attendance noted, partner. In egg form."); }} fan={purse?.facts.fan} up={() => setFanUp(climbed.length ? climbed : null)} say={say} go={go} ask={tyrone} />;
      case "board": return <Standings pulse={pulse} standing={home.standing} name={name} go={go} bag={purse?.bag} act={act} />;
      case "help": return <Help from={stuckIn} dots={answers} say={say} go={go} seen={() => setRead((n) => n + 1)} />;
      case "stories": return <Stories owner={home.owner} say={say} />;
      case "rings": return <Rings owner={home.owner} face={home.face} look={look} say={say} refresh={refresh} />;
      case "letters": {
        const to = (q: string) => (q in APPS ? launch(q as App) : go(q));
        const prefs = async (p: Partial<typeof home.settings>) => { const r = await change({ settings: p }); if (r.ok) await refresh(); return r.ok; };
        return <Messages me={home.username} pins={home.settings.pins} onPins={(pins) => prefs({ pins })} seen={seen} off={!home.settings.pms} turnOn={() => void change({ settings: { pms: true } }).then((r) => { if (r.ok) void refresh(); })} go={to} say={say} onHome={() => go("home")} onBack={depth() > 1 && !chatHere() ? () => history.back() : undefined} onHelp={() => setAsk(spotIn("letters"))}
          fire={{ shut: home.shut ?? NOBODY, onShut: () => void refresh(), bubble: home.look.bubble, six: home.settings.six, lines: home.settings.lines, met: purse?.bag.critters ?? NO_CRITTERS, onPrefs: prefs, stats, still: still, back: wallFire, spot: home.spot, lang: home.settings.lang, onCamp: setCamp, onWallpaper: () => setLooks("fire"), fresh: camped, owner: home.owner, me: home.username, go: (p) => (p in APPS ? launch(p as App) : go(p)), art: art, live: isLive, say: say, onSeen: sawFire }}
          talk={{ mini: look.mini, me: home.username, bubble: look.bubble, bag: purse?.bag, stats, spot: home.spot, lang: home.settings.lang, lines: home.settings.lines, onPrefs: prefs, six: home.settings.six, still, art, say, go: to, refill: () => void load(), blocked: () => void refresh() }} />;
      }
      case "folks": return <Page><Folks go={go} me={home.username} mini={look.mini} news={town?.friends.lit ?? NOBODY} say={say} refresh={() => void refresh()} /></Page>;
      default:
    }
    if (!openPurse) return <Page><p className="soft" role="status">Turning out your pockets.</p></Page>;
    if (p === "store") return <StorePage {...till(openPurse)} onHome={() => go("home")} back={depth() > 1 ? () => history.back() : undefined} onHelp={() => setAsk(spotIn("store"))} />;
    if (p === "club") return <MoonClub key={clubTab} purse={openPurse} act={act} look={look} start={clubTab} say={say} go={go} onPet={async (pet) => { const r = await change({ look: { ...look, pet } }); if (r.ok) say(pet ? "It's decided you're its person, partner." : "Back to the club it goes."); await refresh(); }} />;
    if (p === "cards") return <Studio look={look} name={name} birthday={home.profile.show.includes("birthday") && home.profile.birth.month ? home.profile.birth : null} stars={home.profile.show.includes("stars") ? home.stars : null} seed={home.starKey ?? home.username} standing={home.standing} stats={stats} onSaved={refresh} say={say} go={go} />;
    if (p === "play") return <Playground look={look} bag={openPurse.bag} stats={stats} act={act} say={say} onSaved={refresh} still={still} go={go} pour={() => setPouring(true)} pouring={pouring} />;
    if (p === "garden") return <Garden mini={look.mini} bag={openPurse.bag} owner={home.owner} act={act} onBag={bag} earn={() => { setClubTab("more"); go("club"); }} pour={() => setPouring(true)} store={() => go("store")} />;
    if (p === "arcade") return <Arcade purse={openPurse} mini={look.mini} onBag={bag} go={go} />;
    return <Georgie bag={openPurse.bag} act={act} look={look} stats={stats} onSaved={refresh} say={say} still={still} pour={() => setPouring(true)} diary={() => setBook(true)} penned={penned} fits={home.settings.fits} home={() => go("home")} back={depth() > 1 ? () => history.back() : undefined} help={() => setAsk(spotIn("mini"))} />;
  };
  const badge = (a: App): string => (a === "garden" ? (left?.garden ? "new" : "") : a === "play" ? (town?.door?.length && !met ? String(town.door.length) : left?.made ? "1" : "") : a === "live" ? (live || town?.rooms.length ? "LIVE" : left && left.live + left.fan ? String(left.live + left.fan) : "") : a === "club" && left ? String([left.daily, left.tracks, left.drop, left.points > 0].filter(Boolean).length + (left.eggs || left.moons ? 1 : 0) || "") : a === "battles" ? (town?.fight ? "LIVE" : "") : a === "board" && left?.goals ? String(left.goals) : a === "mini" && (left?.home || penned) ? "new" : a === "folks" && town && town.friends.asks + town.friends.lit.length ? String(town.friends.asks + town.friends.lit.length) : a === "letters" ? (town?.letters ? (town.letters > 99 ? "99+" : String(town.letters)) : Math.max(purse?.said ?? 0, town?.said ?? 0) > seen ? "new" : "") : a === "help" && answers ? String(answers) : a === "you" && town?.help.desk ? String(town.help.desk) : "");
  const yard = useYard(Boolean(openPurse && home.settings.roam), home.owner);
  const opened = place !== "home";
  // What Georgie would point at, if he's loose out there.
  const mateCard = Boolean(town && !lit && (town.friends.lit.length || town.friends.asks));
  const calls = purse ? ALL.filter((a) => a !== "you" && badge(a)) : [];
  // "My Georgie" wears your own.
  const [mine, setMine] = useState("/icons/you.webp");
  useEffect(() => { let old = false; void snap({ ...look.mini, aura: "none" }, "face", 208).then((u) => !old && setMine(u), () => undefined); return () => { old = true; }; }, [look.mini]);
  const art = (a: App) => (a === "mini" ? mine : a === "folks" ? "/icons/squad.webp" : a === "club" ? "/critters/face/alley-fox.webp" : `/icons/${a}.webp`);
  const launch = (a: App) => { if (a === "club") setClubTab("mine"); if (a === "help") setStuckIn(""); if (a === "draws") setToDraw(""); if (a === "battles") setToBattle(""); if (a === "live") setToLive(""); go(a); };
  const face = (a: App) => (a === "you" ? <Face u={home.username} face={look.show === "photo" ? home.face : undefined} mini={look.mini} /> : <img src={art(a)} data-him={a === "mini" ? "" : undefined} alt="" width="104" height="104" draggable={false} />);
  return (
    <StoreDoor.Provider value={doorway}>
    <div className={opened ? "os opened" : "os"}>
      <canvas id="sky" ref={canvas} hidden={!moonUp} role="img" aria-label="Tyrone, a one-wheeled robot with a television for a head, riding across a small moon. Drag to look around, tap him to say hello." />
      {behind && <Backdrop key={place === "tyrone" ? "chat" : "home"} b={behind} still={still || Boolean(looks) || (settled && place !== "home" && place !== "tyrone")} aim={wideHome && place === "home" ? 0.45 : place === "home" ? 0.37 : 0.3} mid={wideHome && place === "home" ? 0.7 : 0.5} spot={home.spot} lang={home.settings.lang} />}
      <div className="top" inert={opened}>
        <span className="note" role="status">{note}</span>
        <span className="right">
          <button className="pause q" onClick={() => setAsk("home")} aria-label="How this page works"><Icon d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.3M12 18.5v.1" /></button>
          {(live || demo) && <span className="pill">{live ? "LIVE now" : "LIVE night preview"}</span>}
          <button className="pause" onClick={pause} aria-label={still ? "Play the scene" : "Pause the scene"}><Icon d={still ? "M8 5.5l11 6.5-11 6.5z" : "M8.5 5.5v13M15.5 5.5v13"} /></button>
        </span>
      </div>
      <main id="hero" data-icons={icons} style={{ "--tint": tint } as CSSProperties} ref={hero} inert={opened}>
        <div className="head">
          <h1><Wordmark /><button className="cres-b" aria-label="Moon" onClick={() => shine.current()} /></h1>
          <p>Good people and one very odd robot.</p>
        </div>
        <div id="cta">
          {live && <LiveButton live={live} />}
          {!live && town?.fight && <button className="drawnow fightnow" onClick={() => { setToBattle(""); go("battles"); }}><img src="/icons/battles.webp" alt="" /><span><b>A battle's on</b><small>Watch the moons pull</small></span><em>Watch</em></button>}
          {!live && !town?.fight && town?.draw && <button className="drawnow" onClick={() => { setToDraw(town.draw!.id); go("draws"); }}><img src="/icons/draws.webp" alt="" /><span><b translate="no">{town.draw.title}</b><small>{town.draw.starts ? "The draw's on right now" : "The draw's about to start"}</small></span><em>Watch</em></button>}
          {!live && !town?.fight && !town?.draw && !mateCard && novel && openPurse && <button className="drawnow atdoor" onClick={() => setHabit(true)}><MiniPic mini={look.mini} px={176} /><span><b>A new habit</b><small>Georgie picked it up from you. Come and see.</small></span><em>Show me</em></button>}
          {!live && !town?.fight && !town?.draw && !novel && !mateCard && !penned && town?.door?.[0] && !met && <button className="drawnow atdoor" onClick={() => { setMet(true); go("play"); }}><MiniPic mini={town.door[0].mini} px={176} /><span><b>{`${town.door[0].name}'s Georgie`}</b><small>{town.door.length > 1 ? "Come over to play, and he's not the only one" : "Come over to play. He's in your playground."}</small></span><em>Go see</em></button>}
          {!live && !town?.fight && !town?.draw && mateCard && town && <button className="drawnow atdoor lmdoor" onClick={() => { setLit(true); go("folks"); }}><img src="/lamps/gold.webp" alt="" /><span><b>{town.friends.lit[0] ? `${town.friends.lit[0].name} said yes` : town.friends.asks === 1 ? "Somebody wants to be friends" : `${town.friends.asks} people want to be friends`}</b><small>{town.friends.lit[0] ? "There's a lantern to light for the two of you" : "Light the lantern, or say not now. They won't be told."}</small></span><em>Go see</em></button>}
          {!live && !town?.fight && !town?.draw && !novel && !mateCard && penned && openPurse && <button className="drawnow atdoor" onClick={() => setBook(true)}><DiaryCover mini={look.mini} /><span><b>Georgie's diary</b><small>He's got a new page to draw. He's waiting for you.</small></span><em>Open it</em></button>}
          <HomeGrid layout={placed} edit={edit} setEdit={setEdit} save={(l) => void keepLayout(l)} art={face} badge={badge} open={launch} onWidgets={() => setPicking(true)} onWallpaper={() => setLooks("home")} hidden={opened}
            widgets={<Widgets on={placed.widgets} home={home} now={town} pulse={pulse} bag={purse?.bag ?? null} left={left} stats={stats} act={async (a, line) => { const g = await act(a); if (g) say(line, "cheer"); }} go={go} club={() => { setClubTab("more"); go("club"); }} />} />
        </div>
      </main>
      <div id="shelf" data-icons={icons} style={{ "--tint": tint } as CSSProperties} />
      {openPurse && home.settings.roam && <Roam mini={look.mini} bag={openPurse.bag} hidden={opened || pouring || habit || book} edit={edit} still={still} live={isLive} calls={calls} act={act} pour={() => setPouring(true)} trips={() => go("mini")} home={() => go("mini")} yard={yard} />}
      {openPurse && <Runs mini={look.mini} u={home.username} owner={home.owner} yard={yard} front={!opened && !edit && !picking && !pouring && !habit && !book && !looks && !shelf && !ask && !gift && !fanUp} roam={home.settings.roam} drops={home.settings.drops} still={still} stuck={openPurse.bag.trip ? "trip" : glowOf(openPurse.bag.fuel, Date.now()) <= 0 ? "dust" : ""} say={say} paid={() => void load()} goHome={() => go("home")} />}
      {book && <DiaryBook mini={look.mini} name={name} still={still} read={() => setPenned(false)} close={() => setBook(false)} />}
      {habit && openPurse && <FreshHabit bag={openPurse.bag} mini={look.mini} act={act} still={still} close={() => setHabit(false)} />}
      {pouring && openPurse && <Pour mini={look.mini} bag={openPurse.bag} act={act} still={still} close={() => setPouring(false)} earn={() => { setClubTab("more"); go("club"); }} />}
      {party && <Party id={party} mini={look.mini} />}
      {picking && <WidgetSheet close={() => setPicking(false)}><WidgetPicker on={placed.widgets} set={setWidgets} /></WidgetSheet>}
      <div id="say" ref={bubble} hidden={!moonUp} role="status" aria-live="polite"><b /></div>
      {wins.map((w) => (
        <Win key={w.id} app={w.place.startsWith("@") ? "page" : w.place} title={w.place.startsWith("@") ? (w.place === `@${home.username}` ? "My page" : w.place === "@tyrone" ? "Tyrone's page" : w.place) : APPS[w.place as App]} icon={w.place.startsWith("@") ? undefined : w.place === "you" ? mine : art(w.place as App)} spot={() => spotOf(w.place)} come={w.come} leave={w.leave}
          sky={w.place.startsWith("@") ? sky : undefined} clear={w.place === "tyrone"} own={w.place === "letters" || ((w.place === "mini" || w.place === "store") && Boolean(openPurse))} onHome={() => go("home")} onBack={depth() > 1 ? () => history.back() : undefined} onHelp={w.place === "help" ? undefined : () => setAsk(w.place.startsWith("@") ? "page" : spotIn(w.place))} onDone={(gone) => done(w.id, gone)}>
          {inside(w.place)}
        </Win>
      ))}
      {ask && <HelpHere spot={ask} close={() => setAsk("")} tell={(app) => { setAsk(""); setStuckIn(app); go("help"); }} tyrone={(q) => { setAsk(""); tyrone(q); }} />}
      {gift ? <Present key={gift.id} gift={gift} open={() => { setUnwrapped((u) => [...u, gift.id]); void openGift(gift.id, false).then(load); }} thank={() => { void openGift(gift.id, true); say("Told him, partner. He'll like that.", "nod"); }} close={() => { if (!unwrapped.includes(gift.id)) setLater(true); setGift(null); }} hatch={() => { setClubTab("more"); go("club"); }} />
        : waits && (place !== "home" || later) && !pouring && place !== "arcade" && <PresentWaiting open={() => setGift(waits)} />}
      {fanUp && purse?.facts.fan && !gift && <FanUp levels={fanUp} per={purse.facts.fan.per} collect={async () => { const g = await act({ do: "fan" }); await load(); return Boolean(g?.fans); }} close={() => { setFanLater(true); setFanUp(null); }} />}
      <PlanBell bells={town?.plans} go={go} />
      {toast && <div className="toast" key={toast.id} role="status"><img src="/icons/tyrone.webp" alt="" /><b>{toast.line}</b></div>}
      {looks && <Looks at={looks} close={() => setLooks("")} settings={home.settings} look={look} owner={home.owner} name={name} stats={stats} spot={home.spot} still={still} art={face} refresh={refresh} toStore={(use) => openStore("backdrop", use)} go={go} camp={camp} campChanged={() => setCamped((n) => n + 1)} />}
      {shelf && openPurse && <StoreSheet {...till(openPurse)} at={shelf.slot} use={shelf.use} close={() => setShelf(null)} onHelp={() => { setShelf(null); setAsk("store.try"); }} />}
    </div>
    </StoreDoor.Provider>
  );
}

function LiveButton({ live }: { live: NonNullable<Pulse["live"]> }) {
  return <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Brent is LIVE{live.counted && <small>{num(live.viewers)} watching</small>}</a>;
}
function WidgetSheet({ close, children }: { close(): void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} className="lore sheet" aria-labelledby="ws" onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}><h2 id="ws">Widgets</h2><p>They sit above your apps. Swipe through them.</p>{children}<form method="dialog"><button className="b pri">Done</button></form></dialog>;
}
