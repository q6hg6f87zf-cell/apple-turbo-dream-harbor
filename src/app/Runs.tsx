import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { GATHERS, MOST_HOPS, STAY, type Deed, type Guest, type Out, type Race, type Who } from "../lib/home/dash";
import type { Mini } from "../lib/home/shape";
import { whosOn } from "./api";
import { Face, Icon, MiniPic } from "./bits";
import { sound, speak } from "./chirps";
import type { Visitor } from "./guest";
import { tr } from "./lang";
import type { Loose } from "./roaming";
import { ask, callHome, catchHim, deed, here, passTo, sendTo, startRun, stopRun, until, useBeat, useRuns, type Yard } from "./between";
import { shower } from "./shower";
import { buzz } from "./sound";

/**
 * Georgie going from phone to phone, and everything you see of it: picking who he's off to, the little phone that shows you how
 * he's getting on, somebody else's turning up on yours, and Brent's going round the lot of you at once.
 */
type Plug = { edge(side: -1 | 1): boolean; left(side: -1 | 1, high: number): void };
/** What Georgie on the Home Screen needs to know, without the whole page being drawn again every time somebody asks. */
export function useYard(on: boolean, owner: boolean): Yard & { loose: Loose | null; plug: { current: Plug } } {
  const plug = useRef<Plug>({ edge: () => false, left: () => undefined });
  const [loose, him] = useState<Loose | null>(null);
  const some = useSyncExternalStore(someone.listen, someone.open, () => false);
  const calls = useMemo(() => ({ edge: (s: -1 | 1) => plug.current.edge(s), left: (s: -1 | 1, h: number) => plug.current.left(s, h) }), []);
  return { ...calls, him, loose, plug, open: on && (some || owner) };
}
/** Whether there's anybody he could go and see. */
const someone = (() => { let is = false; const ears = new Set<() => void>(); return { open: () => is, listen(f: () => void) { ears.add(f); return () => { ears.delete(f); }; }, set(v: boolean) { if (v === is) return; is = v; ears.forEach((f) => f()); } }; })();

const voice = (u: string) => { let h = 3; for (const c of u) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 1 + (h % 6); };
const theirs = (s: string, name: string) => tr(s).replace("{0}", name);
/** "Sarah, Tuck and Wren". */
const names = (all: string[]) => { const u = [...new Set(all)]; try { return new Intl.ListFormat(document.documentElement.lang || "en", { type: "conjunction" }).format(u); } catch { return u.join(", "); } };
/** What went on while he was there, said once at the end. */
function story(did: Deed[]): string {
  const [f, s, d] = [did.includes("five"), did.includes("speck"), did.includes("dance")];
  return f && s && d ? "A high five, a speck of dust and a dance. He got the works." : f && s ? "They had a high five, and he got fed a speck of dust." : f && d ? "They had a high five and a dance." : s && d ? "He got fed a speck of dust, and they had a dance." : f ? "They had a high five." : s ? "He got fed a speck of dust." : d ? "They had a dance." : "He had a good look round.";
}
const told = (k: string) => { try { return localStorage.getItem(k) === "1"; } catch { return true; } };
const tell = (k: string) => { try { localStorage.setItem(k, "1"); } catch { /* They'll hear it again, then. */ } };
const clockOf = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** Somebody's phone, with whoever's on it stood along the bottom. */
function Handset({ on, glow, wide, children, className = "" }: { on: Mini[]; glow: string; wide: number; children?: ReactNode; className?: string }) {
  return <i className={`grphone ${className}`} style={{ "--w": `${wide}px`, "--glow": glow } as CSSProperties} aria-hidden="true"><i className="grstars" /><i className="grline" />{on.map((m, i) => <span key={i} className={`grwho n${i}`}><MiniPic mini={m} kind="stand" px={260} /></span>)}{children}</i>;
}

