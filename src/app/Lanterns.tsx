import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { LAMPS, lampFor, nextLamp, type Friend, type Friends, type Mate, type Tie } from "../lib/home/friends";
import type { Mini } from "../lib/home/shape";
import { getFriends, onFriends, onPage } from "./api";
import { Face, Fold, Icon, MiniPic, plate } from "./bits";
import { tr } from "./lang";
import { calm, Drawer } from "./Marks";
import { buzz, note } from "./sound";
import { writeTo } from "./writeto";

export const LAMP = "M9 7.500h6M8 7.500l1.500-3h5l1.500 3M7 20.500h10M8.500 7.500C6.500 10 6.500 14.500 8.500 17.500h7c2-3 2-7.500 0-10M8.500 17.500L7 20.500M15.500 17.500l1.500 3M12 15c1.400-1 1.700-2.500 0-4.500-1.700 2-1.400 3.500 0 4.500z";
type Say = (line: string) => void;

// ---- one copy of the list, however many places are showing it ----
let kept: Friends | null = null;
const ears = new Set<() => void>();
export async function freshFriends(): Promise<Friends | null> { const f = await getFriends(); if (f) { kept = f; ears.forEach((e) => e()); } return f; }
/** Their friends. Undefined while it's on its way, null if it couldn't be fetched. */
export function useFriends(want = true): Friends | null | undefined {
  const [, again] = useState(0);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (!want) return;
    const e = () => again((n) => n + 1);
    ears.add(e);
    void freshFriends().then((f) => setLost(!f && !kept));
    return () => { ears.delete(e); };
  }, [want]);
  return kept ?? (lost ? null : undefined);
}
const WHY: Record<string, string> = { closed: "They're not taking friend requests right now.", "slow down": "That's a lot of asking for one day, partner. Try again tomorrow.", enough: "There's no more room on the rope, partner.", nobody: "That didn't go through. They may have taken it back.", blocked: "You've blocked them. Unblock them first.", owner: "Brent runs the place, so he can't be blocked. If something's wrong, tell him in Help." };
const why = (e?: string) => WHY[e ?? ""] ?? "That didn't stick. Try again in a moment.";
/** Asks, and says how it went. */
export async function askFriend(u: string, name: string): Promise<{ line: string; tie?: Tie }> {
  const r = await onFriends({ do: "ask", who: u });
  if (!r.ok) return { line: why(r.error) };
  buzz(12);
  void freshFriends();
  return r.tie === "friends" ? { line: `You and ${name} are friends.`, tie: "friends" } : { line: `Asked ${name}. The lantern lights when they say yes.`, tie: "asked" };
}

// ---- a lantern ----
/** One lantern with somebody looking out of it. Bright when they're here, low when they're not, and dark until it's been lit. */
export function Lantern({ m, days, lit = true, on = false, sway = 0 }: { m: Mate; days: number; lit?: boolean; on?: boolean; /** So they don't all swing together. */ sway?: number }) {
  return (
    <span className={`lamp${lit ? " lit" : ""}${on ? " on" : ""} t-${lampFor(days).id}`} style={{ "--glow": m.mini.glow, "--sw": `${-(sway * 1.37) % 5}s` } as CSSProperties}>
      <i className="lmglow" /><i className="lmflame" />
      <span className="lmface"><Face u={m.u} face={m.face} mini={{ ...m.mini, perch: undefined }} /></span>
      <img src={`/lamps/${lampFor(days).id}.webp`} alt="" width={320} height={522} draggable={false} />
      {on && <><i className="lmmoth" /><i className="lmmoth two" /></>}
    </span>
  );
}
const daysOf = (n: number) => (!n ? "Just lit" : n === 1 ? "1 day together" : `${n} days together`);

