import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import type { BoardRow, Category, Me, Period, Pulse } from "../lib/squad/contract";
import type { Move } from "../scene/world.js";
import { ago, Figures, num, Pick } from "./bits";
import { Flow, FoilCard, PhaseCard } from "./cards";
import { ACTIVITIES, ASKS, CRITTERS, POINTS, STORIES, TIKTOK, TRICKS, WORKS, type View } from "./content";
import { change, logOut, useBoard } from "./data";
import type { Engine } from "./engine";
import { clubs, PHASES, phaseInfo, phaseOf } from "./rank";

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

export function Squad({ pulse, me, go }: { pulse: Pulse | null; me: Me | null; go: Go }) {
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

      <h3 id="board">Moon Standings</h3>
      {me?.state === "member" ? <Standings stamp={pulse?.updatedAt ?? null} /> : (
        <>
          <Podium />
          {me?.state === "not-member" ? (
            <p className="soft">You're logged in, but Tyrone doesn't have a finished squad profile for you yet. Finish it in Discord and the board opens up here.</p>
          ) : (
            <>
              <p className="soft">The board has names on it, so it's for members. Log in with Discord to see it, and find your own place.</p>
              <div className="stack"><a className="b sec" href={LOGIN}>Log in with Discord</a></div>
            </>
          )}
        </>
      )}

      <h3 id="club">Moon Club</h3>
      <p>Odd things turn up in the server at night. Spot one, catch it, and it joins your collection.</p>
      <Flow label="Moon Club cards" size={204}>
        {CRITTERS.map((c) => (
          <FoilCard key={c.id} label={`${c.name}, ${c.kind}`} tone={c.kind} foil={KIND[c.kind]}
            art={null} pop={<img src={`/critters/${c.id}.webp`} alt="" loading="lazy" />}
            front={<><strong style={{ "--n": Math.max(8, longest(c.name)) } as CSSProperties}>{c.name}</strong><span>{cap(c.kind)}</span></>}
            back={<><p className="quote">{c.line}</p><span>Tyrone, on the {c.name.toLowerCase()}</span></>} />
        ))}
      </Flow>

      <h3>How points work</h3>
      <dl className="facts">{POINTS.map(([what, worth]) => <div key={what}><dt>{what}</dt><dd>{worth}</dd></div>)}</dl>
      <p className="fine">Gifts, Heart Me levels, subscriptions and Guardian titles add points too. You never have to spend to be on the board.</p>

      <h3>Also going on</h3>
      <ul className="does">{ACTIVITIES.map((a) => <li key={a.id}>{a.icon}<div><b>{a.name}</b><span>{a.text}</span></div></li>)}</ul>
      {me?.state !== "member" && <div className="stack"><button className="b pri" onClick={() => go("join")}>Join the Moon Squad</button></div>}
    </section>
  );
}

const KIND = { common: 0, uncommon: 0.35, rare: 0.65, legendary: 1 };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const longest = (s: string) => Math.max(...s.split(" ").map((w) => w.length));

/** First, second and third as three blocks. Without names, it's what a visitor sees. */
function Podium({ rows }: { rows?: BoardRow[] }) {
  return (
    <ol className="podium" aria-hidden={rows ? undefined : true}>
      {[1, 0, 2].map((i) => {
        const r = rows?.[i];
        return (
          <li key={i} className={`p${i + 1}${r?.me ? " me" : ""}`} value={i + 1}>
            {rows && <div><b>{r ? r.name ?? "A quiet star" : "Open"}</b>{r && <span>{num(r.value)}</span>}</div>}
            <i><em>{i + 1}</em></i>
          </li>
        );
      })}
    </ol>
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
  const rest = rows.slice(3);
  const shown = more ? rest : rest.slice(0, 7);
  const mine = board?.me && !shown.some((r) => r.me) && !rows.slice(0, 3).some((r) => r.me) ? board.me : null;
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
          <Podium rows={rows.slice(0, 3)} />
          {(shown.length > 0 || mine) && <ol className="board">{shown.map(line)}{mine && line(mine)}</ol>}
          {rows.length > 10 && <button className="b sec wide-b" onClick={() => setMore(!more)}>{more ? "Show the top 10" : `Show all ${rows.length}`}</button>}
        </>
      ) : <p className="soft" role="status">{period === "live" ? "Nobody's on this one. It fills up when Brent goes LIVE." : "Nobody's on this board yet."}</p>}
    </>
  );
}