// ---- who's he going to see? ----
type Pick = { side: -1 | 1; high: number; /** Somebody else's, being sent on from here. */ guest?: Guest };
function Picker({ pick, mini, owner, about, choose, everybody, close }: { pick: Pick; mini: Mini; owner: boolean; about: number; choose(w: Who): Promise<string>; everybody(secs: number, tell: boolean): Promise<string>; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<(Who & { busy: boolean })[] | null>(null);
  const [going, setGoing] = useState("");
  const [oops, setOops] = useState("");
  const look = useCallback(async () => { const w = await whosOn(); setAll(w.filter((x) => x.u !== pick.guest?.who.u)); }, [pick.guest?.who.u]);
  useEffect(() => { box.current?.showModal(); void look(); const t = setInterval(() => void look(), 6000); return () => clearInterval(t); }, [look]);
  const send = async (w: Who) => {
    if (going) return;
    setGoing(w.u); setOops("");
    sound("whoosh", 0.4);
    const [why] = await Promise.all([choose(w), new Promise((ok) => setTimeout(ok, 620))]);
    if (!why) return box.current?.close();
    setGoing(""); setOops(why); void look();
  };
  const him = pick.guest?.who.mini ?? mini;
  const none = all !== null && !all.length;
  return (
    <dialog ref={box} className="lore grpick" aria-labelledby="grh" onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>
      <h2 id="grh">{pick.guest ? theirs("Where's {0}'s Georgie off to next?", pick.guest.who.name) : "Who's he off to see?"}</h2>
      <p>{none ? (owner && !pick.guest ? "There's nobody on their home screen this minute. You can still call everybody in." : "They've all just gone. He'll come back in.") : all?.length === 1 ? theirs("{0}'s on right now. Tap the phone and he's there.", all[0].name) : "They're all on right now. Tap a phone and he's there."}</p>
      {oops && <p className="groops" role="alert">{oops}</p>}
      {owner && !pick.guest && <Everybody mini={mini} n={all?.length ?? about} go={async (s, t) => { const why = await everybody(s, t); if (why) setOops(why); else box.current?.close(); }} />}
      {!none && <ul className={`grphones${going ? " off" : ""}`}>
        {(all ?? Array.from({ length: Math.min(6, Math.max(1, about)) }, () => null)).map((w, i) => w ? (
          <li key={w.u}><button type="button" disabled={w.busy || Boolean(going)} className={going === w.u ? "sel" : ""} onClick={() => void send(w)} aria-label={w.busy ? theirs("{0} has got company", w.name) : theirs("Send him to {0}'s phone", w.name)}>
            <Handset on={[w.mini]} glow={w.mini.glow} wide={78}>{going === w.u && <span className="grwho fly" style={{ "--from": pick.side } as CSSProperties}><MiniPic mini={him} kind="stand" px={260} /></span>}</Handset>
            <b translate="no">{w.name}</b>{w.busy && <small>Has company</small>}
          </button></li>
        ) : <li key={i} className="grsoon"><i className="grphone" style={{ "--w": "78px", "--glow": "#6f86d8" } as CSSProperties} /></li>)}
      </ul>}
      <form method="dialog"><button className="b sec">{pick.guest ? "Keep him here" : "Never mind"}</button></form>
    </dialog>
  );
}
/** Brent's own: off round every phone there is. */
export function Everybody({ mini, n, go }: { mini?: Mini; n: number; go(secs: number, tell: boolean): void | Promise<void> }) {
  const [secs, setSecs] = useState<number>(60);
  const [alerts, setAlerts] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <section className={mini ? "grall" : "grall plain"}>
      {mini && <MiniPic mini={mini} px={176} />}
      <div><b>Round everybody at once</b><small>{n ? tr(n === 1 ? "{0} other on their home screen now" : "{0} others on their home screens now").replace("{0}", String(n)) : "Give them a minute to get here"}</small></div>
      <div className="grsecs" role="radiogroup" aria-label="How long they've got to get here">{GATHERS.map((g) => <button key={g} type="button" role="radio" aria-checked={secs === g} onClick={() => setSecs(g)}>{`${g / 60} min`}</button>)}</div>
      <label className="grtell"><input type="checkbox" checked={alerts} onChange={(e: { target: HTMLInputElement }) => setAlerts(e.target.checked)} /><span>Tell everybody with alerts on</span></label>
      <button type="button" className="b pri" disabled={busy} onClick={async () => { setBusy(true); await go(secs, alerts); setBusy(false); }}>Start the clock</button>
    </section>
  );
}
/** The same thing from the desk. It takes him to his home screen, because that's where it all happens. */
export function DeskRun({ go, say }: { go(p: string): void; say(line: string): void }) {
  const b = useBeat();
  const on = b?.race && b.race.how !== "done";
  return on ? <div className="stack"><button className="b sec" onClick={() => void stopRun().then(() => say("Called it off, boss."))}>Call it off</button></div>
    : <Everybody n={b?.about ?? 0} go={async (s, t) => { const w = why(await startRun(s, t)); say(w || "Clock's running, boss."); if (!w) go("home"); }} />;
}
const WHY: Record<string, string> = { nobody: "They've just gone. Try somebody else.", busy: "Somebody got there first. Try another.", out: "He's already out.", asleep: "He hasn't got the dust for it. Pour him some first.", slow: "He's worn out. Give him a little while.", enough: "He's had enough for one trip. Send him home.", already: "There's one on already." };
const why = (r: { ok: boolean; error?: string }) => (r.ok ? "" : WHY[r.error ?? ""] ?? "That didn't go through. Try again.");

