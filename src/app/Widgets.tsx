import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { claimFor, type Act, type Bag, type waiting } from "../lib/home/bag";
import type { Widget } from "../lib/home/settings";
import type { Home } from "../lib/home/shape";
import type { Happening, Now } from "../lib/home/town.server";
import { dayOf } from "../lib/home/bag";
import { item, owns, toGet, type Stats } from "../lib/home/goods";
import { priceOf } from "../lib/home/shop";
import type { Pulse } from "../lib/squad/contract";
import { near } from "./Calendar";
import { Face, MiniPic, num } from "./bits";
import { MoonNow, phaseNow } from "./Stars";
import { MOON, pick } from "./voice";
import { Art } from "./wares";

const Card = ({ art, b, t, onOpen, k, name, children }: { art: ReactNode; b: ReactNode; t: ReactNode; k?: string; name: string; onOpen(): void; children?: ReactNode }) => (
  <div className={`today w-${name}`}><button className="open" onClick={onOpen}><span className="art">{art}</span><span className="txt"><b>{b}</b><span>{t}</span></span>{k && <em>{k}</em>}</button>{children}</div>
);
type Props = { on: Widget[]; home: Extract<Home, { state: "in" }>; now: Now | null; pulse: Pulse | null; bag: Bag | null; left: ReturnType<typeof waiting> | null; stats: Stats; act(a: Act, line: string): Promise<void>; go(p: string): void; club(): void };
/** The cards above the icons. Swipe through the ones you've switched on. */
export function Widgets({ on, home, now, pulse, bag, left, stats, act, go, club }: Props) {
  const s = home.standing;
  const next: Happening | undefined = now?.next[0];
  const live = pulse?.live;
  const room = now?.rooms[0];
  const cards: Record<Widget, ReactNode> = {
    today: bag && left && <Today key="today" bag={bag} left={left} mini={home.look.mini} name={home.profile.callName} until={pulse?.drop?.until} act={act} open={club} />,
    fire: now?.last && <Card key="fire" name="fire" art={<img src="/icons/fire.webp" alt="" />} b={<span translate="no">{now.last.name}</span>} t={<span translate={/^(Started a poll|Sent a photo|Sent a sticker)$/.test(now.last.body) ? undefined : "no"}>{now.last.body}</span>} onOpen={() => go("fire")} />,
    next: next && <Card key="next" name="next" art={next.kind === "birthday" ? <Face u={next.u!} face={next.face} mini={next.mini} /> : <img src="/icons/calendar.webp" alt="" />} b={<span translate="no">{next.title}</span>} t={next.kind === "birthday" ? <><span translate="no">{near(next)}</span>, <span>birthday</span></> : <span translate="no">{near(next)}</span>} onOpen={() => go("calendar")} />,
    rank: <Card key="rank" name="rank" art={<img src="/icons/board.webp" alt="" />} b={s ? <>Number <span translate="no">{num(s.squadRank)}</span></> : "Not on the board yet"} t={s ? <><span translate="no">{num(s.points)}</span> Moon Points</> : "Say hi in a LIVE to start"} onOpen={() => go("board")} />,
    live: <Card key="live" name="live" art={<img src="/icons/live.webp" alt="" className={live || room ? undefined : "off"} />} b={live ? "Brent is LIVE" : room ? <><span translate="no">{room.name}</span> is LIVE</> : "Nobody's on the air"} t={live ? <><span translate="no">{num(live.viewers)}</span> watching</> : room ? <><span translate="no">{num(room.viewers)}</span> watching</> : "See what happened last time"} onOpen={() => go("live")} />,
    stars: <Card key="stars" name="stars" art={<MoonNow size={48} />} b={phaseNow().name} t={home.stars ? <>{home.stars.sun}, {phaseNow().lit}% lit</> : "Add your birthday for your stars"} onOpen={() => go("stars")} />,
    goal: bag && <Goal key="goal" id={home.settings.goal} home={home} bag={bag} stats={stats} go={go} />,
  };
  const shown = on.map((w) => cards[w]).filter(Boolean);
  const row = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  // Cards arrive as they load. Until somebody swipes, the first one stays in front.
  useLayoutEffect(() => { if (!touched.current && row.current) row.current.scrollLeft = 0; });
  return shown.length ? <div ref={row} onPointerDown={() => { touched.current = true; }} className={`widgets${shown.length > 1 ? " many" : ""}`} aria-label="Widgets">{shown}</div> : null;
}