/** The moment it's lit. Both of them get to see it: one when they say yes, the other the next time they look. */
export function LightUp({ m, mine, asked, go, close }: { m: Mate; mine: Mini; /** They're the one who asked, and it's been answered. */ asked: boolean; go(p: string): void; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    box.current?.showModal();
    const t = setTimeout(() => { setLit(true); buzz([18, 60, 30]); [523.3, 659.3, 784, 1046.5].forEach((hz, i) => setTimeout(() => note(hz, 0.9, 0.07), i * 130)); }, calm() ? 60 : 1150);
    return () => clearTimeout(t);
  }, []);
  const shut = () => box.current?.close();
  return (
    <dialog ref={box} className={`lmnight${lit ? " lit" : ""}`} aria-label={`You and ${m.name} are friends`} onClose={close}>
      <i className="lmstars" />
      {Array.from({ length: 12 }, (_, i) => <i key={i} className="lmember" style={{ "--i": i, "--x": `${((i * 37) % 86) + 7}%`, "--d": `${(i * 0.31) % 2.4}s` } as CSSProperties} />)}
      <div className="lmbig"><i className="lmspark" /><Lantern m={m} days={0} lit={lit} on={lit} /></div>
      <div className="lmpair" aria-hidden="true"><MiniPic mini={m.mini} kind="stand" px={300} /><MiniPic mini={mine} kind="stand" px={300} /></div>
      <div className="lmsay" role="status">{lit && <><h2>{asked ? `${m.name} said yes` : `You and ${m.name} are friends`}</h2><p>That's a lantern for the two of you. It gets finer with every day you do something together, and it never goes out.</p></>}</div>
      <div className="lmkeys"><button className="b pri" onClick={shut}>Hang it up</button><button className="b sec" onClick={() => { shut(); go(`@${m.u}`); }}>{`See ${m.name}'s page`}</button></div>
    </dialog>
  );
}
/** Making sure, and saying plainly what it does. */
export function BlockSheet({ u, name, done, close }: { u: string; name: string; done(line: string): void; close(): void }) {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  return (
    <Drawer title={`Block ${name}?`} close={close} className="lmdrawer">
      <ul className="lmtells"><li>They can't ask to be friends, send their Georgie, leave a note, or ring your phone.</li><li>You can't do any of that to them, either.</li><li>What they say at the campfire is folded away for you.</li><li>They're never told. You can undo it any time under Folks.</li></ul>
      {bad && <p className="trouble" role="alert">{bad}</p>}
      <div className="row2"><button className="b sec bad" disabled={busy} onClick={async () => { setBusy(true); const r = await onFriends({ do: "block", who: u }); setBusy(false); if (!r.ok) return setBad(why(r.error)); void freshFriends(); done(`${name}'s blocked.`); close(); }}>Block them</button><button className="b sec" onClick={close}>Never mind</button></div>
    </Drawer>
  );
}

