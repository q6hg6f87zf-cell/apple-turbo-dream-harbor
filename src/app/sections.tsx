import { LetterDesk } from "./LetterDesk";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { countryName, REGIONS } from "../lib/home/places";
import { canWear, type Ring } from "../lib/home/rings";
import type { Home, Profile } from "../lib/home/shape";
import type { Check } from "../lib/home/check.server";
import type { Oops } from "../lib/home/oops.server";
import { Copies } from "./Copies";
import { DeskRun } from "./Runs";
import { pictureLedger, change, desk, doc, getLessons, getRings, getSoul, runChecks, isPractice, listen, type Souls } from "./api";
import type { Ledger } from "../lib/home/images.server";
import type { Lesson } from "../lib/home/lessons";
import { ago, Face, Fold, Icon, MiniPic, num, Pick } from "./bits";
import { FoilCard } from "./cards";
import { TIKTOK, WORKS } from "./content";
import type { Engine } from "./engine";
import { Box, countryOptions, Games, Lever, Socials, toggle, Wheel } from "./fields";
import { Words } from "./Porch";
import { Portrait } from "./Portrait";
import { DeskDust } from "./Bonus";
import { DeskFans, DeskGrades } from "./Fan";
import { DeskRoles } from "./Roles";
import { DeskTickets } from "./Tickets";
import { Page } from "./Win";

type Say = Engine["say"];
type Go = (place: string) => void;

/** On Tyrone's own page, under his yard. */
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