type Props = { mini: Mini; u: string; owner: boolean; yard: ReturnType<typeof useYard>; /** Looking at the Home Screen, with nothing over it. */ front: boolean; /** He's allowed out, and other people's are allowed in. */ roam: boolean; drops: boolean; still: boolean; /** Away on a trip, or no dust. */ stuck: "" | "trip" | "dust"; say(line: string): void; paid(): void; goHome(): void };
export function Runs({ mini, u, owner, yard, front, roam, drops, still, stuck, say, paid, goHome }: Props) {
  const b = useBeat();
  useRuns(front);
  const calm = still || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const him = yard.loose;
  const [pick, setPick] = useState<Pick | null>(null);
  const [back, setBack] = useState<{ out: Out; missed: boolean } | null>(null);
  const [tip, setTip] = useState(false);
  const room = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const out = b?.out ?? null;
  const race = b?.race ?? null;
  const abroad = out && (out.how === "going" || out.how === "there") ? out : null;
  useEffect(() => { someone.set(Boolean(b && b.about > 0 && !abroad && !race)); }, [b, abroad, race]);
  const at = useRef({ front, calm, owner, b, him, pick, abroad, race, stuck });
  at.current = { front, calm, owner, b, him, pick, abroad, race, stuck };

  // ---- yours, off somewhere ----
  /** The side he went out of, and how high. He comes back the way he went. */
  const door = useRef<{ side: -1 | 1; high: number; proud: boolean; until: number }>({ side: 1, high: 0.8, proud: false, until: 0 });
  const nobody = useRef(false);
  yard.plug.current = {
    edge(side) {
      void side;
      const a = at.current;
      const ok = roam && !a.abroad && !a.race && !a.pick && ((a.b?.about ?? 0) > 0 || owner);
      // He's just gone nose first into the glass, so say why. Once is plenty.
      if (!ok && !nobody.current && !a.race) { nobody.current = true; setTimeout(() => say("Nobody else is on their home screen just now. When somebody is, that's the way to their phone."), 900); }
      if (ok) door.current.until = Date.now() + 1500;
      return ok;
    },
    left(side, high) { door.current = { side, high, proud: false, until: 0 }; if (!at.current.race) setPick({ side, high }); },
  };
  /** Brent's own, while he's going round everybody. */
  const mineRuns = race?.by.u === u && race.how === "on";
  useEffect(() => {
    if (!him) return;
    const d = door.current;
    if (Date.now() < d.until) return;
    const gone = Boolean(pick && !pick.guest) || Boolean(abroad) || mineRuns;
    if (gone && !him.away()) {
      if (mineRuns && front && !calm) { d.until = Date.now() + 1800; d.side = 1; him.leave(1); } else him.out(true);
    } else if (!gone && him.away()) { him.out(false, d.side, d.high, d.proud); d.proud = false; }
  }, [him, pick, abroad?.id, mineRuns, front, b]);
  // Home again. Said once for each time he goes.
  const greeted = useRef("");
  useEffect(() => {
    if (!out || (out.how !== "done" && out.how !== "missed") || greeted.current === out.trip) return;
    let seen = false;
    try { seen = sessionStorage.getItem("georgie-back") === out.trip; sessionStorage.setItem("georgie-back", out.trip); } catch { /* It'll say so twice at the worst. */ }
    greeted.current = out.trip;
    if (seen) return;
    door.current.proud = out.how === "done";
    setBack({ out, missed: !out.been.length });
    if (out.dust) paid();
  }, [out]);
  useEffect(() => { if (!back || !front) return; const t = setTimeout(() => setBack(null), 9000); return () => clearTimeout(t); }, [back, front]);
  const choose = async (w: Who): Promise<string> => {
    const p = pick!;
    if (p.guest) { const r = await passTo(p.guest.id, w, p.side, p.high); if (r.ok) visit.current?.go(p.side); return why(r); }
    if (at.current.stuck) return WHY[at.current.stuck === "dust" ? "asleep" : "out"];
    door.current.side = p.side;
    return why(await sendTo(w, p.side, p.high));
  };

  // ---- somebody else's, here ----
  const guest = b?.guest ?? null;
  const visit = useRef<{ id: number; v: Visitor | null; go(side: -1 | 1): void } | null>(null);
  const [host, setHost] = useState<Guest | null>(null);
  const [playing, setPlaying] = useState<Deed | "">("");
  const [won, setWon] = useState(0);
  useEffect(() => {
    if (!guest || visit.current?.id === guest.id || !front || until(guest.leaves) < 2500 || !room.current) return;
    const who = voice(guest.who.u);
    let bye = false;
    const mine: NonNullable<typeof visit.current> = {
      id: guest.id, v: null,
      go(side) {
        if (bye) return;
        bye = true;
        setHost((h) => (h?.id === guest.id ? null : h));
        setPick((p) => (p?.guest?.id === guest.id ? null : p));
        const v = mine.v;
        if (!v) return;
        if (!at.current.front) return v.dispose();
        void v.leave(side).then(() => setTimeout(() => v.dispose(), 1300));
      },
    };
    visit.current?.go(1);
    visit.current = mine;
    setWon(0);
    void (async () => {
      try {
        const { callIn } = await import("./guest");
        const v = await callIn(room.current!, {
          look: guest.who.mini, name: theirs("{0}'s Georgie", guest.who.name), habits: guest.habits, calm: at.current.calm,
          home: () => at.current.him, tapped: () => { speak("giggle", who); },
          noise(n) {
            if (n === "in") sound("whoosh", 0.7); else if (n === "land") { sound("land", 0.4); buzz(9); } else if (n === "skid") sound("skid"); else if (n === "hop") sound("hop", undefined, 0.7);
            else if (n === "hello") speak("hello", who); else if (n === "clink") { sound("ding", 5, 0.8); speak("yes", who); buzz(12); } else if (n === "eat") { sound("crunch"); speak("happy", who); } else if (n === "out") speak("love", who); else if (n === "whoosh") sound("whoosh", 0.3);
          },
        }, () => at.current.him?.spots() ?? []);
        if (bye) return v.dispose();
        mine.v = v;
        if (/^(localhost|127\.)/.test(location.hostname)) (window as unknown as { visitor?: Visitor }).visitor = v;
        v.show(at.current.front);
        v.arrive(guest.side, guest.high);
        setHost(guest);
      } catch (e) { if (/^(localhost|127\.)/.test(location.hostname)) console.warn("visitor", e); setHost(guest); }
    })();
  }, [guest?.id, front]);
  useEffect(() => { visit.current?.v?.show(front); }, [front]);
  // His time's up, or somebody's called him home early.
  useEffect(() => {
    const v = visit.current;
    if (!v) return;
    if (!guest) return void (until(host?.leaves ?? 0) < 28_000 && v.go(-door.current.side as -1 | 1));
    if (guest.id !== v.id) return;
    const t = setTimeout(() => v.go(guest.side), Math.max(0, until(guest.leaves)));
    return () => clearTimeout(t);
  }, [guest?.id, guest?.leaves, host?.id]);
  useEffect(() => () => visit.current?.v?.dispose(), []);
  const together = async (kind: Deed) => {
    if (playing || !host) return;
    setPlaying(kind);
    visit.current?.v?.do(kind);
    const r = await deed(host.id, kind);
    void ask();
    if (r.ok && r.dust) { setWon(r.dust); sound("ding", 3, 0.6); paid(); }
    setTimeout(() => setPlaying(""), kind === "dance" ? 3300 : 2600);
  };

  // ---- the first time there's anybody to send him to ----
  useEffect(() => {
    if (!front || !him || calm || stuck || tip || race || abroad || host || pick || back || !roam || !(b && b.about > 0) || told("georgie-ran") || !told("georgie-told")) return;
    const t = setInterval(() => { if (document.querySelector("dialog[open],.toast,.feelcard,.dustcard,.os.atglass,.os.lampout,.giftwaits")) return; tell("georgie-ran"); setTip(true); him.go("sit", undefined, 9); }, 9000);
    return () => clearInterval(t);
  }, [front, him, calm, stuck, tip, race, abroad, host, pick, back, roam, b === null, (b?.about ?? 0) > 0]);
  useEffect(() => { if (!front || race || host || abroad) setTip(false); }, [front, race, host, abroad]);

  /** When he's off. It moves if they're getting on. */
  const ends = guest && host && guest.id === host.id ? guest.leaves : host?.leaves ?? 0;
  const card = race ? null : host ? "guest" : back && front ? "back" : tip ? "tip" : null;
  return (
    <>
      <div className={front ? "grroom" : "grroom away"} ref={room} />
      {abroad && front && !race && <Abroad out={abroad} mini={mini} him={him} />}
      <div className="grtrack nobody" ref={track} />
      {race && <TheRun race={race} u={u} owner={owner} mini={mini} front={front} calm={calm} drops={drops && roam} him={him} track={track} paid={paid} goHome={goHome} spots={() => at.current.him?.spots() ?? []} home={() => at.current.him} />}
      {card === "guest" && front && host && (
        <section className="grcard" aria-label={theirs("{0}'s Georgie", host.who.name)}>
          <Face u={host.who.u} face={host.who.face} mini={host.who.mini} />
          <div><b>{theirs("{0}'s Georgie", host.who.name)}</b><small>{won ? tr("+{0} Moon Dust for you both").replace("{0}", String(won)) : host.by ? theirs("{0} sent him over", host.by) : "Dropped in to see you"}</small></div>
          <span>
            <button type="button" className="b pri" disabled={Boolean(playing)} aria-pressed={playing === "five"} onClick={() => void together("five")}>High five</button>
            <button type="button" className="b sec" disabled={Boolean(playing)} aria-pressed={playing === "speck"} onClick={() => void together("speck")}>Feed him</button>
            <button type="button" className="b sec" disabled={Boolean(playing)} aria-pressed={playing === "dance"} onClick={() => void together("dance")}>Dance</button>
            {(b?.about ?? 0) > 1 && host.hop < MOST_HOPS && <button type="button" className="b sec grnext" aria-label="Send him on to somebody else" onClick={() => setPick({ side: 1, high: 0.8, guest: host })}><Icon d="M12.500 3.500h5a1.500 1.500 0 0 1 1.500 1.500v14a1.500 1.500 0 0 1-1.500 1.500h-5M3.500 12h10M10 8.500l3.500 3.500-3.500 3.500" /></button>}
          </span>
          <button type="button" className="grx" aria-label="Send him home" onClick={() => { visit.current?.go(-host.side as -1 | 1); void callHome(host.id); }}><Icon d="M7 7l10 10M17 7L7 17" /></button>
          <i className="grleft" style={{ animationDuration: `${Math.max(0, until(ends))}ms`, "--left": Math.min(1, Math.max(0, until(ends)) / STAY) } as CSSProperties} key={`${host.id}-${ends}`} />
        </section>
      )}
      {card === "back" && back && (
        <section className="grcard" role="status">
          <MiniPic mini={mini} px={176} />
          <div><b>{back.missed ? theirs("Nobody came to the door at {0}'s", back.out.at.name) : back.out.been.length > 1 ? theirs("He's been to see {0}", names(back.out.been)) : theirs("He's back from {0}'s", back.out.been[0])}</b><small>{back.missed ? "He waited a bit, then turned round and came home." : tr(story(back.out.did))}</small>{back.out.dust > 0 && <em>{tr("+{0} Moon Dust").replace("{0}", String(back.out.dust))}</em>}</div>
          <button type="button" className="grx" aria-label="Close" onClick={() => setBack(null)}><Icon d="M7 7l10 10M17 7L7 17" /></button>
        </section>
      )}
      {card === "tip" && front && (
        <section className="grcard" role="dialog" aria-label="He can go and see somebody">
          <Handset on={[mini]} glow={mini.glow} wide={44} className="grtip" />
          <div><b>He can go and see somebody</b><small>There's somebody else on right now. Flick him off the side of your screen and he'll turn up on theirs.</small></div>
          <span><button type="button" className="b pri" onClick={() => { setTip(false); him?.leave(1); }}>Show me who's on</button><button type="button" className="b sec" onClick={() => setTip(false)}>Got it</button></span>
        </section>
      )}
      {pick && <Picker pick={pick} mini={mini} owner={owner} about={b?.about ?? 0} choose={choose} everybody={async (s, t) => why(await startRun(s, t))} close={() => setPick(null)} />}
    </>
  );
}

