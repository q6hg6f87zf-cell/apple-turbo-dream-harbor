import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { countryName, REGIONS } from "../lib/home/places";
import { EMPTY_LOOK, EMPTY_MINI, EMPTY_PROFILE, type Home, type Mini, type Profile } from "../lib/home/shape";
import type { Move } from "../scene/world.js";
import { LOCKED } from "../lib/home/tickets";
import { change, door, isPractice, knock, loadHome, PRACTICE_CODE, thisDevice } from "./api";
import { Icon, Wordmark } from "./bits";
import { guess, tr } from "./lang";
import { BirthDay, Box, Code, countryOptions, Drop, Games, Lever, Socials, toggle, Wheel } from "./fields";
import { Trail } from "./trail";
import { ERRORS, NOPE } from "./voice";
import { MiniStage, shuffle, Tints } from "./Workshop";

/** The way in: a ride through the woods, a login, and Tyrone getting to know you. The woods stay put through all of it. */
export function Gate({ home, onIn }: { home: Exclude<Home, { state: "in" }>; onIn(fresh: boolean): Promise<void> }) {
  const sky = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const trail = useRef<Trail | null>(null);
  const [who, setWho] = useState(home);
  const [ways] = useState(home.state === "guest" ? { discord: home.discord, mail: home.mail } : {});
  const [key, setKey] = useState("");
  const [mail, setMail] = useState(home.state === "new" ? (home.mail ?? "") : "");
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = new Trail(sky.current!, bubble.current!, panel.current!);
    trail.current = t;
    return () => t.destroy();
  }, []);
  const through = async (fresh: boolean) => {
    if (fresh) trail.current?.arrive();
    await new Promise((r) => setTimeout(r, fresh ? 2200 : 200));
    setGone(true);
    await new Promise((r) => setTimeout(r, 600));
    await onIn(fresh);
  };
  return (
    <div id="gate" className={gone ? "gone" : undefined}>
      <canvas id="sky" ref={sky} role="img" aria-label="Tyrone, a one-wheeled robot, riding along a snowy trail at night. Tap the lanterns, the owl, the campfire or him." />
      <h1><Wordmark /></h1>
      <div id="say" ref={bubble} role="status" aria-live="polite"><b /></div>
      <main id="panel" ref={panel}>
        {key ? <SpareKey value={key} mail={ways.mail} next={async () => { if (who.state === "guest") await through(false); else setKey(""); }} /> : mail ? <Inbox to={mail} change={setMail} next={() => { setMail(""); trail.current?.ride("cheer"); }} onOut={() => { setMail(""); setWho({ state: "guest", ...ways }); }} /> : who.state === "guest" ? (
          <Door ways={ways} onOpen={async (fresh, spare, username, to) => {
            setKey(spare);
            setMail(to);
            if (fresh) setWho({ state: "new", username, profile: BLANK });
            // A new spare key has to be seen before anything else happens.
            else if (!spare) await through(false);
          }} />
        ) : <Meeting home={who} ride={(m) => trail.current?.ride(m)} onDone={() => through(true)} onOut={() => setWho({ state: "guest", ...ways })} onMail={setMail} />}
      </main>
    </div>
  );
}
const BLANK: Profile = EMPTY_PROFILE;