export function You({ home, refresh, say, go, live }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Say; go: Go; live: boolean }) {
  const [trouble, setTrouble] = useState("");
  const [deco, setDeco] = useState(false);
  const name = home.profile.callName;
  const save = async (body: object, line: string) => {
    setTrouble("");
    const r = await change(body);
    if (r.ok) say(line, "nod");
    else setTrouble("That didn't save, so nothing has changed. Try again in a moment.");
    await refresh();
  };
  // Opens straight away. The rings turn up in it as soon as they're out of the case.
  const [rings, setRings] = useState<Ring[] | null>(null);
  const picture = async () => { const c = await getRings(); setRings(c ? c.rings.filter((r) => canWear(r, c.sets)) : []); };
  const saved = useCallback(() => void refresh(), [refresh]);
  return (
    <Page className="you">
      <div className="faceplate">
        <button className="ownpic" onClick={() => void picture()} aria-label="Change your picture"><Face u={home.username} face={home.look.show === "photo" ? home.face : undefined} mini={home.look.mini} /><i aria-hidden="true"><Icon d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.2a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" /></i></button>
        <div>
          <b>{name}</b><span className="soft">@{home.username}</span>
          <div className="row2"><button className="b pri" onClick={() => go(`@${home.username}`)}>See my page</button><button className="b sec" onClick={() => go("style")}>Style it</button></div>
        </div>
      </div>
      <div className="row2 pairup"><button className="b sec" onClick={() => void picture()}>{home.face ? "Change my picture" : "Add my picture"}</button><button className="b sec" onClick={() => go("dress")}>Change my Georgie</button></div>
      {home.face && <><Pick label="What people see next to your name" value={home.look.show} options={[["mini", "Show my Georgie"], ["photo", "Show my picture"]]} onPick={(show) => void save({ look: { ...home.look, show } }, show === "mini" ? "Mini it is, partner." : "Picture it is, partner.")} /></>}
      <button className="toplay" onClick={() => go("play")}><img className="far" src={`/far/s/${home.look.porch.place}.webp`} alt="" /><MiniPic mini={home.look.mini} kind="full" px={300} /><span><b>My playground</b><small>Where Georgie and your critters live</small></span></button>
      <h3>The words on your page</h3>
      {deco ? <Words look={home.look} name={name} onSaved={saved} /> : <><p>{home.look.about ? <span translate="no">{home.look.about}</span> : "Your name in lights, a line about you, and what's on your radio."}</p><div className="stack"><button className="b sec" onClick={() => setDeco(true)}><Icon d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3" />Change the words</button></div></>}

      <h3>What you told Tyrone</h3>
      <Answers profile={home.profile} username={home.username} save={save} />
      <div className="doors">
        <button onClick={() => go("stars")}><img src="/icons/stars.webp" alt="" /><span><b>Birthday and stars</b><small>{home.stars ? home.stars.sun : "Not added yet"}</small></span></button>
        <button onClick={() => go("memory")}><img src="/icons/memory.webp" alt="" /><span><b>What Tyrone remembers</b><small>Read it, fix it, wipe it</small></span></button>
        <button onClick={() => go("settings")}><img src="/icons/settings.webp" alt="" /><span><b>Settings</b><small>Language, home screen, account</small></span></button>
        <button onClick={() => go("help")}><img src="/icons/help.webp" alt="" /><span><b>Help</b><small>Answers, and a line to Brent</small></span></button>
      </div>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}

      {rings && <Portrait has={Boolean(home.face)} rings={rings} first={rings[0] ?? null} mini={home.look.mini} onClose={() => setRings(null)} onDone={async (line, show) => { setRings(null); say(line, "cheer"); await change({ look: { ...home.look, show } }); await refresh(); }} />}
      {home.owner && <Desk live={live} say={say} go={go} />}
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

type DeskData = { oops?: Oops[]; ear: { on: boolean; state: string; triedAt: string | null; host: string }; faces: { username: string; stamp: string }[]; live: boolean; alerts: number; people: { username: string; met: boolean; banned: boolean; joined: string; profile: Profile }[]; flagged: { id: string; body: string; from: string; to: string }[]; said: { id: number; body: string; from: string }[] };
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
/** Is everything this leans on really working? Pressed before launch, and whenever something feels off. */
function Launch({ oops, clear }: { oops: Oops[]; clear(): void }) {
  const [all, setAll] = useState<Check[] | null | "busy" | "stuck">(null);
  const rule = JSON.stringify([{ AllowedOrigins: [...new Set([location.origin, "https://thehollowrealm.com", "https://www.thehollowrealm.com"])], AllowedMethods: ["PUT", "GET", "HEAD"], AllowedHeaders: ["content-type", "range"], ExposeHeaders: ["content-length", "content-range"], MaxAgeSeconds: 3600 }], null, 1);
  return (
    <>
      <h3>Ready for launch?</h3>
      <p>Tries everything the site leans on and says what's missing.</p>
      <div className="stack"><button className="b sec" disabled={all === "busy"} onClick={async () => { setAll("busy"); setAll((await runChecks()) ?? "stuck"); }}>{all === "busy" ? "Kicking the tires" : "Check everything"}</button></div>
      {all === "stuck" && <p className="trouble" role="alert">The checks didn't run. Try again in a moment.</p>}
      {Array.isArray(all) && <ul className="checks">{all.map((c) => <li key={c.id} className={c.state}><i /><b>{c.name}</b><p>{c.state === "good" ? "Working. " : c.state === "bad" ? "Needs you. " : "Off. "}{c.note}</p></li>)}</ul>}
      <details className="how"><summary>How to switch on emails</summary><ol>
        <li>Make a free account at resend.com and add thehollowrealm.com under Domains.</li><li>Copy the DNS records it shows you into wherever that domain is managed, then wait for Verified.</li><li>Make an API key and add it in Vercel as <b>RESEND_API_KEY</b>. If you'd like a different sender, add <b>MAIL_FROM</b> too, such as <b>Tyrone &lt;tyrone@thehollowrealm.com&gt;</b>.</li><li>Redeploy, then check everything again.</li>
      </ol></details>
      <details className="how"><summary>How to switch on storage, for pictures and videos</summary><p>Cloudflare R2 holds 10 GB for free and never charges for people looking at them. It wants a card on file. It only bills past the free part, at about US$0.015 a GB each month.</p><ol>
        <li>In Cloudflare, open R2 and make a bucket called moon-squad. Leave it private.</li><li>In the bucket's settings, add this CORS policy:<code>{rule}</code></li><li>Under Manage API tokens, make one with Object Read and Write for that bucket.</li><li>Add these in Vercel: <b>R2_ACCOUNT_ID</b>, <b>R2_BUCKET</b>, <b>R2_ACCESS_KEY_ID</b> and <b>R2_SECRET_ACCESS_KEY</b>. Redeploy.</li>
      </ol></details>
      <details className="how"><summary>How to switch on Discord login</summary><ol>
        <li>In the Discord Developer Portal, open your app, then OAuth2.</li><li>Add this redirect:<code>https://thehollowrealm.com/api/discord/callback</code></li><li>Copy the client ID and secret into Vercel as <b>DISCORD_CLIENT_ID</b> and <b>DISCORD_CLIENT_SECRET</b>. Redeploy.</li>
      </ol></details>
      <h3>What broke lately</h3>
      {oops.length ? <><div className="mem">{oops.map((o) => <div key={o.key}><span>{o.said}<br /><small>{o.place}{o.n > 1 && `, ${o.n} times`}, {ago(o.last)}{o.phone && `, ${o.phone}`}</small></span></div>)}</div><div className="stack"><button className="b sec" onClick={clear}>Clear the list</button></div></> : <p className="soft">Nothing. If something breaks on somebody's phone, it shows up here.</p>}
    </>
  );
}
const usd = (n: number) => `US$${n.toFixed(2)}`;
const KIND: Record<string, string> = { chat: "Private chats", campfire: "Campfire answers", fix: "Fix Prompt", file: "Answers about files", film: "Videos", look: "Looking things up", words: "Translations", scheduled: "Scheduled notes" };
/** Who's made what, what it came to by xAI's own count, and who the daily limit doesn't apply to. */
function Bill({ people, act, go }: { people: string[]; act(body: object, line: string): Promise<{ ok: boolean }>; go: Go }) {
  const [l, setL] = useState<Ledger | null | undefined>(undefined);
  const [who, setWho] = useState("");
  const load = useCallback(async () => setL(await pictureLedger()), []);
  useEffect(() => void load(), [load]);
  if (!l) return <p className="soft" role="status">{l === null ? "Couldn't get the bill. Try again in a moment." : "Adding it up."}</p>;
  const put = async (u: string, team: boolean) => { await act({ who: u, team }, team ? "On the team, boss. No limit for them." : "Back to counting theirs, boss."); setWho(""); await load(); };
  const name = who.trim().toLowerCase().replace(/^@/, "");
  const mb = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
  return (
    <>
      <Lever on={!l.paused} flip={async (on) => { await act({ pictures: on }, on ? "Lit up again, boss." : "Shut for now, boss. They'll see it's in for upgrades."); await load(); }}>Pictures and videos are open</Lever>
      <p className="fine">{l.paused ? "Off. Everybody sees \"Closed for upgrades\", you included, and Tyrone says the same. Nobody's charged anything." : "Switch it off any time. Everybody sees \"Closed for upgrades\" until you switch it back on."}</p>
      <Fold title="The last 30 days">
      <dl className="facts">
        {l.pictures.map((p) => <div key={p.size}><dt>Pictures at {p.size.toUpperCase()}</dt><dd>{num(p.made)}</dd></div>)}
        <div><dt>Didn't come out</dt><dd>{num(l.failed)}</dd></div>
        <div><dt>Pictures cost</dt><dd>{usd(l.usd)}</dd></div>
        {l.talk.map((t) => <div key={t.kind}><dt>{KIND[t.kind] ?? t.kind}, {num(t.n)}</dt><dd>{usd(t.usd)}</dd></div>)}
        {l.talk.some((t) => (t.promptTokens ?? 0) > 0) && (() => {
          const prompt = l.talk.reduce((n, t) => n + (t.promptTokens ?? 0), 0);
          const cached = l.talk.reduce((n, t) => n + (t.cachedTokens ?? 0), 0);
          return <><div><dt>Tokens sent</dt><dd>{num(prompt)}</dd></div><div><dt>Tokens from the cache</dt><dd>{num(cached)} ({Math.round((cached / prompt) * 100)}%)</dd></div></>;
        })()}
      </dl>
      <p className="fine">Costs are what xAI says each one came to. Their own bill has the last word.</p>
      <p className="fine">{l.store.on ? `Kept in Cloudflare R2: ${mb(l.store.there)} of the free 10 GB.${l.store.waiting ? ` ${l.store.waiting} still moving over from the database.` : ""}` : `Kept in the database for now: ${mb(l.store.here)}. Set up R2 under "How to switch on storage" and they move there by themselves.`}</p>
      <h3>On the team</h3>
      <p className="fine">You're never counted, and neither is anybody here.</p>
      <div className="mem">{l.team.map((u) => <div key={u}><span>@{u}</span><button onClick={() => void put(u, false)}>Take off</button></div>)}</div>
      <form className="pin" onSubmit={(e) => { e.preventDefault(); if (people.includes(name)) void put(name, true); }}><Box label="Add a username" prefix="@" value={who} onChange={setWho} autoCapitalize="none" autoComplete="off" /><button className="b sec" disabled={!people.includes(name) || l.team.includes(name)}>Add</button></form>
      {l.films.length > 0 && <><h3>Latest videos</h3><ul className="billed">{l.films.map((r, i) => <li key={r.at + i}><b><button className="link" onClick={() => go(`@${r.u}`)}>@{r.u}</button></b><small>{r.shape}, {r.secs} s, {ago(r.at)}{r.state === "done" ? `, ${usd(r.usd)}` : r.state === "held" ? ", on its way" : `, didn't come out (${r.why})`}</small><span>{r.brief}</span></li>)}</ul></>}
      {l.rows.length > 0 && <><h3>Latest pictures</h3><ul className="billed">{l.rows.map((r, i) => <li key={r.at + i}><b><button className="link" onClick={() => go(`@${r.u}`)}>@{r.u}</button></b><small>{r.size.toUpperCase()}, {r.ratio}, {ago(r.at)}{r.state === "done" ? `, ${usd(r.usd)}` : r.state === "held" ? ", on its way" : `, didn't come out (${r.why})`}</small><span>{r.prompt}</span></li>)}</ul></>}
      </Fold>
    </>
  );
}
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
      <DeskTickets say={say} go={go} />
      <Launch oops={d.oops ?? []} clear={() => void act({ oops: false }, "Swept up, boss.")} />
      <Lever on={d.live} flip={async (on) => {
        const r = await act({ live: on }, on ? "Lit it up, boss. Hollering now." : "Lights down, boss.");
        if (r.ok && on && Number(r.told) >= 0) setSure(`Told ${num(Number(r.told))} of ${num(d.alerts)}.`);
      }}>I'm LIVE right now</Lever>
      <p className="fine">Turns the whole site LIVE and alerts {num(d.alerts)} {d.alerts === 1 ? "person" : "people"}. It switches itself off after 5 hours. {sure.startsWith("Told") && sure}</p>
      <h3>Egg drop</h3>
      <p>Opens one egg each for everybody on the site, for 15 minutes. While you're LIVE they also open by themselves: 20 minutes in, then every hour.</p>
      <div className="stack"><button className="b sec" onClick={() => void act({ eggs: true }, "Eggs away, boss. Fifteen minutes.")}>Drop eggs now</button></div>
      <h3>Send your Georgie round everybody</h3>
      <p>He goes through the phone of everybody who's on their home screen, one after another, and comes back to you. Anybody who taps him on the way past has caught him, and then Moon Dust comes down on every phone at once.</p>
      <DeskRun go={go} say={say} />
      <h3 id="dust">Give Moon Dust</h3>
      <DeskDust go={go} />
      <h3 id="fans">Fan Club levels</h3>
      <DeskFans go={go} />
      <h3 id="grades">Gifter levels</h3>
      <DeskGrades />
      <h3>Profile rings</h3>
      <p>Add, describe and put away rings in the Rings app.</p>
      <div className="stack"><button className="b sec" onClick={() => go("rings")}>Open Rings</button></div>
      <h3>Roles</h3>
      <DeskRoles />
      <h3>Events and draws</h3>
      <p>Add events in the Calendar. In Draws, switch on Official and the winner goes to the campfire.</p>
      <div className="row2"><button className="b sec" onClick={() => go("calendar")}>Open Calendar</button><button className="b sec" onClick={() => go("draws")}>Open Draws</button></div>
      <h3>The Nightkiln, and the xAI bill</h3>
      <Bill people={d.people.filter((p) => !p.banned).map((p) => p.username)} act={act} go={go} />
      <h3>What Tyrone reads</h3>
      <Papers2 say={say} />
      <Lessons say={say} />
      <h3>Keep a copy of everything</h3>
      <Copies say={say} />
      <h3>Counting your LIVEs</h3>
      <p>{EAR[d.ear.state] ?? EAR.new} {d.ear.state !== "nokey" && <>Watching @{d.ear.host}{d.ear.triedAt && d.ear.triedAt > "2000" ? `, last looked ${ago(d.ear.triedAt)}` : ""}.</>}</p>
      {d.ear.state !== "nokey" && !d.ear.on && <div className="stack"><button className="b sec" onClick={async () => { await listen(true); say("Ear to the ground, boss.", "nod"); setTimeout(() => void load(), 6000); }}>Listen now</button></div>}
      {d.faces.length > 0 && <><h3>Reported pictures</h3><div className="mem">{d.faces.map((f) => <div key={f.username}><Face u={f.username} face={f.stamp} /><span>@{f.username}</span><button onClick={() => void act({ face: f.username }, "Took it down, boss.")}>Take down</button></div>)}</div></>}
      {d.said.length > 0 && <><h3>Reported at the campfire</h3><div className="mem">{d.said.map((n) => <div key={n.id}><span>{n.body}<br /><small>@{n.from}</small></span><button onClick={() => void act({ hush: n.id }, "Off the record, boss.")}>Take down</button></div>)}</div></>}
      {d.flagged.length > 0 && <><h3>Reported notes</h3><div className="mem">{d.flagged.map((n) => <div key={n.id}><span>{n.body}<br /><small>@{n.from} on @{n.to}'s page</small></span><button onClick={() => void act({ drop: n.id }, "Tore it down, boss.")}>Take down</button></div>)}</div></>}
      <LetterDesk say={(l) => say(l, "nod")} />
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
/** The two pages Brent writes for him: who he is (soul.md), and how he helps people with their LIVEs (skills.md). */
const PAPERS = { soul: ["soul.md", "Who he is. He reads it before every word, at the campfire and in private.", "I feel different, boss. Good different."], skills: ["skills.md", "How he goes about helping somebody with their LIVEs. He reads it whenever a member asks about their own.", "Got it, boss. I'll coach like that from here on."], film: ["film.md", "How he makes a video: the plan, what good looks like, and the checklist for his own stills. He reads it for every one.", "Lights, camera. I'll shoot like that from here on."], library: ["library.md", "The squad's own book: LIVE rules, people, history, inside jokes, words you use. He looks things up in it when somebody asks, in private and at the campfire, so keep out anything the squad shouldn't hear. You can also just tell him: \"put this in the library\".", "Shelved, boss. I'll know it by heart."] } as const;
/** What he's taught himself from his own videos, with a way to switch one off or add your own. */
function Lessons({ say }: { say: Say }) {
  const [all, setAll] = useState<Lesson[] | null>(null);
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const act = async (b: { learn: string } | { lesson: number; off: boolean }) => { const r = await doc(b); setBad(!r.ok); if (r.ok) setAll(r.lessons as Lesson[]); return r.ok; };
  if (!all) return <><p><b>What he's learned about videos</b> A line he leaves himself each time something breaks or he fixes one of his own stills. He reads the top ones before the next video.</p><div className="stack"><button className="b sec" onClick={() => void getLessons().then(setAll)}>Read his lessons</button></div></>;
  return (
    <>
      <p><b>What he's learned about videos</b> He reads the first 14 that are on. Videos you mark "Have him learn from this one" go in front of him too.</p>
      {all.length ? <ul className="learned">{all.map((l) => <li key={l.id} className={l.off ? "off" : undefined}><span translate="no">{l.body}</span><small>{l.origin === "brent" ? "From you" : l.times > 1 ? `Came up ${l.times} times` : l.origin === "saw" ? "Saw it in his stills" : "Something broke"}</small><button aria-pressed={!l.off} onClick={() => void act({ lesson: l.id, off: !l.off })}>{l.off ? "Off" : "On"}</button></li>)}</ul> : <p className="fine">Nothing yet. They'll turn up as he makes videos.</p>}
      <Box label="Teach him something yourself" value={text} onChange={setText} maxLength={200} placeholder="Keep whoever it's about big in the frame" />
      {bad && <p className="trouble" role="alert">That one didn't go in. One plain sentence about making videos works best.</p>}
      <div className="stack"><button className="b sec" disabled={!text.trim()} onClick={async () => { if (await act({ learn: text })) { setText(""); say("Noted, boss.", "nod"); } }}>Add it</button></div>
    </>
  );
}
function Papers2({ say }: { say: Say }) {
  const [all, setAll] = useState<Souls | null>(null);
  const [on, setOn] = useState<keyof typeof PAPERS | "">("");
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const read = async (k: keyof typeof PAPERS) => { const r = all ?? (await getSoul()); if (r) { setAll(r); setText(r[k]); setOn(k); setBad(false); } };
  if (!on || !all) return <>{(Object.keys(PAPERS) as (keyof typeof PAPERS)[]).map((k) => <div key={k}><p><b translate="no">{PAPERS[k][0]}</b> {PAPERS[k][1]}</p><div className="stack"><button className="b sec" onClick={() => void read(k)}>{`Read ${PAPERS[k][0]}`}</button></div></div>)}</>;
  const first = { soul: all.first, skills: all.firstSkills, film: all.firstFilm, library: all.firstLibrary }[on];
  return (
    <>
      <label className="paper"><b translate="no">{PAPERS[on][0]}</b><span>Change it, tap Save it, and he changes everywhere from his next answer, even part-way through a conversation.</span><textarea translate="no" rows={16} value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} /></label>
      {bad && <p className="trouble" role="alert">That didn't save. Try again in a moment.</p>}
      <div className="row2"><button className="b pri" disabled={text === all[on] || !text.trim()} onClick={async () => { const r = await doc({ [on]: text } as Parameters<typeof doc>[0]); setBad(!r.ok); if (r.ok) { setAll({ ...all, [on]: text }); say(PAPERS[on][2], "nod"); } }}>{text === all[on] ? "Saved" : "Save it"}</button><button className="b sec" disabled={text === first} onClick={() => setText(first)}>Bring back the first one</button></div>
      <button className="link" onClick={() => setOn("")}>Close it</button>
    </>
  );
}