/** Where he's got to: a little phone stood on your dock, with him on it. */
function Abroad({ out, mini, him }: { out: Out; mini: Mini; him: Loose | null }) {
  // Wherever the dock is, which isn't always the bottom right.
  const [spot, setSpot] = useState<{ right: number; bottom: number } | undefined>(undefined);
  useEffect(() => { const see = () => { const d = him?.spots().find((p) => p.kind === "dock"); if (d) setSpot({ right: Math.max(8, innerWidth - d.r - 8), bottom: Math.max(0, innerHeight - d.y) }); }; see(); addEventListener("resize", see); return () => removeEventListener("resize", see); }, [him]);
  const [open, setOpen] = useState(false);
  const [news, setNews] = useState("");
  const n = out.did.length;
  useEffect(() => { if (!n || out.how !== "there") return; const d = out.did[n - 1]; setNews(d); sound("twinkle", d === "five" ? 2 : d === "speck" ? 0 : 4, 0.6); const t = setTimeout(() => setNews(""), 3200); return () => clearTimeout(t); }, [n]);
  const line = out.how === "going" ? theirs("Off to {0}'s", out.at.name) : news ? tr(news === "five" ? "High five!" : news === "speck" ? "Yum, dust" : "Dancing") : theirs("At {0}'s", out.at.name);
  return (
    <div className={`grsign ${out.how}${news ? ` ${news}` : ""}`} style={spot}>
      {open && <button type="button" className="b sec" onClick={() => { setOpen(false); void callHome(out.id); }}>Call him home</button>}
      <button type="button" className="grsign-b" onClick={() => setOpen(!open)} aria-expanded={open}>
        <b role="status">{line}</b>
        <Handset on={[out.at.mini]} glow={out.at.mini.glow} wide={58} key={out.id}><span className="grwho grours" style={{ "--from": out.side } as CSSProperties}><MiniPic mini={mini} kind="stand" px={260} /></span></Handset>
      </button>
    </div>
  );
}

