import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { countryName, REGIONS } from "../lib/home/places";
import { EMPTY_LOOK, EMPTY_MINI, EMPTY_PROFILE, type Home, type Mini, type Profile } from "../lib/home/shape";
import type { Move } from "../scene/world.js";
import { change, door, isPractice } from "./api";
import { Icon, Wordmark } from "./bits";
import { BirthDay, Box, countryOptions, Games, Lever, Socials, toggle, Wheel } from "./fields";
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
  const [key, setKey] = useState("");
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
        {key ? <SpareKey value={key} next={() => setKey("")} /> : who.state === "guest" ? (
          <Door onOpen={async (fresh, spare, username) => {
            if (spare) setKey(spare);
            if (fresh) setWho({ state: "new", username, profile: BLANK });
            else await through(false);
          }} />
        ) : <Meeting home={who} ride={(m) => trail.current?.ride(m)} onDone={() => through(true)} onOut={() => setWho({ state: "guest" })} />}
      </main>
    </div>
  );
}
const BLANK: Profile = EMPTY_PROFILE;

function Door({ onOpen }: { onOpen(fresh: boolean, key: string, username: string): Promise<void> }) {
  const [way, setWay] = useState<"join" | "enter" | "recover">("enter");
  const [f, setF] = useState({ email: "", username: "", password: "", key: "" });
  const [see, setSee] = useState(false);
  const [keep, setKeep] = useState(true);
  const [trouble, setTrouble] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem("been-here")) setWay("join");
    } catch {
      setWay("join");
    }
  }, []);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setTrouble("");
    const r = await door({ do: way, ...f, keep });
    setBusy(false);
    if (!r.ok) return setTrouble(ERRORS[r.error] ?? ERRORS.unavailable);
    try {
      localStorage.setItem("been-here", "1");
    } catch {
      // They'll just see the sign-up side first next time.
    }
    if (way === "recover") setF((o) => ({ ...o, password: "" }));
    await onOpen(way === "join", String(r.key ?? ""), f.username.trim().replace(/^@/, "").toLowerCase());
  };
  const head = { join: "New around here?", enter: "Welcome back", recover: "Use your spare key" }[way];
  return (
    <form onSubmit={go}>
      <h2>{head}</h2>
      {isPractice() && <p className="practice">This is a practice copy. Use any email you like: nothing leaves this device.</p>}
      <Box label={way === "enter" ? "Email or username" : "Email"} type={way === "enter" ? "text" : "email"} value={f.email} onChange={set("email")} autoComplete={way === "enter" ? "username" : "email"} autoCapitalize="none" required />
      {way === "join" && <Box label="Username" prefix="@" value={f.username} onChange={set("username")} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={21} required />}
      {way === "recover" && <Box label="Spare key" value={f.key} onChange={set("key")} autoComplete="off" autoCapitalize="characters" placeholder="ABCD-EFGH-JKLM-NPQR" required />}
      <Box label={way === "recover" ? "New password" : "Password"} type={see ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete={way === "enter" ? "current-password" : "new-password"} minLength={8} required />
      <div className="twin"><Lever on={keep} flip={setKeep}>Keep me signed in</Lever><Lever on={see} flip={setSee}>Show my password</Lever></div>
      {!keep && <p className="fine">You'll be logged out when you close your browser. Good for a shared computer.</p>}
      {trouble && <p className="trouble" role="alert">{trouble}</p>}
      <button className="b pri" disabled={busy}>{busy ? "One moment" : { join: "Make my account", enter: "Log in", recover: "Change my password" }[way]}</button>
      <div className="ways">
        {way !== "join" && <button type="button" onClick={() => { setWay("join"); setTrouble(""); }}>I'm new here</button>}
        {way !== "enter" && <button type="button" onClick={() => { setWay("enter"); setTrouble(""); }}>I already have an account</button>}
        {way === "enter" && <button type="button" onClick={() => { setWay("recover"); setTrouble(""); }}>I forgot my password</button>}
      </div>
    </form>
  );
}

function SpareKey({ value, next }: { value: string; next(): void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <h2>Take the spare key</h2>
      <p>If you ever forget your password, this gets you back in. It's the only way, partner, and I can't show it twice.</p>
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
function Meeting({ home, ride, onDone, onOut }: { home: Extract<Home, { state: "new" }>; ride(m?: Move): void; onDone(): Promise<void>; onOut(): void }) {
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
    { id: "birth", say: "When's your birthday? I like to make a fuss. Day and month'll do.", skip: !p.birth.month, ready: true, save: { birth: p.birth, show: p.show }, move: "cheer", body: <><BirthDay birth={p.birth} set={(birth) => set({ birth })} />{p.birth.month > 0 && <><Lever on={p.show.includes("birthday")} flip={(on) => set({ show: toggle(p.show, "birthday", on) })}>Put it on my card and the calendar</Lever><Lever on={p.show.includes("stars")} flip={(on) => set({ show: toggle(p.show, "stars", on) })}>Show my star sign</Lever></>}<p className="fine">Nobody ever sees a year.</p></> },
    { id: "socials", say: "Anywhere else folks can find you? Only what you feel like sharing.", skip: !p.snapchat && !p.instagram && !p.x && !p.youtube && !p.twitch, ready: true, save: { snapchat: p.snapchat, instagram: p.instagram, x: p.x, youtube: p.youtube, twitch: p.twitch, show: p.show }, move: "dance", body: <Socials p={p} set={set} /> },
    { id: "games", say: "You play anything? I'm unbeatable at standing still, and I can't even do that.", skip: !Object.values(p.games).some(Boolean), ready: true, save: { games: p.games, show: p.show }, move: "juggle", body: <Games p={p} set={set} /> },
    {
      id: "mini", say: `This is Georgie, ${n}. Everybody gets one. Runs on dust, talks in squeaks. Paint yours how you like.`, next: "That's my Georgie", ready: true, save: {}, move: "jets",
      body: <><div className="booth small"><MiniStage mini={mini} /><div className="acts"><button type="button" onClick={() => setMini({ ...EMPTY_MINI, ...shuffle(null) })}>Surprise me</button></div></div><Tints mini={mini} set={(c) => setMini((m) => ({ ...m, ...c }))} only={["paint", "trim", "glow"]} /><p className="fine">Hats, wings and wilder paint are earned once you're in.</p></>,
    },
    {
      id: "map", say: `There's a map of the whole squad, ${n}. Want a light on it?`, next: "Light me up", ready: true, save: { map: "on" }, move: "cheer",
      body: <><p className="soft">It sits somewhere near {p.show.includes("city") && p.city ? "your town" : p.show.includes("region") && p.region ? p.region : countryName(p.country)}, never on your street.</p><button className="b sec" onClick={() => void next(undefined, { map: "off" })}>Keep me off it</button></>,
    },
    {
      id: "rules", say: `Last thing, ${n}. House rules, and then we shake on it.`, next: "Shake on it", ready: true, save: { rules: true }, move: "bow",
      body: <><ul className="oath"><li>Be good to people. Roasting's fine when they're laughing too.</li><li>No hate, threats, stalking, scams or creeps. No second warning for those.</li><li>Be yourself. Don't ride under somebody else's name.</li><li>What people share here stays here.</li></ul><p className="fine">Brent can see your answers, so he knows who's on the porch. Members only see what you switched on. You can change or delete all of it later.</p></>,
    },
  ];
  const [i, setI] = useState(() => {
    // Back after a break: pick up at the first gap.
    const done: Record<string, boolean> = { adult: p.adult, callName: Boolean(p.callName), tiktok: Boolean(p.tiktok) || p.noTiktok, country: Boolean(p.country), region: Boolean(p.region) };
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