/** Everything the two of you can do, from the lantern. */
export function FriendSheet({ f, say, go, close, changed }: { f: Friend; say: Say; go(p: string): void; close(): void; changed(): void }) {
  const [sure, setSure] = useState(false);
  const [block, setBlock] = useState(false);
  const [line, setLine] = useState("");
  const [did, setDid] = useState<string[]>([]);
  const next = nextLamp(f.days);
  const now = lampFor(f.days);
  const act = async (what: "visit" | "splash" | "five", good: string, bad: Record<string, string>) => {
    setLine("");
    const r = await onPage({ do: what, who: f.u });
    if (!r.ok) return setLine(bad[r.error ?? ""] ?? why("x"));
    buzz(12); note(784, 0.4, 0.06);
    setDid((d) => [...d, what]);
    setLine(good);
    void freshFriends();
    return undefined;
  };
  if (block) return <BlockSheet u={f.u} name={f.name} done={(l) => { say(l); changed(); close(); }} close={() => setBlock(false)} />;
  return (
    <Drawer title={f.name} close={close} className="lmdrawer lmfriend">
      <div className="lmtop">
        <Lantern m={f} days={f.days} on={f.on} />
        <div>
          <p className={f.on ? "lmon" : "soft"}>{f.on ? "On the site now" : f.over === "here" ? "Their Georgie's at your place" : f.over === "there" ? "Your Georgie's at their place" : "Not on right now"}</p>
          <b>{daysOf(f.days)}</b>
          <small>{`Friends since ${new Date(f.since).toLocaleDateString(document.documentElement.lang || [], { month: "long", day: "numeric", year: "numeric" })}`}</small>
          <div className="lmrow" aria-hidden="true">{LAMPS.map((l) => <img key={l.id} src={`/lamps/${l.id}.webp`} alt="" className={f.days >= l.days ? "got" : ""} />)}</div>
          <div className="lmbar" role="img" aria-label={next ? `${next.days - f.days} more days to the next lantern` : "The finest lantern there is"}><i style={{ width: `${next ? ((f.days - now.days) / (next.days - now.days)) * 100 : 100}%` }} /></div>
          <small>{next ? (next.days - f.days === 1 ? `1 more day to the ${tr(next.name)} lantern` : `${next.days - f.days} more days to the ${tr(next.name)} lantern`) : "That's the finest lantern there is"}</small>
        </div>
      </div>
      <p className="fine">{f.today || did.length ? "Today's counted. Anything else is just for fun." : "Do one thing together and today counts."}</p>
      <div className="lmacts">
        <button onClick={() => { close(); go(`@${f.u}`); }}><MiniPic mini={f.mini} px={176} /><span>Their page</span></button>
        <button onClick={() => { close(); writeTo(f.u, go); }}><img src="/icons/letters.webp" alt="" /><span>Message</span></button>
        <button disabled={f.over === "there" || did.includes("visit")} onClick={() => void act("visit", "He's on his way over.", { already: "Your Georgie's already out for the day.", nobody: "He couldn't get there. Try again in a moment." })}><img src="/icons/play.webp" alt="" /><span>Send Georgie</span></button>
        <button disabled={did.includes("splash")} onClick={() => void act("splash", "Watered. Their garden will thank you.", { locked: "They haven't started a garden yet.", already: "You've watered this one today. It'll keep till tomorrow.", nothing: "That's enough watering for one day, partner. Your arm'll drop off." })}><img src="/icons/garden.webp" alt="" /><span>Water garden</span></button>
        <button disabled={did.includes("five")} onClick={() => void act("five", "High five given.", {})}><img src="/marks/wink.webp" alt="" /><span>High five</span></button>
      </div>
      {line && <p className="lmline" role="status">{line}</p>}
      <div className="lmless">
        <button onClick={async () => { if (!sure) return setSure(true); const r = await onFriends({ do: "end", who: f.u }); if (!r.ok) return setLine(why(r.error)); say("The lantern's down. They won't be told."); changed(); close(); }}>{sure ? "Take the lantern down?" : "Stop being friends"}</button>
        <button onClick={() => setBlock(true)}>Block</button>
      </div>
    </Drawer>
  );
}