/** What they're saving up for, filling up. Once there's enough it says so, and one tap opens the Store right at it. */
function Goal({ id, home, bag, stats, go }: Pick<Props, "home" | "stats" | "go"> & { id: string; bag: Bag }) {
  const g = item(id);
  const seen = stats.owner ? { ...stats, owner: false } : stats;
  if (!g || owns(id, seen)) return <Card name="goal" art={<img src="/icons/store.webp" alt="" />} b="Saving up for something?" t="Tap the ribbon on it in the Store" onOpen={() => go("store")} />;
  const cost = priceOf(g, dayOf(Date.now()), seen, bag.picked);
  const w = toGet(g, seen);
  const done = cost === undefined ? w.done : Math.min(1, bag.dust / cost);
  return (
    <div className={`today w-goal${done >= 1 ? " there" : ""}`}><button className="open" onClick={() => go(`store:${id}`)}>
      <span className="art"><Art g={g} who={{ look: home.look, name: home.profile.callName, username: home.username, face: home.face }} /></span>
      <span className="txt"><b>{g.name}</b><i className="mkway"><u style={{ width: `${Math.max(4, done * 100)}%` }} /></i><span>{cost === undefined ? w.how : done >= 1 ? "You've got enough" : `${num(bag.dust)} of ${num(cost)}`}</span></span>
    </button></div>
  );
}
/** The best thing to do right now. */
function Today({ bag, left, mini, name, until, act, open }: { bag: Bag; left: ReturnType<typeof waiting>; mini: Props["home"]["look"]["mini"]; name: string; until?: number; act(a: Act, line: string): Promise<void>; open(): void }) {
  const [busy, setBusy] = useState(false);
  const hello = <>{hour()}, <span translate="no">{name}</span></>;
  const next: { b: ReactNode; t: ReactNode; k: string; a?: Act; line?: string } = left.drop ? { b: "Egg drop", t: `Closes in ${Math.max(1, Math.round(((until ?? 0) - Date.now()) / 60_000))} minutes`, k: "Grab it", a: { do: "drop" }, line: "Got one, partner. Don't sit on it." }
    : left.daily ? { b: hello, t: `${claimFor(bag, Date.now())} Moon Dust waiting`, k: "Claim", a: { do: "daily" }, line: pick("claim", MOON.claim) }
    : left.live ? { b: "You were there", t: "An egg for turning up", k: "Claim", a: { do: "live" }, line: "Attendance noted, partner. In egg form." }
    : left.moons ? { b: left.moons === 1 ? "You've got a Moon Egg" : `You've got ${left.moons} Moon Eggs`, t: "It's humming", k: "Hatch" }
    : left.eggs ? { b: left.eggs === 1 ? "You've got an egg" : `You've got ${left.eggs} eggs`, t: "Something's moving in there", k: "Hatch" }
    : left.tracks ? { b: "Tracks in the yard", t: "Something came through last night", k: "Look" }
    : { b: hello, t: `Day ${bag.streak} in a row. All caught up`, k: "Moon Club" };
  return (
    <div className="today w-today">
      <MiniPic mini={mini} />
      <div><b>{next.b}</b><span>{next.t}</span></div>
      <button className="b pri" disabled={busy} onClick={async () => { if (!next.a) return open(); setBusy(true); await act(next.a, next.line!); setBusy(false); }}>{next.k}</button>
      <small className="has" aria-label={`${bag.dust} Moon Dust, ${bag.eggs} eggs`}><img src="/icons/dust.webp" alt="" />{num(bag.dust)}<img src="/icons/egg.webp" alt="" />{num(bag.eggs)}</small>
    </div>
  );
}
export const hour = (h = new Date().getHours()) => (h < 5 ? "Up late" : h < 12 ? "Mornin'" : h < 17 ? "Afternoon" : "Evenin'");
