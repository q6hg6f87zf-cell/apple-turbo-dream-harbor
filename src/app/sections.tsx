import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { countryName, REGIONS } from "../lib/home/places";
import type { Home, Profile } from "../lib/home/shape";
import type { BoardRow, Category, Period, Pulse } from "../lib/squad/contract";
import { alerts, change, desk, door, isPractice, listen } from "./api";
import { ago, Face, Figures, num, Pick } from "./bits";
import { Flow, FoilCard, PhaseCard } from "./cards";
import { ACTIVITIES, CRITTERS, DISCORD_INVITE, POINTS, STORIES, TIKTOK, WORKS } from "./content";
import { useBoard } from "./data";
import type { Engine } from "./engine";
import { Box, countryOptions, Games, Lever, Socials, toggle, Wheel } from "./fields";
import { Portrait } from "./Portrait";
import { Decorate, Folks } from "./Porch";
import { clubs, PHASES, phaseInfo, phaseOf } from "./rank";
import { MOON, pick } from "./voice";

type Say = Engine["say"];
type Go = (place: string) => void;

export function Squad({ pulse, go, say }: { pulse: Pulse | null; go: Go; say: Say }) {
  const live = pulse?.live;
  const week = pulse?.week;
  return (
    <section>
      <p>Those lights up there are the squad. Here's who's on the porch.</p>
      {live && (
        <>
          <h3>Right now</h3>
          {live.counted ? <Figures items={[["watching", live.viewers], ["likes", live.likes], ["comments", live.comments]]} /> : <p>Brent flipped the switch himself. Nobody's counting, so just come hang out.</p>}
          <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Come watch</a>
        </>
      )}
      <h3 id="folks">Folks</h3>
      <Folks go={go} />

      <h3 id="board">Moon Standings</h3>
      <Standings stamp={pulse?.updatedAt ?? null} />
      {week && <Figures items={[["people this week", week.people], ["comments", week.comments], [week.lives === 1 ? "LIVE" : "LIVEs", week.lives]]} />}
      <p className="fine">{pulse?.updatedAt ? `Tyrone checked in ${ago(pulse.updatedAt)}.` : "Nobody's counted a LIVE yet. The board fills in once Brent's on."}</p>
      {!live && <Alerts say={say} />}

      <h3 id="club">Moon Club</h3>
      <p>Odd things turn up around here at night. These are the ones on record.</p>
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
      <p className="fine">You never have to spend to be on the board.</p>

      <h3>Also going on</h3>
      <ul className="does">{ACTIVITIES.map((a) => <li key={a.id}>{a.icon}<div><b>{a.name}</b><span>{a.text}</span></div></li>)}</ul>
      {DISCORD_INVITE && <div className="stack"><a className="b sec" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">Our Discord</a></div>}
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

/** On Tyrone's own page, under his porch. */
export function AboutTyrone() {
  return (
    <>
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
    </>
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

export function You({ home, refresh, say, go, live }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Say; go: Go; live: boolean }) {
  const [trouble, setTrouble] = useState("");
  const [sure, setSure] = useState("");
  const st = home.standing;
  const phase = phaseOf(st?.points ?? null, st?.squadRank ?? null);
  const club = clubs(st?.points ?? 0);
  const name = home.profile.callName;
  const save = async (body: object, line: string) => {
    setTrouble("");
    const r = await change(body);
    if (r.ok) say(line, "nod");
    else setTrouble("That didn't save, so nothing has changed. Try again in a moment.");
    await refresh();
  };
  const saved = useCallback(() => void refresh(), [refresh]);
  const quiet = useCallback(() => undefined, []);
  const [making, setMaking] = useState(false);
  return (
    <section>
      <div className="faceplate">
        <button onClick={() => setMaking(true)} aria-label={home.face ? "Change your picture" : "Make your picture"}><Face u={home.username} face={home.face} pet={home.look.pet} /></button>
        <div><b>{home.face ? "Looking good, partner." : "Put a face to the name."}</b><button className="b pri" onClick={() => setMaking(true)}>{home.face ? "Change my picture" : "Make my picture"}</button></div>
      </div>
      {making && <Portrait has={Boolean(home.face)} onClose={() => setMaking(false)} onDone={(line) => { setMaking(false); say(line, "cheer"); void refresh(); }} />}
      <Decorate look={home.look} name={name} say={say} onSaved={saved} onSky={quiet} />
      <div className="stack"><button className="b pri" onClick={() => go(`@${home.username}`)}>See my page</button></div>

      <h3 id="cards">My squad card</h3>
      <div className="mine"><PhaseCard spin phase={phase} seed={home.starKey ?? home.username} name={name} sub={club.now ? `${num(club.now)} Club` : phaseInfo(phase).name}
        back={<><b>{phaseInfo(phase).name}</b><p>{phaseInfo(phase).how}</p>{st && <p>{num(st.points)} Moon Points, number {num(st.squadRank)} in the squad.</p>}<span>The seven stars are yours alone.</span></>} /></div>
      <p className="fine mid">Tap it, or drag it round.</p>
      {st && (
        <>
          <Figures items={[["Moon Points", st.points], ["all-time rank", st.rank ?? 0], [st.lives === 1 ? "LIVE" : "LIVEs", st.lives]]} />
          {club.next && <div className="climb"><b>{num(club.next)} Club</b><span>{num(Math.ceil(club.next - st.points))} points to go</span><i role="progressbar" aria-label={`Progress to the ${num(club.next)} Club`} aria-valuenow={Math.round(club.progress * 100)}><u style={{ width: `${club.progress * 100}%` }} /></i></div>}
          {st.week && <p className="fine">This week: {num(st.week.points)} points, number {num(st.week.rank)}.</p>}
        </>
      )}
      <h3>Five kinds of card</h3>
      <p>Your moon fills as you climb.</p>
      <Flow label="Squad cards" size={204}>
        {PHASES.map((p) => <PhaseCard key={p.id} phase={p.id} seed={`sample-${p.id}`} name={p.name} sub="Squad card" back={<><b>{p.name}</b><p>{p.how}</p></>} />)}
      </Flow>

      <h3>Know when he's LIVE</h3>
      <Alerts say={say} />

      <h3 id="link">Your place in the standings</h3>
      {home.claim ? (
        <>
          <p>Type this in the chat next time Brent's LIVE. It proves that TikTok is yours, and your points land on your page.</p>
          <p className="readout key"><span>moon {home.claim}</span></p>
          <p className="fine">It works once, so keep it to yourself until then.</p>
        </>
      ) : <p>Linked{home.profile.tiktok && <> to @{home.profile.tiktok}</>}. Everything you do in a LIVE counts.</p>}

      <h3>Your light on the map</h3>
      <Lever on={home.profile.map === "on"} flip={(on) => void save({ profile: { map: on ? "on" : "off" } }, on ? pick("light", MOON.light) : "Lights out, partner. You're off the map.")}>Show me on the world map</Lever>
      <p className="fine">Your light sits near {home.profile.show.includes("city") && home.profile.city ? "your town" : home.profile.show.includes("region") && home.profile.region ? home.profile.region : countryName(home.profile.country)}, never on your street.</p>

      <h3>What you told Tyrone</h3>
      <Answers profile={home.profile} username={home.username} save={save} />

      <h3>Your name on the board</h3>
      <Pick label="Your name on the board" value={home.hidden ? "off" : "on"} options={[["on", "Members see it"], ["off", "Hide me"]]} onPick={(v: string) => void save({ hidden: v === "off" }, v === "off" ? pick("hide", MOON.hide) : pick("show", MOON.show))} />
      <p className="fine">{home.hidden ? "You keep your place, but others see \u201cA quiet star\u201d." : "Only people who are logged in ever see names here."}</p>

      {home.memories.length > 0 && (
        <>
          <h3>What Tyrone remembers</h3>
          <div className="mem">
            {home.memories.map((m) => (
              <div key={m.id}>
                <span>{m.claim}</span>
                <button className={sure === m.id ? "sure" : undefined} onClick={() => {
                  if (sure !== m.id) return setSure(m.id);
                  setSure("");
                  void save({ forget: m.id }, pick("forget", MOON.forget));
                }}>{sure === m.id ? "Forget for good?" : "Forget"}</button>
              </div>
            ))}
          </div>
        </>
      )}
      {trouble && <p className="trouble" role="alert">{trouble}</p>}

      {home.owner && <Desk live={live} say={say} go={go} />}
      <h3>Account</h3>
      <div className="stack">
        {!home.discord && !isPractice() && <a className="b sec" href="/api/discord/start">Link my Discord</a>}
        <button className="b sec" onClick={async () => { await door({ do: "leave" }); location.replace("/"); }}>Log out</button>
        <button className="b sec bad" onClick={async () => {
          if (sure !== "leave") return setSure("leave");
          await change({ leave: "for good" });
          await door({ do: "leave" });
          location.replace("/");
        }}>{sure === "leave" ? "Delete everything, for good?" : "Delete my account"}</button>
      </div>
      {!home.owner && !isPractice() && <OwnerCode refresh={refresh} />}
    </section>
  );
}

/** Change any answer from the interview. */
function Answers({ profile, username, save }: { profile: Profile; username: string; save(body: object, line: string): Promise<void> }) {
  const [p, setP] = useState(profile);
  const [open, setOpen] = useState(false);
  const countries = useMemo(countryOptions, []);
  const set = (c: Partial<Profile>) => setP((o) => ({ ...o, ...c }));
  const regions = REGIONS[p.country];
  if (!open)
    return (
      <>
        <p>{profile.callName}, @{username}. {[profile.city, profile.region, countryName(profile.country)].filter(Boolean).join(", ")}.{profile.tiktok && ` TikTok @${profile.tiktok}.`}</p>
        <div className="stack"><button className="b sec" onClick={() => setOpen(true)}>Change my answers</button></div>
      </>
    );
  return (
    <form className="rows" onSubmit={async (e) => { e.preventDefault(); await save({ profile: p }, "Noted, partner."); setOpen(false); }}>
      <Box label="Call me" value={p.callName} onChange={(callName) => set({ callName })} maxLength={24} required />
      <div><Box label="TikTok handle" prefix="@" value={p.tiktok} onChange={(tiktok) => set({ tiktok, noTiktok: !tiktok })} autoCapitalize="none" autoComplete="off" spellCheck={false} />{p.tiktok && <Lever on={p.show.includes("tiktok")} flip={(on) => set({ show: toggle(p.show, "tiktok", on) })}>Show it on my page</Lever>}</div>
      <Wheel label="Country" find="Country" options={countries} value={p.country} onPick={(country) => set(country === p.country ? {} : { country, region: "" })} />
      {regions && <div><Wheel key={p.country} label="State, province or region" find={regions.length > 14 ? "State, province or region" : undefined} options={regions.map((r) => [r, r])} value={p.region} onPick={(region) => set({ region })} /><Lever on={p.show.includes("region")} flip={(on) => set({ show: toggle(p.show, "region", on) })}>Show it on my page</Lever></div>}
      <div><Box label="Town or city" value={p.city} onChange={(city) => set({ city })} maxLength={60} />{p.city && <Lever on={p.show.includes("city")} flip={(on) => set({ show: toggle(p.show, "city", on) })}>Show it on my page</Lever>}</div>
      <Socials p={p} set={set} />
      <Games p={p} set={set} />
      <button className="b pri">Save my answers</button>
    </form>
  );
}

/** "Brent's LIVE", on this phone or computer. */
function Alerts({ say }: { say: Say }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    void navigator.serviceWorker?.getRegistration("/holler.js").then(async (r) => setOn(Boolean(await r?.pushManager?.getSubscription()))).catch(() => setOn(false));
  }, []);
  const flip = async (want: boolean) => {
    setNote("");
    const apple = /iPhone|iPad/.test(navigator.userAgent);
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return setNote(apple ? "On iPhone and iPad, add this site to your Home Screen first (Share, then Add to Home Screen). Open it from there and flip this again." : "This browser can't take alerts, partner. Try Chrome, Edge, Firefox or Safari.");
    if (isPractice()) return setNote("Alerts need the real site. This is the practice copy.");
    try {
      const reg = await navigator.serviceWorker.register("/holler.js");
      await navigator.serviceWorker.ready;
      const had = await reg.pushManager.getSubscription();
      if (!want) {
        if (had) {
          await alerts({ off: had.endpoint });
          await had.unsubscribe();
        }
        return setOn(false);
      }
      if ((await Notification.requestPermission()) !== "granted") return setNote("Your browser has alerts blocked for this site. Allow them in its settings, then try again.");
      const k = await alerts();
      if (!k.ok) throw new Error(k.error);
      const raw = atob(String(k.key).replace(/-/g, "+").replace(/_/g, "/"));
      const sub = had ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) }));
      const r = await alerts({ on: sub.toJSON() });
      if (!r.ok) throw new Error(r.error);
      setOn(true);
      say("I'll holler, partner. Loud.", "cheer");
    } catch {
      setNote("That didn't take. Try again in a moment.");
    }
  };
  return <><Lever on={on === true} flip={(w) => void flip(w)}>Holler at me when Brent goes LIVE</Lever>{note && <p className="fine" role="status">{note}</p>}</>;
}