/** On somebody's page: how the two of you stand, and the one thing to do about it. */
export function TieBar({ u, name, tie, mine, owner, say, go, changed }: { u: string; name: string; tie: Tie; mine: Mini; /** It's Brent's page, and he can't be blocked. */ owner: boolean; say: Say; go(p: string): void; changed(): void }) {
  const all = useFriends(tie === "friends" || tie === "asking");
  const [open, setOpen] = useState(false);
  const [block, setBlock] = useState(false);
  const [glow, setGlow] = useState<Mate | null>(null);
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);
  const f = all?.friends.find((x) => x.u === u);
  const who = all?.asks.find((x) => x.u === u);
  const run = async (b: { do: string }, line: string) => { setBusy(true); setBad(""); const r = await onFriends({ ...b, who: u }); setBusy(false); if (!r.ok) { setBad(why(r.error)); return false; } if (line) say(line); void freshFriends(); changed(); return true; };
  if (tie === "me") return null;
  const small = !owner && tie !== "blocked" && tie !== "friends" && <button className="lmtiny" onClick={() => setBlock(true)}>Block</button>;
  return (
    <div className={`lmtie is-${tie}`}>
      {tie === "none" && <><button className="b sec" disabled={busy} onClick={async () => { setBusy(true); setBad(""); const r = await askFriend(u, name); setBusy(false); if (!r.tie) return setBad(r.line); say(r.line); changed(); }}><Icon d={LAMP} /><span>Add friend</span></button>{small}</>}
      {tie === "asked" && <><p><Icon d={LAMP} /><span>{`Waiting for ${name} to say yes`}</span></p><button className="lmtiny" disabled={busy} onClick={() => void run({ do: "pull" }, "")}>Take it back</button></>}
      {tie === "asking" && <><p><Icon d={LAMP} /><span>{`${name} wants to be friends`}</span></p><button className="b pri" disabled={busy || !who} onClick={async () => { const w = who!; setBusy(true); const r = await onFriends({ do: "yes", who: u }); setBusy(false); if (!r.ok) return setBad(why(r.error)); setGlow(w); }}>Light the lantern</button><button className="lmtiny" disabled={busy} onClick={() => void run({ do: "no" }, "")}>Not now</button>{small}</>}
      {tie === "friends" && <button className="lmgot" disabled={!f} onClick={() => setOpen(true)}>{f ? <Lantern m={f} days={f.days} on={f.on} /> : <span className="lamp" />}<span><b>Friends</b><small>{f ? daysOf(f.days) : "One moment"}</small></span><Icon d="M9 5l7 7-7 7" /></button>}
      {tie === "friends" && <button className="ltshort" aria-label={`Message ${name}`} onClick={() => writeTo(u, go)}><img src="/icons/letters.webp" alt="" /></button>}
      {tie === "closed" && <><p className="soft">{`${name} isn't taking friend requests right now.`}</p>{small}</>}
      {tie === "blocked" && <><p>{`You've blocked ${name}.`}</p><button className="b sec" disabled={busy} onClick={() => void run({ do: "unblock" }, `${name}'s unblocked.`)}>Unblock</button></>}
      {bad && <p className="trouble" role="alert">{bad}</p>}
      {open && f && <FriendSheet f={f} say={say} go={go} close={() => setOpen(false)} changed={() => { void freshFriends(); changed(); }} />}
      {block && <BlockSheet u={u} name={name} done={(l) => { say(l); changed(); }} close={() => setBlock(false)} />}
      {glow && <LightUp m={glow} mine={mine} asked={false} go={go} close={() => { setGlow(null); void freshFriends(); changed(); }} />}
    </div>
  );
}