export function Tyrone({ say, line, shrink }: { say: Say; line: string; shrink(): void }) {
  const tell = (what: string, move: Move | "go") => {
    shrink();
    say(what, move);
  };
  return (
    <section>
      <p className="readout" role="status"><span key={line}>{line || "Standing by."}</span></p>
      <div className="keys">{TRICKS.map((t) => <button key={t.name} onClick={() => tell(t.say, t.move)}>{t.icon}{t.name}</button>)}</div>
      <h3>Ask him something</h3>
      <div className="chips">{ASKS.map((c) => <button key={c.ask} onClick={() => tell(c.say, c.move)}>{c.ask}</button>)}</div>
      <p className="fine">He has a few lines here for now. For a real conversation, find him in Discord.</p>

      <h3>The robot and his maker</h3>
      <div className="pair">
        <FoilCard label="Tyrone" tone="tyrone" foil={0.7} spin art={null} pop={<img src="/cards/tyrone.webp" alt="" />}
          front={<><strong style={{ "--n": 7 } as CSSProperties}>Tyrone</strong><span>The steward</span></>}
          back={<><b>S.Y.N.A.P.S.E.</b><p>Synthetic Yield Neural Analytics &amp; Personal Systems Engine.</p><span>One wheel, one screen, a long memory.</span></>} />
        <FoilCard label="Brent" tone="maker" foil={0.7} spin art={<img src="/cards/peaks.webp" alt="" />}
          front={<><strong style={{ "--n": 7 } as CSSProperties}>Brent</strong><span>The creator</span></>}
          back={<><b>Tyrone says</b><p className="quote">He builds first, then decides it needed three more rooms, two robots and a command center.</p><span>LIVE from the Alberta mountains.</span></>} />
      </div>
      <div className="stack"><a className="b sec" href={TIKTOK} target="_blank" rel="noopener noreferrer">Find Brent on TikTok</a></div>

      <h3>How he works</h3>
      <dl className="facts tall">{WORKS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    </section>
  );
}

export function Stories() {
  const film = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(STORIES[0]);
  return (
    <section>
      <p>Films, updates and the squad's own history.</p>
      <Flow label="Stories" size={236}>
        {STORIES.map((s, i) => (
          <button key={s.name} className={`poster s${i}`} onClick={() => { setOpen(s); film.current?.showModal(); }}>
            <img src={s.art} alt="" loading="lazy" /><span>{s.name}</span>
          </button>
        ))}
      </Flow>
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
  const phase = phaseOf(st?.points ?? null, st?.squadRank ?? null);
  const club = clubs(st?.points ?? 0);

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
<div className="mine"><PhaseCard spin phase={phase} seed={member?.starKey ?? member?.name ?? "visitor"} name={member?.name ?? (me?.state === "not-member" ? me.name : "Visitor")}
        sub={member ? (club.now ? `${num(club.now)} Club` : phaseInfo(phase).name) : me?.state === "not-member" ? "Almost there" : "Passing through"}
        back={<><b>{phaseInfo(phase).name}</b><p>{phaseInfo(phase).how}</p>{st && <p>{num(st.points)} Moon Points, number {num(st.squadRank)} in the squad.</p>}<span>{member ? "The seven stars are yours alone." : "A card of your own has a star pattern nobody else gets."}</span></>} /></div>
      <p className="fine mid">Tap it, or drag it round.</p>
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
          {st && club.next && <div className="climb"><b>{num(club.next)} Club</b><span>{num(Math.ceil(club.next - st.points))} points to go</span><i role="progressbar" aria-label={`Progress to the ${num(club.next)} Club`} aria-valuenow={Math.round(club.progress * 100)}><u style={{ width: `${club.progress * 100}%` }} /></i></div>}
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
      <h3 id="cards">Five kinds of card</h3>
      <p>Your moon fills as you climb. Tyrone deals the same ones in Discord.</p>
      <Flow label="Squad cards" size={204}>
        {PHASES.map((p) => <PhaseCard key={p.id} phase={p.id} seed={`sample-${p.id}`} name={p.name} sub="Squad card" back={<><b>{p.name}</b><p>{p.how}</p></>} />)}
      </Flow>
      {trouble && <p className="fine trouble" role="alert">{trouble}</p>}
    </section>
  );
}
