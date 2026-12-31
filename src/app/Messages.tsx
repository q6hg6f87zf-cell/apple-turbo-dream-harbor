import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import type { Peek, Said, Someone } from "../lib/home/fire";
import type { Box, Chat as Pal } from "../lib/home/notes";
import { headline, NEWS, type NewsCard, type RoomCard } from "../lib/home/rooms";
import { getBox, getGroups, onGroup, onLetters, peekFire } from "./api";
import { Face, Icon, plate } from "./bits";
import { groupChat, lastSeen } from "./chats";
import { Fire, type Top } from "./Fire";
import { tr } from "./lang";
import { AgeGate, inBrief, Shut, Talk } from "./Letters";
import { Drawer } from "./Marks";
import { PinGrid, PinSheet, useHeld, usePins, type Pin, type Pins, type Shown } from "./Pins";
import { NewChat, RoomFace, roomTitle } from "./Rooms";
import { useSpot } from "./spot";
import { clock, DidLine } from "./Talk";
import { Bar } from "./Win";
import { chatHere, hashOf, MOVED_TO } from "./writeto";

/**
 * Everything anybody says to anybody, in one place: the campfire at the top, then whoever they keep up there, then groups and private messages together, newest first. On a
 * phone a chat slides in over the list and Back slides it away. Where there's room, the list stays beside it.
 */