const FIRST = 9;
/** The rope of lanterns at the top of Folks. Only ever theirs to see. */
export function LanternYard({ mine, me, news, say, go, blocked }: { mine: Mini; me: string; /** Said yes since they last looked. */ news: Pick<Mate, "u">[]; say: Say; go(p: string): void; /** The people they've blocked have changed. */ blocked(): void }) {
  const all = useFriends();
  const [every, setEvery] = useState(false);
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState("");
  const [line, setLine] = useState("");
  const [glow, setGlow] = useState<{ m: Mate; asked: boolean }[]>([]);
  const shown = useRef(false);
  // Whoever's said yes since: it's lit in front of them, one after another.
  useEffect(() => { if (shown.current || !all || !news.length) return; shown.current = true; const lit = news.flatMap((n) => all.friends.find((f) => f.u === n.u) ?? []); void onFriends({ do: "told" }); if (lit.length) setGlow(lit.map((m) => ({ m, asked: true }))); }, [all, news]);
  const answer = useCallback(async (m: Mate, yes: boolean) => {
    setBusy(m.u); setLine("");
    const r = await onFriends({ do: yes ? "yes" : "no", who: m.u });
    setBusy("");
    if (!r.ok) setLine(why(r.error)); else if (yes) return setGlow((g) => [...g, { m, asked: false }]);
    void freshFriends();
    return undefined;
  }, []);
  if (all === undefined) return <section className="lmyard soon" role="status" aria-label="Lighting the lanterns"><ul className="lmrope">{[0, 1, 2].map((i) => <li key={i}><span className="lamp" /></li>)}</ul></section>;
  if (!all) return <section className="lmyard"><p className="soft">Couldn't reach your friends. Try again in a moment.</p></section>;
  const row = every ? all.friends : all.friends.slice(0, FIRST);
  const on = all.friends.filter((f) => f.on).length;
  const f = all.friends.find((x) => x.u === open);
  return (
    <section className="lmyard">
      <i className="lmstars" />
      <header><h3>Your friends</h3>{all.friends.length > 0 && <small>{on === 0 ? "Nobody's on just now" : on === 1 ? "1 on now" : `${on} on now`}</small>}</header>
      {all.asks.length > 0 && <ul className="lmasks">{all.asks.map((m, i) => (
        <li key={m.u}><button className="lmwho" onClick={() => go(`@${m.u}`)}><Lantern m={m} days={0} lit={false} sway={i} /><span><b className={plate(m.ink, m.mini)} translate="no">{m.name}</b><small>Wants to be friends</small></span></button>
          <div><button className="b pri" disabled={Boolean(busy)} onClick={() => void answer(m, true)}>Light it</button><button className="lmtiny" disabled={Boolean(busy)} onClick={() => void answer(m, false)}>Not now</button></div></li>
      ))}</ul>}
      {line && <p className="lmline" role="status">{line}</p>}
      {row.length > 0 ? <ul className={`lmrope${row.length < 3 ? ` few${row.length}` : ""}`}>{row.map((x, i) => (
        <li key={x.u}><button onClick={() => setOpen(x.u)}><Lantern m={x} days={x.days} on={x.on} sway={i} /><b className={plate(x.ink, x.mini)} translate="no">{x.name}</b><small className={x.on ? "lmon" : undefined}>{x.on ? "Here now" : daysOf(x.days)}</small></button></li>
      ))}</ul> : <div className="lmnone"><Lantern m={{ u: me, name: "", mini: mine, ink: "ivory" }} days={0} lit={false} /><p><b>No lanterns up yet</b><span>Find somebody below, open their page and tap Add friend. When they say yes, there's a lantern for the two of you.</span></p></div>}
      {all.friends.length > FIRST && <button className="b sec wide-b" onClick={() => setEvery(!every)}>{every ? "Show fewer" : `See all ${all.friends.length}`}</button>}
      {all.sent.length > 0 && <Fold title="Waiting on an answer" side={String(all.sent.length)}><ul className="lmlist">{all.sent.map((m) => <li key={m.u}><button onClick={() => go(`@${m.u}`)}><Face u={m.u} face={m.face} mini={m.mini} /><b translate="no">{m.name}</b></button><button className="lmtiny" onClick={async () => { const r = await onFriends({ do: "pull", who: m.u }); if (!r.ok) setLine(why(r.error)); void freshFriends(); }}>Take it back</button></li>)}</ul></Fold>}
      {all.blocked.length > 0 && <Fold title="People you've blocked" side={String(all.blocked.length)}><ul className="lmlist">{all.blocked.map((m) => <li key={m.u}><button onClick={() => go(`@${m.u}`)}><Face u={m.u} face={m.face} mini={m.mini} /><b translate="no">{m.name}</b></button><button className="lmtiny" onClick={async () => { const r = await onFriends({ do: "unblock", who: m.u }); if (!r.ok) return setLine(why(r.error)); void freshFriends(); blocked(); }}>Unblock</button></li>)}</ul></Fold>}
      <p className="fine">Only you can see this. Nobody's told how many friends you have, or who they are.</p>
      {f && <FriendSheet key={f.u} f={f} say={say} go={go} close={() => setOpen("")} changed={() => { void freshFriends(); blocked(); }} />}
      {glow[0] && <LightUp key={glow[0].m.u} m={glow[0].m} mine={mine} asked={glow[0].asked} go={go} close={() => { setGlow((g) => g.slice(1)); void freshFriends(); }} />}
    </section>
  );
}