// ---- everybody at once ----
type Stop = Race["line"][number] & { key: string };
function TheRun({ race, u, owner, mini, front, calm, drops, him, track, paid, goHome, spots, home }: { race: Race; u: string; owner: boolean; mini: Mini; front: boolean; calm: boolean; drops: boolean; him: Loose | null; track: { current: HTMLDivElement | null }; paid(): void; goHome(): void; spots(): ReturnType<Loose["spots"]>; home(): Loose | null }) {
  const [, tick] = useState(0);
  const boss = race.by.u === u;
  const me = race.me;
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t); }, []);
  const now = Date.now();
  const toStart = here(race.starts) - now;
  // ---- the last three seconds ----
  const beeped = useRef(0);
  const last = Math.ceil(toStart / 1000);
  useEffect(() => { if (race.how !== "gather" || last < 1 || last > 3 || beeped.current === last) return; beeped.current = last; sound("count", 0, 0.8); buzz(6); }, [last, race.how]);
  // ---- him, going past ----
  const racer = useRef<Visitor | null>(null);
  const [got, setGot] = useState(false);
  const [past, setPast] = useState<"" | "here" | "gone">("");
  const near = race.how === "on" || (race.how === "gather" && toStart < 25_000);
  const live = useRef({ race, spots, home, paid });
  live.current = { race, spots, home, paid };
  useEffect(() => {
    if (!near || !track.current || boss) return;
    let dead = false;
    let mine: Visitor | null = null;
    void (async () => {
      try {
        const { callIn } = await import("./guest");
        const v = await callIn(track.current!, {
          look: race.by.mini, name: "", habits: [], calm, home: () => live.current.home(),
          tapped() { setGot((g) => { if (!g) { v.got(); buzz(30); void catchHim(live.current.race.id).then(() => ask()); } return true; }); },
          noise(n) { if (n === "hop") sound("hop", undefined, 0.8); else if (n === "wow") { sound("win", 0, 0.7); speak("wow", 0); } },
        }, () => live.current.spots());
        if (dead) return v.dispose();
        mine = v;
        racer.current = v;
        if (/^(localhost|127\.)/.test(location.hostname)) (window as unknown as { racer?: Visitor }).racer = v;
        tick((n) => n + 1);
      } catch { /* No 3D here. He'll go by unseen, and they still get their share. */ }
    })();
    return () => { dead = true; mine?.dispose(); racer.current = null; };
  }, [near, race.id, boss]);
  const ready = Boolean(racer.current);
  useEffect(() => {
    if (!me?.at || race.how !== "on" || past) return;
    const from = here(me.at);
    if (from + race.step < Date.now() + 700) return setPast("gone");
    const t = setTimeout(() => {
      setPast("here");
      sound("whoosh", 0.2); sound("comet", undefined, 0.8); buzz(14);
      live.current.home()?.act("wave", "!");
      void racer.current?.dash(from, race.step);
      setTimeout(() => setPast("gone"), Math.max(0, from + race.step - Date.now()));
    }, Math.max(0, from - Date.now() - 30));
    return () => clearTimeout(t);
  }, [me?.at, race.how, race.step, past === "", ready]);
  // ---- home, and what he's got ----
  const [home1, setHome1] = useState(false);
  const ended = race.how === "on" || race.how === "done" ? here(race.ends) - now : Infinity;
  const rained = useRef("");
  useEffect(() => {
    if (race.how === "gather" || !(me || boss) || rained.current === race.id) return;
    const wait = here(race.ends) - Date.now();
    if (wait < -9000) { rained.current = race.id; return; }
    const t = setTimeout(() => { rained.current = race.id; setHome1(true); sound("bells"); sound("shimmer"); buzz(20); if (!calm) shower(() => document.querySelector<HTMLElement>(".grwin .dustjar")); void ask().then(() => live.current.paid()); }, Math.max(0, wait));
    return () => clearTimeout(t);
  }, [race.how, race.ends, race.id, Boolean(me)]);
  useEffect(() => { if (race.how === "done" && me?.dust) paid(); }, [race.how, me?.dust]);

  const caught = me?.caught || got;
  const [shut, setShut] = useState(false);
  if (home1 && !shut) return <Won race={race} boss={boss} caught={Boolean(caught)} calm={calm} close={() => setShut(true)} />;
  if (race.how === "done" || ended < 0) return null;
  const stop = owner && <button type="button" className="grx" aria-label="Call it off" onClick={() => void stopRun()}><Icon d="M7 7l10 10M17 7L7 17" /></button>;
  if (race.how === "gather") {
    if (!me && !boss && !front) return <button type="button" className="grpill" onClick={goHome}><MiniPic mini={race.by.mini} px={176} /><b>{tr("{0}'s Georgie is going round").replace("{0}", race.by.name)}</b><span>{clockOf(toStart)}</span></button>;
    if (!front && !boss) return <div className="grpill" role="status"><MiniPic mini={race.by.mini} px={176} /><b>Go to your home screen or he'll miss you</b><span>{clockOf(toStart)}</span></div>;
    return (
      <section className="grcard grrun" aria-label="The big run">
        <MiniPic mini={race.by.mini} px={176} />
        <div><b>{boss ? "Yours is going round everybody" : theirs("{0}'s Georgie is coming through", race.by.name)}</b><small>{boss ? "He'll be on every phone, one after another, and back to you with what he's got." : !drops ? "You've got visits switched off, so he'll go round you." : "He'll tear across everybody's phone. Tap him when he gets to yours."}</small></div>
        <time className="grclock" aria-label="Till he sets off">{clockOf(toStart)}</time>
        <Crowd line={race.line} n={race.n} />
        {stop}
      </section>
    );
  }
  const toMe = me?.at ? here(me.at) - now : 0;
  const left = Math.ceil(toMe / race.step);
  const line = past === "here" ? (caught ? "You got him!" : "Tap him!") : caught ? "You got him!" : past === "gone" ? "He got past you" : me?.at ? (toStart > -3400 && left > 1 ? "He's off!" : left <= 1 ? "You're next. Get ready to tap him" : tr("{0} phones till yours").replace("{0}", String(left))) : boss ? "He's on his way round" : "He's on his way round";
  if (!front && !me && !boss) return null;
  return (
    <section className={`grcard grrun on${past === "here" ? " here" : ""}`} aria-label="The big run">
      <div className="grsay"><b role="status">{line}</b><small>{tr("{0} of {1} have got him").replace("{0}", String(race.caught)).replace("{1}", String(race.n))}</small></div>
      <Track race={race} mini={boss ? mini : race.by.mini} u={u} got={Boolean(caught)} />
      {stop}
    </section>
  );
}
/** Just him, with nothing sat on the corner of the picture. */
const bare = (m: Mini): Mini => ({ ...m, perch: undefined, plate: undefined });
function Crowd({ line, n }: { line: Race["line"]; n: number }) {
  return <div className="grcrowd">{line.slice(0, 9).map((p, i) => <span key={p.u || `q${i}`}><Face u={p.u} face={p.face} mini={bare(p.mini)} /></span>)}<b>{n ? tr(n === 1 ? "{0} in line" : "{0} in line").replace("{0}", String(n)) : "Waiting for the first one"}</b></div>;
}
/** Everybody in the order he's getting to them, with him going along the top. */
function Track({ race, mini, u, got }: { race: Race; mini: Mini; u: string; got: boolean }) {
  const all = useRef(new Map<string, Stop>());
  race.line.filter((p) => p.at).forEach((p, i) => { const key = p.u ? p.u : `${p.at}-${i}`; const was = all.current.get(key); all.current.set(key, { ...p, key, caught: p.caught || Boolean(was?.caught) || (p.u === u && got) }); });
  const stops = [...all.current.values()].sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
  const now = Date.now();
  let on = -1;
  stops.forEach((p, i) => { if (here(p.at) <= now) on = i; });
  const W = 56;
  const home = here(race.ends) - 1800 <= now;
  return (
    <div className="grline2" translate="no">
      <div style={{ transform: `translateX(${-Math.max(0, on - 1) * W}px)` }}>
        {stops.map((p, i) => <span key={p.key} className={`${i < on ? "done" : i === on ? "now" : "next"}${p.caught ? " got" : ""}${p.u === u ? " me" : ""}`}><Face u={p.u} face={p.face} mini={bare(p.mini)} /><small>{p.u === u ? tr("You") : p.name}</small></span>)}
        <i className="grhim" key={on} style={{ transform: `translateX(${(home ? stops.length : on) * W}px)`, "--w": `${W}px` } as CSSProperties}><MiniPic mini={mini} px={176} /></i>
      </div>
    </div>
  );
}
/** Everybody's phone, the same second. */
function Won({ race, boss, caught, calm, close }: { race: Race; boss: boolean; caught: boolean; calm: boolean; close(): void }) {
  const done = race.how === "done";
  const n = boss ? race.dust : race.me?.dust ?? 0;
  const [up, setUp] = useState(0);
  // It counts up as the dust goes in, and not before.
  const [falls] = useState(() => Date.now() + (calm ? 200 : 3150));
  useEffect(() => { if (!done || !n) return; const from = Math.max(falls, Date.now() + 100); const t = setInterval(() => { const k = Math.min(1, Math.max(0, (Date.now() - from) / 1400)); setUp(Math.round(n * k)); if (k >= 1) clearInterval(t); }, 40); return () => clearInterval(t); }, [done, n]);
  useEffect(() => { const t = setTimeout(close, 16_000); return () => clearTimeout(t); }, []);
  const all = race.n > 0 && race.caught >= race.n;
  return (
    <section className="grwin" role="dialog" aria-label="He's home">
      <i className="grrays" aria-hidden="true" />
      <i className="dustjar" style={{ "--full": done && n ? 0.08 + 0.92 * (up / n) : 0.08, width: 84, height: 101 } as CSSProperties} aria-hidden="true"><i /></i>
      <h2>{!race.n ? "He's back already" : all ? "Everybody got him!" : theirs("He's home with {0}", race.by.name)}</h2>
      {race.n > 0 ? <>
        {n > 0 && <p className="grsum"><b>{`+${up}`}</b> <span>{boss ? "Moon Dust each" : "Moon Dust"}</span></p>}
        <p>{tr("{0} of {1} caught him on the way through").replace("{0}", String(race.caught)).replace("{1}", String(race.n))}</p>
        {!boss && done && n > 0 && <p className="fine">{caught ? "Everybody gets the same, and you got a bit more for catching him." : "Everybody on the run gets the same."}</p>}
        {!boss && done && !n && <p className="fine">You've had your Moon Dust from runs for today. This one was for fun.</p>}
        {race.egg && <p className="gregg"><img src="/icons/egg.webp" alt="" /><b>{boss ? "And an egg each, for catching him every time" : "And an egg, because nobody missed him"}</b></p>}
      </> : <p>There was nobody on their home screen. Give them a bit longer next time.</p>}
      <button type="button" className="b pri" onClick={close}>Nice one</button>
    </section>
  );
}