type Way = "join" | "enter" | "recover" | "forgot" | "reset" | "discord";
function Door({ ways, onOpen }: { ways: { discord?: boolean; mail?: boolean }; onOpen(fresh: boolean, key: string, username: string, mail: string): Promise<void> }) {
  const [way, setWay] = useState<Way>("enter");
  const [f, setF] = useState({ email: "", username: "", password: "", key: "", code: "" });
  const [see, setSee] = useState(false);
  const [keep, setKeep] = useState(true);
  const [trouble, setTrouble] = useState("");
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [owner, setOwner] = useState<string | null>(null); // Only asked for when the name is one of Brent's.
  useEffect(() => {
    try {
      if (!localStorage.getItem("been-here")) setWay("join");
    } catch {
      setWay("join");
    }
    // Back from Discord. If it knows them they're in; if it doesn't, all that's missing is a username.
    const auth = new URLSearchParams(location.search).get("auth");
    if (!auth) return;
    history.replaceState(null, "", location.pathname + location.hash);
    if (auth === "ok") void discord();
    else setTrouble(ERRORS["no discord"]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (w: Way) => { setWay(w); setTrouble(""); };
  const discord = async (username = "") => {
    setBusy(true);
    setTrouble("");
    const r = await door({ do: "discord", username, keep, ...(owner && { owner }) });
    setBusy(false);
    if (!r.ok && r.error === "kept-username") setOwner(owner ?? "");
    if (r.ok) return onOpen(Boolean(r.fresh), "", username.trim().replace(/^@/, "").toLowerCase(), "");
    if (r.error === "username" && r.field && !username) { setF((o) => ({ ...o, username: r.field! })); return move("discord"); }
    setTrouble(ERRORS[r.error] ?? ERRORS.unavailable);
  };
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    (document.activeElement as HTMLElement | null)?.blur();
    if (way === "discord") return discord(f.username);
    setBusy(true);
    setTrouble("");
    const r = await door({ do: way, ...f, keep, lang: guess(), ...(way === "join" && owner && { owner }) });
    setBusy(false);
    if (!r.ok && r.error === "kept-username") setOwner(owner ?? "");
    if (!r.ok) return setTrouble(ERRORS[r.error] ?? ERRORS.unavailable);
    if (way === "forgot") return move("reset");
    try {
      localStorage.setItem("been-here", "1");
    } catch {
      // They'll just see the sign-up side first next time.
    }
    await onOpen(way === "join", String(r.key ?? ""), f.username.trim().replace(/^@/, "").toLowerCase(), String(r.mail ?? ""));
  };
  const head = { join: "New around here?", enter: "Welcome back", recover: "Use your spare key", forgot: "Forgot your password?", reset: "Check your email", discord: "Pick a username" }[way];
  if (stuck) return <Locked email={f.email.includes("@") ? f.email : ""} back={() => setStuck(false)} />;
  return (
    <form onSubmit={go}>
      <h2>{head}</h2>
      {isPractice() && <p className="practice">This is a practice copy. Use any email you like: nothing leaves this device.</p>}
      {ways.discord && (way === "join" || way === "enter") && <><a className="b discord" href="/api/discord/start" onClick={(e: { preventDefault(): void }) => { if (isPractice()) { e.preventDefault(); void discord(); } }}>Continue with Discord</a><p className="or"><span>or use your email</span></p></>}
      {way === "forgot" && <p>Tell me the address and I'll send you a code, partner.</p>}
      {way === "reset" && <p>If I know <b translate="no">{f.email}</b>, there's a six-digit code on its way. Look in the junk folder too.</p>}
      {way === "discord" && <p>Discord says you're you. What should folks here call your porch?</p>}
      {way !== "reset" && way !== "discord" && <Box label={way === "enter" ? "Email or username" : "Email"} type={way === "enter" ? "text" : "email"} value={f.email} onChange={set("email")} autoComplete={way === "enter" ? "username" : "email"} autoCapitalize="none" required />}
      {(way === "join" || way === "discord") && <Box label="Username" prefix="@" value={f.username} onChange={(v) => { set("username")(v); setOwner(null); }} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={21} required />}
      {(way === "join" || way === "discord") && owner !== null && <Box label="Owner code" type="password" value={owner} onChange={setOwner} autoComplete="off" required />}
      {way === "recover" && <Box label="Spare key" value={f.key} onChange={set("key")} autoComplete="off" autoCapitalize="characters" placeholder="ABCD-EFGH-JKLM-NPQR" required />}
      {way === "reset" && <Code value={f.code} onChange={set("code")} />}
      {way !== "forgot" && way !== "discord" && <>
        <Box label={way === "recover" || way === "reset" ? "New password" : "Password"} type={see ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete={way === "enter" ? "current-password" : "new-password"} minLength={8} required />
        <div className="twin"><Lever on={keep} flip={setKeep}>Keep me signed in</Lever><Lever on={see} flip={setSee}>Show my password</Lever></div>
        {!keep && <p className="fine">You'll be logged out when you close your browser. Good for a shared computer.</p>}
      </>}
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      <button className="b pri" disabled={busy}>{busy ? "One moment" : { join: "Make my account", enter: "Log in", recover: "Change my password", forgot: "Send me a code", reset: "Change my password", discord: "That's me" }[way]}</button>
      <div className="ways">
        {way !== "join" && way !== "discord" && <button type="button" onClick={() => move("join")}>I'm new here</button>}
        {way !== "enter" && <button type="button" onClick={() => move("enter")}>I already have an account</button>}
        {way === "enter" && <button type="button" onClick={() => move(ways.mail ? "forgot" : "recover")}>I forgot my password</button>}
        {(way === "forgot" || way === "reset") && <button type="button" onClick={() => move("recover")}>Use my spare key instead</button>}
        {way !== "join" && way !== "discord" && <button type="button" onClick={() => setStuck(true)}>I still can't get in</button>}
      </div>
      {way === "join" && <p className="fine mid">By joining you agree to the <a href="/privacy">house rules and privacy page</a>.</p>}
    </form>
  );
}

/** Nothing's working. This lands on Brent's desk, and he writes back by email. */
function Locked({ email, back }: { email: string; back(): void }) {
  const [f, setF] = useState({ email, topic: "", body: "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) return <div><h2>Brent's got it</h2><p>He'll write back to <b translate="no">{f.email}</b>. Look in the junk folder too.</p><button type="button" className="b pri" onClick={back}>Back to the gate</button></div>;
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote("");
    const r = await knock({ ...f, device: thisDevice() });
    setBusy(false);
    if (r.ok) return setSent(true);
    setNote(r.error === "email" ? "Check the email address, and say a little about what happened." : r.error === "slow down" ? "That's a few already. Give Brent some time to read them." : "That didn't send. Try again in a moment.");
  };
  return (
    <form onSubmit={send}>
      <h2>Can't get in?</h2>
      <p>Tell Brent what's happening and he'll sort it out by hand.</p>
      <Drop label="What happened" value={f.topic} options={LOCKED.map((l) => [l.id, l.label])} onPick={(topic) => setF((o) => { const line = (id: string) => tr(LOCKED.find((l) => l.id === id)?.line ?? ""); return { ...o, topic, body: !o.body.trim() || o.body === line(o.topic) ? line(topic) : o.body }; })} />
      <label className="box"><span>In your words</span><div><textarea rows={4} maxLength={2000} required minLength={3} value={f.body} onChange={(e: { target: { value: string } }) => setF((o) => ({ ...o, body: e.target.value }))} /></div></label>
      <Box label="Email" type="email" value={f.email} onChange={(v) => setF((o) => ({ ...o, email: v }))} autoComplete="email" autoCapitalize="none" required />
      {note && <p className="trouble" role="alert">{note}</p>}
      <button className="b pri" disabled={busy}>{busy ? "Sending" : "Send to Brent"}</button>
      <div className="ways"><button type="button" onClick={back}>Back to the gate</button></div>
    </form>
  );
}
/** Proving an address is theirs. It can be sent again, or swapped for one without the typo. */
function Inbox({ to, change: moved, next, onOut }: { to: string; change(to: string): void; next(): void; onOut(): void }) {
  const [code, setCode] = useState("");
  const [fix, setFix] = useState<string | null>(null);
  const [wait, setWait] = useState(30);
  const [note, setNote] = useState("");
  const [trouble, setTrouble] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const send = async (address = to) => {
    setBusy(true);
    setTrouble("");
    const r = await change({ mail: address });
    setBusy(false);
    if (!r.ok) return setTrouble(ERRORS[r.error] ?? ERRORS.unavailable);
    setWait(30);
    setCode("");
    setFix(null);
    setNote("Sent. Give it a minute.");
    moved(String(r.to ?? address));
  };
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    (document.activeElement as HTMLElement | null)?.blur();
    if (fix !== null) return send(fix);
    setBusy(true);
    setTrouble("");
    const r = await change({ mailcode: code });
    setBusy(false);
    if (r.ok) next();
    else setTrouble(ERRORS[r.error] ?? ERRORS.unavailable);
  };
  return (
    <form onSubmit={(e: FormEvent) => void go(e)}>
      <h2>Check your email</h2>
      {isPractice() && <p className="practice">Nothing's really sent from the practice copy. The code is <b>{PRACTICE_CODE}</b>.</p>}
      {fix === null ? <><p>I sent a code to <b translate="no">{to}</b>, so I know it's really you. Look in the junk folder too.</p><Code value={code} onChange={setCode} /></> : <Box label="Email" type="email" value={fix} onChange={setFix} autoComplete="email" autoCapitalize="none" required />}
      {trouble ? <p className="trouble" role="alert">{trouble}</p> : note && <p className="fine" role="status">{note}</p>}
      <button className="b pri" disabled={busy || (fix === null && code.length !== 6)}>{busy ? "One moment" : fix === null ? "That's the code" : "Send it there"}</button>
      <div className="ways">
        {fix === null && <button type="button" disabled={busy || wait > 0} onClick={() => void send()}>{wait ? `Send it again in ${wait}` : "Send it again"}</button>}
        <button type="button" onClick={() => setFix(fix === null ? to : null)}>{fix === null ? "Wrong address" : "Never mind"}</button>
        <button type="button" onClick={async () => { await door({ do: "leave" }); onOut(); }}>Start over</button>
      </div>
    </form>
  );
}

function SpareKey({ value, mail, next }: { value: string; mail?: boolean; next(): void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <h2>Take the spare key</h2>
      {mail ? <p>If you ever lose your password and your email too, this still gets you in. I can't show it twice, partner.</p> : <p>If you ever forget your password, this gets you back in. It's the only way, partner, and I can't show it twice.</p>}
      <p className="readout key"><span>{value}</span></p>
      <div className="stack">
        <button className="b sec" onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true), () => undefined)}>{copied ? "Copied" : "Copy it"}</button>
        <button className="b pri" onClick={next}>I've put it somewhere safe</button>
      </div>
    </div>
  );
}

type Step = { id: string; say: string; body: ReactNode; next?: string; skip?: boolean; ready: boolean; save: Partial<Profile>; move: Move };

/** Tyrone asks, you answer, he rides on. Every answer is saved as it's given, so nobody starts over. */
function Meeting({ home, ride, onDone, onOut, onMail }: { onMail(to: string): void; home: Extract<Home, { state: "new" }>; ride(m?: Move): void; onDone(): Promise<void>; onOut(): void }) {
  const [p, setP] = useState<Profile>(home.profile);
  const [mini, setMini] = useState<Mini>(() => ({ ...EMPTY_MINI, ...shuffle(null) }));
  const [young, setYoung] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = useRef<HTMLHeadingElement>(null);
  const countries = useMemo(countryOptions, []);
  const set = (c: Partial<Profile>) => { setP((o) => ({ ...o, ...c })); setTrouble(""); };
  const n = p.callName.trim() || "partner";
  const regions = REGIONS[p.country];

  const steps: Step[] = [
    { id: "adult", say: "Before anything else: this porch is 18 and up. That you, partner?", next: "I'm 18 or older", ready: true, save: { adult: true }, move: "nod", body: null },
    { id: "callName", say: "Good. What do I holler when I want your attention?", ready: Boolean(p.callName.trim()), save: { callName: p.callName }, move: "wave", body: <Box label="Call me" value={p.callName} onChange={(callName) => set({ callName })} maxLength={24} autoComplete="nickname" autoFocus /> },
    {
      id: "tiktok", say: `${n}. I'll be damned, that's a good one. What's your handle on TikTok?`, ready: Boolean(p.tiktok.trim()) || p.noTiktok, save: { tiktok: p.tiktok, noTiktok: !p.tiktok.trim() && p.noTiktok, show: p.show }, move: "spin",
      body: <><Box label="TikTok handle" prefix="@" value={p.tiktok} onChange={(tiktok) => set({ tiktok, noTiktok: false })} autoCapitalize="none" autoComplete="off" spellCheck={false} autoFocus />
        {p.tiktok ? <Lever on={p.show.includes("tiktok")} flip={(on) => set({ show: toggle(p.show, "tiktok", on) })}>Show it on my page</Lever> : <Lever on={p.noTiktok} flip={(noTiktok) => set({ noTiktok })}>I'm not on TikTok</Lever>}
        <p className="fine">It's how I'll match you to the Moon Standings.</p></>,
    },
    { id: "country", say: "And where's home? Give the wheel a spin.", ready: Boolean(p.country), save: { country: p.country }, move: "burnout", body: <Wheel label="Country" find="Find your country" options={countries} value={p.country} onPick={(country) => set(country === p.country ? {} : { country, region: "" })} /> },
    ...(regions ? [{ id: "region", say: `${countryName(p.country)}. Big place, ${n}. Which part?`, ready: Boolean(p.region), save: { region: p.region, show: p.show }, move: "hop" as Move, body: <><Wheel key={p.country} label="State, province or region" find={regions.length > 14 ? "Find it" : undefined} options={regions.map((r) => [r, r])} value={p.region} onPick={(region) => set({ region })} /><Lever on={p.show.includes("region")} flip={(on) => set({ show: toggle(p.show, "region", on) })}>Show it on my page</Lever></> }] : []),
    { id: "city", say: "Got a town? You can keep that one to yourself.", skip: !p.city, ready: true, save: { city: p.city, show: p.show }, move: "nod", body: <><Box label="Town or city" value={p.city} onChange={(city) => set({ city })} maxLength={60} autoComplete="address-level2" autoFocus />{p.city && <Lever on={p.show.includes("city")} flip={(on) => set({ show: toggle(p.show, "city", on) })}>Show it on my page</Lever>}</> },
    { id: "birth", say: "When's your birthday? Month and day. I like to make a fuss, and I'd hate to miss it.", ready: Boolean(p.birth.month && p.birth.day), save: { birth: p.birth, show: p.show }, move: "cheer", body: <><BirthDay birth={p.birth} set={(birth) => set({ birth })} />{p.birth.month > 0 && p.birth.day > 0 && <><Lever on={p.show.includes("birthday")} flip={(on) => set({ show: toggle(p.show, "birthday", on) })}>Put it on my card and the calendar</Lever><Lever on={p.show.includes("stars")} flip={(on) => set({ show: toggle(p.show, "stars", on) })}>Show my star sign</Lever><p className="fine">Leave those off and only Brent and I know.</p></>}</> },
    { id: "socials", say: "Anywhere else folks can find you? Only what you feel like sharing.", skip: !p.snapchat && !p.instagram && !p.x && !p.youtube && !p.twitch, ready: true, save: { snapchat: p.snapchat, instagram: p.instagram, x: p.x, youtube: p.youtube, twitch: p.twitch, show: p.show }, move: "dance", body: <Socials p={p} set={set} /> },
    { id: "games", say: "You play anything? I'm unbeatable at standing still, and I can't even do that.", skip: !Object.values(p.games).some(Boolean), ready: true, save: { games: p.games, show: p.show }, move: "juggle", body: <Games p={p} set={set} /> },
    {
      id: "mini", say: `This is Georgie, ${n}. Everybody gets one. Runs on dust, talks in squeaks. Paint yours how you like.`, next: "That's my Georgie", ready: true, save: {}, move: "jets",
      body: <><div className="booth small"><MiniStage mini={mini} /><div className="acts"><button type="button" onClick={() => setMini({ ...EMPTY_MINI, ...shuffle(null) })}>Surprise me</button></div></div><Tints mini={mini} set={(c) => setMini((m) => ({ ...m, ...c }))} only={["paint", "trim", "glow"]} /><p className="fine">Hats, wings and wilder paint are earned once you're in.</p></>,
    },
    {
      id: "map", say: `There's a map of the whole squad, ${n}. Want a light on it?`, next: "Light me up", ready: true, save: { map: "on" }, move: "cheer",
      body: <><p className="soft">{`It sits at a random spot in ${p.show.includes("region") && p.region ? p.region : countryName(p.country)}, so nobody can tell from it where you really are.`} <span>If you'd like it on your real spot, you can pin it yourself later.</span></p><button className="b sec" onClick={() => void next(undefined, { map: "off" })}>Keep me off it</button></>,
    },
    {
      id: "rules", say: `Last thing, ${n}. House rules, and then we shake on it.`, next: "Shake on it", ready: true, save: { rules: true }, move: "bow",
      body: <><ul className="oath"><li>Be good to people. Roasting's fine when they're laughing too.</li><li>No hate, threats, stalking, scams or creeps. No second warning for those.</li><li>Be yourself. Don't ride under somebody else's name.</li><li>What people share here stays here.</li></ul><p className="fine">Brent can see your answers, so he knows who's on the porch. Members only see what you switched on. You can change or delete all of it later.</p></>,
    },
  ];
  const [i, setI] = useState(() => {
    // Back after a break: pick up at the first gap.
    const done: Record<string, boolean> = { adult: p.adult, callName: Boolean(p.callName), tiktok: Boolean(p.tiktok) || p.noTiktok, country: Boolean(p.country), region: Boolean(p.region), birth: Boolean(p.birth.month && p.birth.day) };
    const first = steps.findIndex((s) => !done[s.id]);
    return first < 0 ? 0 : first;
  });
  const s = steps[Math.min(i, steps.length - 1)];
  useEffect(() => { ask.current?.focus({ preventScroll: true }); }, [s.id]);

  const next = async (e?: FormEvent, save = s.save) => {
    e?.preventDefault();
    if (busy) return;
    if (!s.ready) return setTrouble(NOPE[s.id] ?? NOPE.callName);
    // Let go of the box before it's taken away, so the keyboard closes properly.
    (document.activeElement as HTMLElement | null)?.blur();
    setBusy(true);
    const r = s.id === "mini" ? await change({ look: { ...EMPTY_LOOK, mini } }) : await change({ profile: save });
    if (!r.ok) {
      setBusy(false);
      return setTrouble(r.error === "check" ? (NOPE[r.field ?? ""] ?? ERRORS.unavailable) : (ERRORS[r.error] ?? ERRORS.unavailable));
    }
    setP((o) => ({ ...o, ...save }));
    if (s.id !== "rules") {
      ride(s.move);
      setBusy(false);
      return setI(i + 1);
    }
    const done = await change({ done: true });
    if (done.ok) return onDone();
    setBusy(false);
    if (done.field === "mail") { const h = await loadHome(); if (h?.state === "new" && h.mail) return onMail(h.mail); }
    const gap = steps.findIndex((x) => x.id === done.field);
    if (gap >= 0) setI(gap);
    setTrouble(NOPE[done.field ?? ""] ?? ERRORS.unavailable);
  };
  if (young)
    return (
      <div>
        <p className="asks">Fair enough, partner. Come back when you are. I'll keep the light on.</p>
        <div className="stack"><button className="b pri" onClick={async () => { await change({ leave: "for good" }); await door({ do: "leave" }); onOut(); }}>Delete my account and go</button><button className="b sec" onClick={() => setYoung(false)}>Go back</button></div>
      </div>
    );
  return (
    <form onSubmit={(e: FormEvent) => void next(e)} className={`meeting q-${s.id}`} noValidate>
      <ol className="lamps" aria-label={`Question ${i + 1} of ${steps.length}`}>{steps.map((x, k) => <li key={x.id} className={k < i ? "lit" : k === i ? "now" : undefined} />)}</ol>
      <h2 className="asks" ref={ask} tabIndex={-1}><span key={s.id}>{s.say}</span></h2>
      <div className="answer" key={s.id}>{s.body}</div>
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      <div className="go">
        {i > 0 && <button type="button" className="b sec back" aria-label="Go back a question" onClick={() => { setI(i - 1); setTrouble(""); }}><Icon d="M15 4l-8 8 8 8" /></button>}
        <button className="b pri" disabled={busy}>{busy && s.id === "rules" ? "Opening the gate" : (s.next ?? (s.skip ? "Skip this one" : "That's right"))}</button>
      </div>
      {s.id === "adult" && <div className="ways"><button type="button" onClick={() => setYoung(true)}>I'm not 18 yet</button></div>}
    </form>
  );
}