type TalkProps = ComponentProps<typeof Talk>;
type FireProps = ComponentProps<typeof Fire>;
type Props = {
  me: string;
  /** What the campfire needs. A group is the same page, so it gets the same. */
  fire: Omit<FireProps, "chat" | "top" | "gone" | "moved" | "pin">;
  talk: Omit<TalkProps, "u" | "top" | "back" | "moved" | "pin">;
  /** They've switched messages off in Settings. */
  off: boolean; turnOn(): void;
  /** The chats they keep at the top, and the way to keep them there. */
  pins: string[]; onPins(keys: string[]): Promise<boolean>;
  /** The newest thing they've seen at the campfire. */
  seen: number;
  go(p: string): void; say(line: string): void;
  onHome(): void; onBack?: () => void; onHelp(): void;
};
type All = { box: Box | null; rooms: RoomCard[]; news: NewsCard | null; peek: Peek | null };
const ROOMY = "(min-width:840px)";
export function Messages({ me, fire, talk, off, turnOn, pins: saved, onPins, seen, go, say, onHome, onBack, onHelp }: Props) {
  const pins = usePins(saved, onPins);
  const pin = (k: string): Pin => ({ on: pins.has(k), flip: () => pins.flip(k) });
  const [chat, setChat] = useState(chatHere);
  const [wide, setWide] = useState(() => matchMedia(ROOMY).matches);
  useEffect(() => { const m = matchMedia(ROOMY); const on = () => setWide(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  /** The one that's sliding away. */
  const [off2, setOff2] = useState("");
  /** Whether the one that's open slid in, or was simply there. */
  const [how, setHow] = useState<"" | "in" | "swap">("");
  const now = useRef(chat);
  const move = useCallback((to: string) => {
    const from = now.current;
    if (to === from) return;
    now.current = to;
    setHow(from ? "swap" : "in");
    setOff2(to ? "" : from);
    setChat(to);
  }, []);
  useEffect(() => { const on = () => { if (/^#(?:letters|fire|join|updates)$/.test(location.hash)) move(chatHere()); }; addEventListener("popstate", on); addEventListener(MOVED_TO, on); return () => { removeEventListener("popstate", on); removeEventListener(MOVED_TO, on); }; }, [move]);
  type St = { deep?: number; chat?: string; inner?: boolean };
  const open = useCallback((c: string) => {
    const st = (history.state ?? {}) as St;
    const hash = hashOf(c);
    // Beside the list there's nothing to go back to, so one takes the other's place.
    if (now.current || wide) history.replaceState({ ...st, chat: c }, "", hash);
    else history.pushState({ deep: (st.deep ?? 0) + 1, chat: c, inner: true }, "", hash);
    move(c);
  }, [move, wide]);
  const back = useCallback(() => {
    const st = (history.state ?? {}) as St;
    if (st.inner && !wide) return history.back();
    history.replaceState({ ...st, chat: "" }, "", "#letters");
    move("");
  }, [move, wide]);

  // ---- the list ----
  const [all, setAll] = useState<All | undefined>(() => lastSeen.get<All>(me, "list"));
  const [lost, setLost] = useState(false);
  const [fresh, setFresh] = useState(false);
  const covered = Boolean(chat) && !wide;
  const load = useCallback(async () => {
    const [box, groups, peek] = await Promise.all([getBox(), getGroups(), peekFire()]);
    setLost(!box && !groups && !peek);
    setAll((was) => { const next = { box: box ?? was?.box ?? null, rooms: groups?.rooms ?? was?.rooms ?? [], news: groups?.news ?? was?.news ?? null, peek: peek ?? was?.peek ?? null }; lastSeen.set(me, "list", next); return next; });
  }, [me]);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined, stop = false;
    const go2 = async () => { clearTimeout(t); if (!document.hidden) await load(); if (!stop) t = setTimeout(go2, covered ? 24_000 : 8000); };
    // Coming back from a chat, what was read in it is read here too.
    void go2();
    const wake = () => { if (!document.hidden) void go2(); };
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", wake); };
  }, [load, covered, off]);
  const shown = chat || (wide ? "fire" : "");
  const elsewhere = useMemo(() => (all?.news && !all.news.muted && shown !== NEWS ? all.news.fresh : 0) + (off || all?.box?.gate !== "in" ? 0 : (all.box.chats).reduce((n, c) => n + (c.muted || shown === `@${c.u}` ? 0 : c.fresh), 0) + all.rooms.reduce((n, r) => n + (r.muted || shown === `g:${r.id}` ? 0 : r.fresh), 0)), [all, shown, off]);
  const top: Top = { back, n: elsewhere, wide, help: onHelp };
  const pane = (c: string) => {
    if (c === "fire") return <Fire {...fire} top={top} gone={back} moved={() => undefined} pin={null} />;
    // Everybody can read the updates, whether or not they've been through the age check.
    if (c === NEWS) return <Fire key={c} {...fire} chat={groupChat(NEWS)} back={null} onSeen={nothing} top={top} moved={() => void load()} gone={back} pin={pin(c)} />;
    const box = all?.box;
    const bare = <header className="ltbar">{!wide && <button type="button" className="ltback" aria-label="Back to messages" onClick={back}><Icon d="M14 6l-6 6 6 6" /></button>}</header>;
    if (!box) return <div className="lt">{bare}{lost ? <div className="ltwait"><p>Couldn't fetch your messages. Try again in a moment.</p><button className="b sec" onClick={() => void load()}>Try again</button></div> : <p className="soft ltwait" role="status">Fetching the mail.</p>}</div>;
    if (box.gate === "new") return <><div className="ltover">{bare}</div><AgeGate done={load} /></>;
    if (box.gate === "no") return <><div className="ltover">{bare}</div><Shut title="Private messages are for 18 and up" text="So they're not open to you, and neither are groups. The campfire and everything else on the site is still yours." foot="Think that's a mistake? Tell Brent in Help and he can sort it out." act="Open Help" run={() => go("help")} /></>;
    if (off) return <><div className="ltover">{bare}</div><Shut title="Messages are off" text="You switched them off. Nobody can write to you, and you can't write to them, till they're back on." act="Turn messages on" run={turnOn} /></>;
    if (c === "gate") return null;
    if (c.startsWith("g:")) return <Fire key={c} {...fire} chat={groupChat(c.slice(2))} back={null} onSeen={nothing} top={top} moved={() => void load()} gone={() => { say("You're not in that group any more."); back(); void load(); }} pin={pin(c)} />;
    return <Talk key={c} {...talk} u={c.slice(1)} top={top} back={() => { back(); void load(); }} moved={() => void load()} pin={pin(c)} />;
  };
  useSpot(shown === "fire" ? "letters.fire" : shown === NEWS ? "letters.news" : shown.startsWith("g:") ? "letters.group" : "letters");
  const room = (c: string) => (c === "fire" ? "fire" : c.startsWith("g:") || c === NEWS ? "rooms" : "letters");
  const style = (c: string) => (c === NEWS ? " ltnews" : "");
  const passed = chat === "gate" && all?.box && all.box.gate === "in" && !off;
  useEffect(() => { if (passed) back(); }, [passed, back]);
  return (
    <div className={`ltpanes${wide ? " roomy" : ""}`} data-open={covered}>
      <div className="ltside" inert={covered}>
        <Bar app="letters" title="Messages" onHome={onHome} onBack={onBack} onHelp={onHelp} />
        <List all={all} pins={pins} say={say} off={off} lost={lost} seen={seen} at={shown} open={open} go={go} again={() => void load()} turnOn={turnOn} start={() => setFresh(true)} />
      </div>
      {shown && <section key={shown} className={`ltpane${style(shown)}${how === "in" && !wide ? " ltin" : how === "swap" || (wide && how) ? " ltswap" : ""}`} data-app={room(shown)}>{pane(shown)}</section>}
      {off2 && !wide && <section key={`${off2} out`} className={`ltpane ltout${style(off2)}`} data-app={room(off2)} inert aria-hidden="true" onAnimationEnd={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) setOff2(""); }}><Ghost c={off2} all={all} me={me} /></section>}
      {fresh && <NewChat all={all?.box?.chats ?? []} close={() => setFresh(false)} open={(u) => { setFresh(false); open(`@${u}`); }} made={(id, line) => { setFresh(false); if (line) say(line); void load(); open(`g:${id}`); }} />}
    </div>
  );
}
const nothing = () => undefined;
/** What slides away: the name and the colours, without starting the whole chat up again just to throw it out. */
function Ghost({ c, all }: { c: string; all: All | undefined; me: string }) {
  const r = all?.rooms.find((x) => `g:${x.id}` === c);
  const p = all?.box?.chats.find((x) => `@${x.u}` === c);
  return <div className="lt"><header className="ltbar"><span className="ltback"><Icon d="M14 6l-6 6 6 6" /></span><span className="ltwho">{r ? <RoomFace faces={r.faces} /> : p ? <span className="ltface"><Face u={p.u} face={p.face} mini={p.mini} /></span> : c === NEWS ? <NewsFace /> : <span className="ltface ltfire"><img src="/icons/fire.webp" alt="" /></span>}<span><b>{r ? roomTitle(r.name, r.faces.map((f) => f.name)) : p?.name ?? (c === NEWS ? "Updates" : "Campfire")}</b></span></span></header></div>;
}

const when = (iso: string) => { const d = new Date(iso), days = (Date.now() - d.getTime()) / 864e5; return d.toDateString() === new Date().toDateString() ? clock(iso) : new Intl.DateTimeFormat(document.documentElement.lang || "en", days < 6 ? { weekday: "short" } : { month: "short", day: "numeric" }).format(d); };
const SORT: Record<string, string> = { photo: "Sent a picture", photos: "Sent some pictures", file: "Sent a file", voice: "Sent a voice message", sticker: "Sent a sticker", gif: "Sent a GIF", poll: "Started a poll" };
const Muted = () => <Icon d="M5 9.500v5h3l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5" />;
const End = ({ at, fresh, muted }: { at: string; fresh: number; muted: boolean }) => <span className="ltend"><time translate="no" dateTime={at}>{when(at)}</time>{fresh > 0 ? <i className={muted ? "hushed" : undefined}>{fresh > 99 ? "99+" : fresh}</i> : muted ? <Muted /> : null}</span>;
export const NewsFace = () => <span className="ltface ltmega"><img src="/icons/news.webp" alt="" /></span>;
/** What was said last, in a few words. */
const palSaid = (c: Pal) => { const l = c.last; return !l ? null : c.way === "barred" ? "You've blocked them" : l.gone ? "Taken back" : l.extra ? inBrief(l.extra, l.mine) : <>{l.mine && <em>You: </em>}{l.body ? <span translate="no">{l.body}</span> : <span>{SORT[l.what ?? ""] ?? ""}</span>}</>; };
const roomSaid = (r: RoomCard) => { const l = r.last; return !l ? "A new group" : l.did ? <DidLine s={{ did: l.did, mine: l.mine, from: { name: l.name } as Said["from"] }} /> : l.gone ? "Taken back" : <><em translate={l.mine ? undefined : "no"}>{l.mine ? tr("You") : l.name}: </em>{l.body ? <span translate="no">{l.body}</span> : <span>{SORT[l.what ?? ""] ?? ""}</span>}</>; };
const newsSaid = (n: NewsCard) => (n.last ? (n.last.body ? <span translate="no">{headline(n.last.body)[0] || n.last.body}</span> : SORT[n.last.what ?? ""] ?? "") : "What's new on the site, from Brent");
function List({ all, pins, say, off, lost, seen, at, open, go, again, turnOn, start }: { all: All | undefined; pins: Pins; say(line: string): void; off: boolean; lost: boolean; seen: number; /** The one that's open beside it. */ at: string; open(c: string): void; go(p: string): void; again(): void; turnOn(): void; start(): void }) {
  const box = all?.box;
  const peek = all?.peek;
  const chats = box?.gate === "in" && !off ? box.chats : [];
  const quiet = chats.filter((c) => !c.last && c.way === "ready");
  const waits = chats.filter((c) => !c.last && c.way === "wait");
  const groups = off ? [] : all?.rooms ?? [], news = all?.news;
  const can = new Map<string, Shown>([
    ...(news ? [[NEWS, { key: NEWS, name: "Updates", said: tr("Updates"), face: <NewsFace />, fresh: news.fresh, muted: news.muted, peek: newsSaid(news) }]] as [string, Shown][] : []),
    ...chats.map((c): [string, Shown] => [`@${c.u}`, { key: `@${c.u}`, name: <span translate="no">{c.name}</span>, said: c.name, face: <span className={`ltface${c.on ? " on" : ""}`}><Face u={c.u} face={c.face} mini={c.mini} /></span>, fresh: c.fresh, muted: c.muted, peek: palSaid(c) }]),
    ...groups.map((r): [string, Shown] => { const name = roomTitle(r.name, r.faces.map((f) => f.name)); return [`g:${r.id}`, { key: `g:${r.id}`, name: <span translate="no">{name}</span>, said: name, face: <RoomFace faces={r.faces} />, fresh: r.fresh, muted: r.muted, peek: roomSaid(r) }]; }),
  ]);
  const top = pins.keys.flatMap((k) => can.get(k) ?? []);
  const up = new Set(top.map((c) => c.key));
  const rows = [...chats.flatMap((c) => (c.last && !up.has(`@${c.u}`) ? [{ at: c.last.at, key: `@${c.u}`, c, r: null }] : [])), ...groups.filter((r) => !up.has(`g:${r.id}`)).map((r) => ({ at: r.last?.at ?? r.at, key: `g:${r.id}`, c: null, r })), ...(news && !up.has(NEWS) ? [{ at: news.last?.at ?? "", key: NEWS, c: null, r: null }] : [])].sort((a, b) => b.at.localeCompare(a.at));
  /** The one whose menu's open, and whether they're putting the top in order. */
  const [held, setHeld] = useState("");
  const [sort, setSort] = useState(false);
  const box2 = useHeld(setHeld);
  const now = can.get(held);
  const mute = async (c: Shown) => { setHeld(""); const on = !c.muted; const r = c.key.startsWith("@") ? await onLetters({ do: "mute", who: c.key.slice(1), on }) : await onGroup({ do: "mute", room: c.key === NEWS ? NEWS : c.key.slice(2), on }); say(!r.ok ? "That didn't go through. Try again in a moment." : on ? "Muted. Your phone won't ring for this one." : "Your phone will ring for this one again."); again(); };
  return (
    <div className="ltlist" ref={box2}>
      <CampCard peek={peek} fresh={Boolean(peek && peek.said > seen)} on={at === "fire"} open={() => open("fire")} />
      {top.length > 0 && <PinGrid all={top} at={at} open={open} edit={() => setSort(true)} />}
      {!all && <ul className="ltchats" aria-hidden="true">{[0, 1, 2].map((i) => <li key={i} className="ltsoon"><i /><b /></li>)}</ul>}
      {all && !box && lost && <div className="ltwait"><p>Couldn't fetch your messages. Try again in a moment.</p><button className="b sec" onClick={again}>Try again</button></div>}
      {box?.gate === "new" && <button type="button" className="ltgatecard" onClick={() => open("gate")}><img src="/icons/letters-open.webp" alt="" /><span><b>Private messages and groups</b><small>For friends who are 18 and up. One quick question and you're in.</small><em>Turn them on</em></span></button>}
      {box?.gate === "no" && <p className="soft ltnote">Private messages and groups are for 18 and up. The campfire's open to everybody.</p>}
      {box?.gate === "in" && off && <div className="ltgatecard"><img src="/icons/letters.webp" alt="" /><span><b>Private messages are off</b><small>Nobody can write to you, and groups are put away till they're back on.</small><button type="button" className="b sec" onClick={turnOn}>Turn them on</button></span></div>}
      {/* The updates are in with the rest of them, if they've been taken off the top. */}
      {(box?.gate !== "in" || off) && news && !up.has(NEWS) && <ul className="ltchats ltalone"><li><NewsRow n={news} on={at === NEWS} open={() => open(NEWS)} /></li></ul>}
      {box?.gate === "in" && !off && <>
        <section><h3>{rows.length || top.length > 1 || !quiet.length ? "Say hello" : "Who's first?"}</h3><ul className="ltrail"><li><button type="button" onClick={start}><span className="ltface ltnewone"><Icon d="M12 5v14M5 12h14" /></span><small>New</small></button></li>{quiet.filter((c) => !up.has(`@${c.u}`)).map((c) => <li key={c.u}><button type="button" data-chat={`@${c.u}`} onClick={() => open(`@${c.u}`)}><span className={`ltface${c.on ? " on" : ""}`}><Face u={c.u} face={c.face} mini={c.mini} /></span><small translate="no">{c.name}</small></button></li>)}</ul></section>
        {rows.length > 0 && <ul className="ltchats">{rows.map((x) => <li key={x.key}>{x.c ? <PalRow c={x.c} on={at === x.key} open={() => open(x.key)} /> : x.r ? <RoomRow r={x.r} on={at === x.key} open={() => open(x.key)} /> : <NewsRow n={news!} on={at === NEWS} open={() => open(NEWS)} />}</li>)}</ul>}
        {!chats.length && <div className="ltgatecard"><img src="/icons/squad.webp" alt="" /><span><b>No friends to write to yet</b><small>Private messages are between friends. Add somebody from Folks, and once they've said yes you can write to each other here.</small><button type="button" className="b sec" onClick={() => go("folks")}>Open Folks</button></span></div>}
        {waits.length > 0 && <section><h3>Haven't turned messages on yet</h3><ul className="ltchats faint">{waits.map((c) => <li key={c.u}><button type="button" aria-current={at === `@${c.u}` || undefined} onClick={() => open(`@${c.u}`)}><span className="ltface"><Face u={c.u} face={c.face} mini={c.mini} /></span><span className="ltmid"><b translate="no">{c.name}</b><small>Tap to let them know you'd like to talk</small></span></button></li>)}</ul></section>}
      </>}
      {now && <Drawer title={now.said} close={() => setHeld("")} className="lmdrawer ltheld"><div className="ltdeeds">
        <button type="button" onClick={() => { setHeld(""); void pins.flip(now.key).then(say); }}>{pins.has(now.key) ? "Unpin from the top" : "Pin to the top"}</button>
        {pins.keys.length > 0 && <button type="button" onClick={() => { setHeld(""); setSort(true); }}>Choose who's up here</button>}
        <button type="button" onClick={() => void mute(now)}>{now.muted ? "Unmute" : "Mute"}</button>
        {now.key.startsWith("@") && <button type="button" onClick={() => go(now.key)}>Their page</button>}
      </div></Drawer>}
      {sort && <PinSheet keys={pins.keys} all={[...can.values()]} save={pins.set} close={() => setSort(false)} />}
    </div>
  );
}
/** The way to the campfire: always first, always lit, and open to everybody. */
function CampCard({ peek, fresh, on, open }: { peek: Peek | null | undefined; fresh: boolean; on: boolean; open(): void }) {
  const faces: Someone[] = peek?.here.faces ?? [];
  const n = peek?.here.n ?? 0;
  return (
    <button type="button" className={`ltcamp${fresh ? " new" : ""}`} aria-current={on || undefined} onClick={open}>
      <i className="ltsparks" aria-hidden="true"><u /><u /><u /><u /><u /></i>
      <span className="ltflame"><img src="/icons/fire.webp" alt="" />{fresh && <u className="ltdot" role="img" aria-label="Something new" />}</span>
      <span className="ltmid"><b>Campfire</b><small>{peek?.last ? <><em translate="no">{peek.last.name}: </em>{peek.last.body ? <span translate="no">{peek.last.body}</span> : <span>{SORT[peek.last.what] ?? "Said something"}</span>}</> : "The whole squad, round one fire"}</small></span>
      <span className="ltround">{faces.length > 0 && <span className="cfstack">{faces.slice(0, 3).map((f) => <Face key={f.u} u={f.u} face={f.face} mini={f.mini} />)}</span>}<small>{n > 1 ? `${n} here` : "Open to all"}</small></span>
    </button>
  );
}
function PalRow({ c, on, open }: { c: Pal; on: boolean; open(): void }) {
  const l = c.last!;
  return (
    <button type="button" data-chat={`@${c.u}`} className={c.fresh && !on ? "new" : ""} aria-current={on || undefined} onClick={open}>
      <span className={`ltface${c.on ? " on" : ""}`}><Face u={c.u} face={c.face} mini={c.mini} /></span>
      <span className="ltmid"><b className={plate(c.ink, c.mini)} translate="no">{c.name}</b><small>{palSaid(c)}</small></span>
      <End at={l.at} fresh={on ? 0 : c.fresh} muted={c.muted} />
    </button>
  );
}
function RoomRow({ r, on, open }: { r: RoomCard; on: boolean; open(): void }) {
  const l = r.last;
  return (
    <button type="button" data-chat={`g:${r.id}`} className={`ltgroup${r.fresh && !on ? " new" : ""}`} aria-current={on || undefined} onClick={open}>
      <RoomFace faces={r.faces} />
      <span className="ltmid"><b translate="no">{roomTitle(r.name, r.faces.map((f) => f.name))}</b><small>{roomSaid(r)}</small></span>
      <End at={l?.at ?? r.at} fresh={on ? 0 : r.fresh} muted={r.muted} />
    </button>
  );
}
/** The updates, for somebody who's taken them off the top. */
function NewsRow({ n, on, open }: { n: NewsCard; on: boolean; open(): void }) {
  return (
    <button type="button" data-chat={NEWS} className={`ltmegarow${n.fresh && !on ? " new" : ""}`} aria-current={on || undefined} onClick={open}>
      <NewsFace />
      <span className="ltmid"><b>Updates</b><small>{newsSaid(n)}</small></span>
      {n.last && <End at={n.last.at} fresh={on ? 0 : n.fresh} muted={n.muted} />}
    </button>
  );
}