type DeskData = { ear: { on: boolean; state: string; triedAt: string | null; host: string }; faces: { username: string; stamp: string }[]; live: boolean; alerts: number; people: { username: string; met: boolean; banned: boolean; joined: string; profile: Profile }[]; flagged: { id: string; body: string; from: string; to: string }[] };
const EAR: Record<string, string> = {
  nokey: "Not set up yet. Add your TikTok connector key in Vercel as TIKTOK_SIGN_API_KEY.",
  new: "Ready. It hasn't looked for a LIVE yet.",
  listening: "You're LIVE and it's counting.",
  next: "You're LIVE and it's counting.",
  shift: "Changing shifts. It picks straight back up.",
  relieved: "You're LIVE and it's counting.",
  off: "Ready and waiting. You weren't LIVE last time it looked.",
  ended: "Your last LIVE is counted and closed.",
  badkey: "The connector key was refused. Check it in Vercel.",
  busy: "Your connector plan is at its limit for connections right now.",
  lost: "The line to TikTok kept dropping. It'll try again shortly.",
};
/** Only Brent sees this. */
function Desk({ live, say, go }: { live: boolean; say: Say; go: Go }) {
  const [d, setD] = useState<DeskData | null>(null);
  const [sure, setSure] = useState("");
  const [name, setName] = useState("");
  const load = useCallback(async () => {
    const r = await desk();
    if (r.ok) setD(r as unknown as DeskData);
  }, []);
  useEffect(() => void load(), [load, live]);
  const act = async (body: object, line: string) => {
    const r = await desk(body);
    say(r.ok ? line : "That didn't take, boss. Try again.", "nod");
    await load();
    return r;
  };
  if (!d) return null;
  return (
    <>
      <h3>Brent's desk</h3>
      <Lever on={d.live} flip={async (on) => {
        const r = await act({ live: on }, on ? "Lit it up, boss. Hollering now." : "Lights down, boss.");
        if (r.ok && on && Number(r.told) >= 0) setSure(`Told ${num(Number(r.told))} of ${num(d.alerts)}.`);
      }}>I'm LIVE right now</Lever>
      <p className="fine">Turns the whole site LIVE and alerts {num(d.alerts)} {d.alerts === 1 ? "person" : "people"}. It switches itself off after 5 hours. {sure.startsWith("Told") && sure}</p>
      <h3>Counting your LIVEs</h3>
      <p>{EAR[d.ear.state] ?? EAR.new} {d.ear.state !== "nokey" && <>Watching @{d.ear.host}{d.ear.triedAt && d.ear.triedAt > "2000" ? `, last looked ${ago(d.ear.triedAt)}` : ""}.</>}</p>
      {d.ear.state !== "nokey" && !d.ear.on && <div className="stack"><button className="b sec" onClick={async () => { await listen(true); say("Ear to the ground, boss.", "nod"); setTimeout(() => void load(), 6000); }}>Listen now</button></div>}
      {d.faces.length > 0 && <><h3>Reported pictures</h3><div className="mem">{d.faces.map((f) => <div key={f.username}><Face u={f.username} face={f.stamp} /><span>@{f.username}</span><button onClick={() => void act({ face: f.username }, "Took it down, boss.")}>Take down</button></div>)}</div></>}
      {d.flagged.length > 0 && <><h3>Reported notes</h3><div className="mem">{d.flagged.map((n) => <div key={n.id}><span>{n.body}<br /><small>@{n.from} on @{n.to}'s page</small></span><button onClick={() => void act({ drop: n.id }, "Tore it down, boss.")}>Take down</button></div>)}</div></>}
      <h3>Who's joined ({num(d.people.length)})</h3>
      <div className="mem">
        {d.people.map((p) => (
          <div key={p.username}>
            <span><button className="link" onClick={() => go(`@${p.username}`)}>{p.profile.callName || "Still at the gate"}</button> @{p.username}<br /><small>{[p.profile.tiktok && `TikTok @${p.profile.tiktok}`, p.profile.region, p.profile.country && countryName(p.profile.country), p.banned && "removed"].filter(Boolean).join(", ")}</small></span>
            <button className={sure === p.username ? "sure" : undefined} onClick={() => {
              if (!p.banned && sure !== p.username) return setSure(p.username);
              setSure("");
              void act({ who: p.username, ban: !p.banned }, p.banned ? "Let 'em back in, boss." : "Shown the trail, boss.");
            }}>{p.banned ? "Let back in" : sure === p.username ? "Remove them?" : "Remove"}</button>
          </div>
        ))}
      </div>
      <form className="pin" onSubmit={async (e) => { e.preventDefault(); if ((await act({ rename: name }, "Suits you, boss.")).ok) location.reload(); }}><Box label="Change my username" prefix="@" value={name} onChange={setName} autoCapitalize="none" autoComplete="off" /><button className="b sec" disabled={!name}>Change</button></form>
    </>
  );
}
function OwnerCode({ refresh }: { refresh(): Promise<void> }) {
  const [code, setCode] = useState("");
  const [bad, setBad] = useState(false);
  return (
    <details className="quiet">
      <summary>I'm Brent</summary>
      <form className="pin" onSubmit={async (e) => { e.preventDefault(); const r = await change({ owner: code }); setBad(!r.ok); await refresh(); }}><Box label="Owner code" type="password" value={code} onChange={setCode} autoComplete="off" /><button className="b sec" disabled={!code}>Prove it</button></form>
      {bad && <p className="trouble" role="alert">That's not it, partner.</p>}
    </details>
  );
}
