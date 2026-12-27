import { useEffect, useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from "react";
import type { Category, Me, Period, Pulse } from "../lib/squad/contract";
import { ago, Figures, Icon, num, Pick } from "./bits";
import { ACTIVITIES, CHIPS, POINTS, STORIES, TIKTOK, type View } from "./content";
import { change, logOut, useBoard } from "./data";
import type { Engine } from "./engine";

type Say = Engine["say"];
type Go = (v: View) => void;
const LOGIN = "/api/discord/start";

export function Join({ invite }: { invite: string }) {
  return (
    <section>
      <p>The squad lives on Discord and hangs out on TikTok. Start with either one.</p>
      <div className="stack">
        {invite && <a className="b pri" href={invite} target="_blank" rel="noopener noreferrer">Join on Discord</a>}
        <a className={`b ${invite ? "sec" : "pri"}`} href={TIKTOK} target="_blank" rel="noopener noreferrer">Follow @fancybannock_ on TikTok</a>
      </div>
      {!invite && <p className="fine">The Discord invite is on its way. Until then, say hi on TikTok.</p>}
      <h3>What happens when you join</h3>
      <ol className="way">
        <li><b>Read the house rules</b><span>They keep it a good place to be.</span></li>
        <li><b>Set up your profile</b><span>You choose what shows and what stays hidden.</span></li>
        <li><b>Meet Tyrone</b><span>He says hello, shows you around and helps you find people.</span></li>
      </ol>
    </section>
  );
}

export function Squad({ pulse, me, go, demo }: { pulse: Pulse | null; me: Me | null; go: Go; demo(): void }) {
  const [act, setAct] = useState(ACTIVITIES[1].id);
  const live = pulse?.live;
  const week = pulse?.week;
  return (
    <section>
      <p>Those lights are the squad. No names, no faces. Those stay with members.</p>
      {live && (
        <>
          <h3>Right now</h3>
          <Figures items={[["watching", live.viewers], ["likes", live.likes], ["comments", live.comments]]} />
          <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Come watch</a>
        </>
      )}
      <h3>This week</h3>
      {week ? <Figures items={[["people on the board", week.people], ["comments", week.comments], [week.lives === 1 ? "LIVE" : "LIVEs", week.lives]]} /> : <p className="soft">The numbers land here once Tyrone checks in.</p>}
      {pulse?.updatedAt && <p className="fine">Tyrone checked in {ago(pulse.updatedAt)}.</p>}

      <h3>Moon Standings</h3>
      {me?.state === "member" ? <Standings stamp={pulse?.updatedAt ?? null} /> : me?.state === "not-member" ? (
        <p className="soft">You're logged in, but Tyrone doesn't have a finished squad profile for you yet. Finish it in Discord and the board opens up here.</p>
      ) : (
        <>
          <p className="soft">The board has names on it, so it's for members. Log in with Discord to see it, and find your own place.</p>
          <div className="stack"><a className="b sec" href={LOGIN}>Log in with Discord</a></div>
        </>
      )}
      <h3>How points work</h3>
      <dl className="facts">{POINTS.map(([what, worth]) => <div key={what}><dt>{what}</dt><dd>{worth}</dd></div>)}</dl>
      <p className="fine">Gifts, Heart Me levels, subscriptions and Guardian titles add points too. You never have to spend to be on the board.</p>

      <h3>What we get up to</h3>
      <div className="acts">
        {ACTIVITIES.map((a) => (
          <button key={a.id} aria-pressed={a.id === act} onClick={() => { setAct(a.id); if (a.id === "live") demo(); }}>{a.icon}{a.name}</button>
        ))}
      </div>
      <p className="actinfo" role="status">{ACTIVITIES.find((a) => a.id === act)?.text}</p>
      {me?.state !== "member" && <div className="stack"><button className="b pri" onClick={() => go("join")}>Join the Moon Squad</button></div>}
    </section>
  );
}

const PERIOD: [Period, string][] = [["live", "This LIVE"], ["today", "Today"], ["week", "Week"], ["month", "Month"], ["all", "All time"]];
const CATEGORY: [Category, string][] = [["points", "Points"], ["comments", "Comments"], ["likes", "Taps"], ["shares", "Shares"], ["lives", "LIVEs"]];

function Standings({ stamp }: { stamp: string | null }) {
  const [period, setPeriod] = useState<Period>("week");
  const [category, setCategory] = useState<Category>("points");
  const [more, setMore] = useState(false);
  const { board, ready, failed } = useBoard(period, category, stamp);
  const rows = board?.rows ?? [];
  const shown = more ? rows : rows.slice(0, 10);
  const mine = board?.me && !shown.some((r) => r.me) ? board.me : null;
  const line = (r: (typeof rows)[number]) => (
    <li key={r.key} className={r.me ? "me" : undefined}>
      <span className="rank">{r.rank}</span>
      <span className="who">{r.name ?? "A quiet star"}{r.me && <em>you</em>}</span>
      {r.movement ? <span className={r.movement > 0 ? "up" : "down"} aria-label={`${r.movement > 0 ? "up" : "down"} ${Math.abs(r.movement)}`}>{r.movement > 0 ? "▲" : "▼"}{Math.abs(r.movement)}</span> : null}
      <b>{num(r.value)}</b>
    </li>
  );
  return (
    <>
      <Pick label="Period" value={period} options={PERIOD} onPick={(v) => setPeriod(v)} />
      <Pick label="Ranked by" value={category} options={CATEGORY} onPick={(v) => setCategory(v)} />
      {!ready ? <p className="soft" role="status">Fetching the board.</p> : failed ? <p className="soft" role="status">The board didn't load. It'll try again shortly.</p> : rows.length ? (
        <>
          <ol className="board">{shown.map(line)}{mine && line(mine)}</ol>
          {rows.length > 10 && <button className="b sec wide-b" onClick={() => setMore(!more)}>{more ? "Show the top 10" : `Show all ${rows.length}`}</button>}
        </>
      ) : <p className="soft" role="status">{period === "live" ? "Nobody's on this one. It fills up when Brent goes LIVE." : "Nobody's on this board yet."}</p>}
    </>
  );
}

export function Tyrone({ say, shrink }: { say: Say; shrink(): void }) {
  return (
    <section>
      <p>One wheel, one screen and a long memory. Tap him, drag around him, or pick something below.</p>
      <div className="chips">{CHIPS.map((c) => <button key={c.ask} onClick={() => { shrink(); say(c.say, c.move); }}>{c.ask}</button>)}</div>
      <p className="fine">He's on a short list of lines here for now. For a real conversation, find him in Discord.</p>
      <h3>Under the hood</h3>
      <dl className="facts tall">
        <div><dt>S.Y.N.A.P.S.E.</dt><dd>Synthetic Yield Neural Analytics &amp; Personal Systems Engine</dd></div>
        <div><dt>He remembers</dt><dd>Members can see what he keeps, and clear it.</dd></div>
        <div><dt>He's honest</dt><dd>He says what he knows, how he knows it, and when he doesn't.</dd></div>
      </dl>
    </section>
  );
}

export function Stories() {
  const reel = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(STORIES[0]);
  const slide = (d: number) => {
    const el = reel.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (el && card) el.scrollBy({ left: d * (card.offsetWidth + 12), behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <section>
      <p>Films, updates and the squad's own history.</p>
      <div className="reel" ref={reel} data-nodrag="">
        {STORIES.map((s) => (
          <button key={s.name} style={{ backgroundImage: `url(${s.art})` }} onClick={() => { setOpen(s); film.current?.showModal(); }}><span>{s.name}</span></button>
        ))}
      </div>
      <div className="nav">
        <button aria-label="Previous story" onClick={() => slide(-1)}><Icon d="M15 4l-8 8 8 8" /></button>
        <button aria-label="Next story" onClick={() => slide(1)}><Icon d="M9 4l8 8-8 8" /></button>
      </div>
      <dialog id="film" ref={film} aria-labelledby="ft" onClick={(e) => e.target === e.currentTarget && film.current?.close()}>
        <img src={open.art} alt="" />
        <h2 id="ft">{open.name}</h2>
        <p>{open.text}</p>
        {open.video && <a className="b pri" href={open.video} target="_blank" rel="noopener noreferrer">Watch</a>}
        <form method="dialog"><button className="b sec">Close</button></form>
      </dialog>
    </section>
  );
}

export function You({ me, setMe, refresh, say, go }: { me: Me | null; setMe: Dispatch<SetStateAction<Me | null>>; refresh(): Promise<void>; say: Say; go: Go }) {
  const [trouble, setTrouble] = useState("");
  const [sure, setSure] = useState("");
  useEffect(() => void refresh(), [refresh]);
  const member = me?.state === "member" ? me : null;
  const st = member?.standing;

  const save = async (next: Me, body: Parameters<typeof change>[0], line: string) => {
    const was = me;
    setMe(next);
    setTrouble("");
    if (await change(body)) say(line, "nod");
    else {
      setMe(was);
      setTrouble("That didn't save. Nothing has changed. Try again in a moment.");
    }
  };
  return (
    <section>
      <Card name={member?.name ?? (me?.state === "not-member" ? me.name : "Visitor")} sub={member ? "Moon Squad member" : me?.state === "not-member" ? "Almost there" : "Passing through"} />
      {!member && me?.state !== "not-member" && (
        <>
          <p>You're visiting. Look around all you like, no login needed.</p>
          <div className="stack"><a className="b pri" href={LOGIN}>Log in with Discord</a></div>
          <p className="fine">Only for members who want their own card, their place on the board, and what Tyrone remembers.</p>
        </>
      )}
      {me?.state === "not-member" && (
        <>
          <p>Tyrone doesn't have a finished squad profile for you yet. Join, or finish your profile in Discord, and this fills in.</p>
          <div className="stack"><button className="b pri" onClick={() => go("join")}>How to join</button><button className="b sec" onClick={() => void logOut()}>Log out</button></div>
        </>
      )}
      {member && (
        <>
          <h3>Where you stand</h3>
          {st ? <Figures items={[["Moon Points", st.points], ["all-time rank", st.rank ?? 0], [st.lives === 1 ? "LIVE" : "LIVEs", st.lives]]} /> : <p className="soft">You're not on the board yet. Say hi in the next LIVE.</p>}
          {st?.week && <p className="fine">This week: {num(st.week.points)} points, number {num(st.week.rank)}.</p>}
          <h3>Your name on the board</h3>
          <Pick label="Your name on the board" value={member.hidden ? "off" : "on"} options={[["on", "Members see it"], ["off", "Hide me"]]} onPick={(v) => void save({ ...member, hidden: v === "off" }, { hidden: v === "off" }, v === "off" ? "Quiet star it is." : "There you are.")} />
          <p className="fine">{member.hidden ? "You keep your place, but others see \u201cA quiet star\u201d." : "Only logged-in squad members ever see names here."}</p>
          <h3>What Tyrone remembers</h3>
          <div className="mem">
            {member.memories.length ? member.memories.map((m) => (
              <div key={m.id}>
                <span>{m.claim}</span>
                <button className={sure === m.id ? "sure" : undefined} onClick={() => {
                  if (sure !== m.id) return setSure(m.id);
                  setSure("");
                  void save({ ...member, memories: member.memories.filter((x) => x.id !== m.id) }, { forget: m.id }, "Gone. Like it never happened.");
                }}>{sure === m.id ? "Forget for good?" : "Forget"}</button>
              </div>
            )) : <p className="soft">Nothing yet.</p>}
          </div>
          <p className="fine">Only you can see these. This is what he shares between Discord and here. His private Discord notes about you are managed there, under Companion Memory.</p>
          <div className="stack"><button className="b sec" onClick={() => void logOut()}>Log out</button></div>
        </>
      )}
      {trouble && <p className="fine trouble" role="alert">{trouble}</p>}
    </section>
  );
}

function Card({ name, sub }: { name: string; sub: string }) {
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 26}deg`);
    e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 20}deg`);
  };
  const flat = (e: PointerEvent<HTMLDivElement>) => e.currentTarget.removeAttribute("style");
  return (
    <div className="cardbox">
      <div className="mcard" data-nodrag="" onPointerMove={tilt} onPointerLeave={flat} onPointerUp={flat}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M66 8a42 42 0 1 0 25 58A36 36 0 1 1 66 8z" /></svg>
        <div><strong>{name}</strong><small>{sub}</small></div>
      </div>
    </div>
  );
}
