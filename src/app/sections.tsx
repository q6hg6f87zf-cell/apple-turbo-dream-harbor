import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Stats } from "../lib/home/goods";
import { countryName, REGIONS } from "../lib/home/places";
import type { Home, Profile } from "../lib/home/shape";
import type { Pulse } from "../lib/squad/contract";
import { alerts, change, desk, door, isPractice, listen } from "./api";
import { ago, Face, Figures, num, Pick } from "./bits";
import { Flow, FoilCard } from "./cards";
import { DISCORD_INVITE, STORIES, TIKTOK, WORKS } from "./content";
import type { Engine } from "./engine";
import { Box, countryOptions, Games, Lever, Socials, toggle, Wheel } from "./fields";
import { Decorate } from "./Porch";
import { Page } from "./Win";
import { MOON, pick } from "./voice";

type Say = Engine["say"];
type Go = (place: string) => void;

/** What's on, what's coming, and what turning up is worth. */
export function Live({ pulse, home, eggs, claim, say, go }: { pulse: Pulse | null; home: Extract<Home, { state: "in" }>; /** LIVEs you were counted in and haven't claimed for. */ eggs: number; claim(): Promise<void>; say: Say; go: Go }) {
  const live = pulse?.live;
  const week = pulse?.week;
  const drop = pulse?.drop;
  return (
    <Page className="live">
      <div className={`air${live ? " on" : ""}`}>
        <img src="/icons/live.webp" alt="" />
        <h3>{live ? "Brent is LIVE" : "Nobody's on the air"}</h3>
        <p>{live ? `Started ${ago(live.startedAt)}. Come say hi.` : "The porch light's off. Flip the switch below and you'll know the second it's on."}</p>
        {live && (live.counted ? <Figures items={[["watching", live.viewers], ["likes", live.likes], ["comments", live.comments]]} /> : <p>Nobody's counting this one, so just come hang out.</p>)}
        <a className={live ? "b on-air" : "b sec"} href={live ? `${TIKTOK}/live` : TIKTOK} target="_blank" rel="noopener noreferrer">{live ? <><i />Watch on TikTok</> : "Brent on TikTok"}</a>
      </div>
      {(drop || eggs > 0) && <div className="stack"><button className="b pri" onClick={() => void (eggs && !drop ? claim() : go("club"))}>{drop ? "An egg drop is open" : `Claim ${eggs === 1 ? "an egg" : `${eggs} eggs`} for showing up`}</button></div>}
      <h3>Know when he's LIVE</h3>
      <Alerts say={say} />
      {home.claim ? (
        <>
          <h3>Make your LIVEs count</h3>
          <p>Type this in the chat next time Brent's LIVE. It proves that TikTok is yours, and your points land here.</p>
          <p className="readout key"><span>moon {home.claim}</span></p>
          <p className="fine">It works once, so keep it to yourself until then.</p>
        </>
      ) : null}
      {week && week.people > 0 && <><h3>This week</h3><Figures items={[["people", week.people], ["comments", week.comments], [week.lives === 1 ? "LIVE" : "LIVEs", week.lives]]} /></>}
      <h3>Showing up pays</h3>
      <dl className="facts tall"><div><dt>An egg and 10 dust</dt><dd>For every LIVE you say something in.</dd></div><div><dt>Egg drops</dt><dd>20 minutes in, then every hour he's on.</dd></div><div><dt>Moon Points</dt><dd>They move you up the Standings and unlock the best paint.</dd></div></dl>
      <h3>Stories</h3>
      <Stories />
    </Page>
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
    <>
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
    </>
  );
}

export function You({ home, stats, refresh, say, go, live }: { home: Extract<Home, { state: "in" }>; stats: Stats; refresh(): Promise<void>; say: Say; go: Go; live: boolean }) {
  const [trouble, setTrouble] = useState("");
  const [sure, setSure] = useState("");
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
  return (
    <Page className="you">
      <div className="faceplate">
        <button onClick={() => go(home.look.show === "photo" ? "rings" : "mini")} aria-label={home.look.show === "photo" ? "Change your picture" : "Change your mini"}><Face u={home.username} face={home.look.show === "photo" ? home.face : undefined} mini={home.look.mini} /></button>
        <div>
          <b>{name}</b><span className="soft">@{home.username}</span>
          <div className="row2"><button className="b pri" onClick={() => go(`@${home.username}`)}>See my porch</button></div>
        </div>
      </div>
      {home.face && <><Pick label="What people see next to your name" value={home.look.show} options={[["mini", "Show my mini"], ["photo", "Show my picture"]]} onPick={(show) => void save({ look: { ...home.look, show } }, show === "mini" ? "Mini it is, partner." : "Picture it is, partner.")} /></>}
      <h3>Your porch</h3>
      <Decorate look={home.look} stats={stats} name={name} say={say} onSaved={saved} onSky={quiet} />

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
      {isPractice() && <div className="practice"><p>Practice copy. See it the way you will as the owner: the desk, the ring uploader and egg drops.</p><Lever on={home.owner} flip={(on) => void save({ owner: on }, on ? "Evenin', boss." : "Back to being one of the crowd, partner.")}>Try it as Brent</Lever></div>}
      <div className="stack">
        {DISCORD_INVITE && <a className="b sec" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">The old Discord</a>}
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
    </Page>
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

type DeskData = { ear: { on: boolean; state: string; triedAt: string | null; host: string }; faces: { username: string; stamp: string }[]; live: boolean; alerts: number; people: { username: string; met: boolean; banned: boolean; joined: string; profile: Profile }[]; flagged: { id: string; body: string; from: string; to: string }[]; said: { id: number; body: string; from: string }[] };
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
      <h3>Egg drop</h3>
      <p>Opens one egg each for everybody on the site, for 15 minutes. While you're LIVE they also open by themselves: 20 minutes in, then every hour.</p>
      <div className="stack"><button className="b sec" onClick={() => void act({ eggs: true }, "Eggs away, boss. Fifteen minutes.")}>Drop eggs now</button></div>
      <h3>Profile rings</h3>
      <p>Add, describe and put away rings in the Rings app.</p>
      <div className="stack"><button className="b sec" onClick={() => go("rings")}>Open Rings</button></div>
      <h3>Counting your LIVEs</h3>
      <p>{EAR[d.ear.state] ?? EAR.new} {d.ear.state !== "nokey" && <>Watching @{d.ear.host}{d.ear.triedAt && d.ear.triedAt > "2000" ? `, last looked ${ago(d.ear.triedAt)}` : ""}.</>}</p>
      {d.ear.state !== "nokey" && !d.ear.on && <div className="stack"><button className="b sec" onClick={async () => { await listen(true); say("Ear to the ground, boss.", "nod"); setTimeout(() => void load(), 6000); }}>Listen now</button></div>}
      {d.faces.length > 0 && <><h3>Reported pictures</h3><div className="mem">{d.faces.map((f) => <div key={f.username}><Face u={f.username} face={f.stamp} /><span>@{f.username}</span><button onClick={() => void act({ face: f.username }, "Took it down, boss.")}>Take down</button></div>)}</div></>}
      {d.said.length > 0 && <><h3>Reported at the campfire</h3><div className="mem">{d.said.map((n) => <div key={n.id}><span>{n.body}<br /><small>@{n.from}</small></span><button onClick={() => void act({ hush: n.id }, "Off the record, boss.")}>Take down</button></div>)}</div></>}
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
