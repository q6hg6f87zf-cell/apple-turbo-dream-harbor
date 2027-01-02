import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { FAN_GRAY, FAN_POINTS, FAN_RATES, FAN_TIERS, FAN_WARN, fanDust, fanFar, fanOwed, fanSum, quietFor, stepOf, tierOf, TOP_FAN, type FanNow, type FanPlan, type FanShown } from "../lib/home/fan";
import type { FanDesk } from "../lib/home/fan.server";
import { fanDesk, saveFans, gradeDesk, saveGrades } from "./api";
import type { GradeDesk } from "../lib/home/tiktok.server";
import { GiftTag } from "./TikTokCard";
import { ago, Count, Fold, Icon, num, Pick, Sheet } from "./bits";
import { arm, chime, sound } from "./chirps";
import { Lever } from "./fields";
import { motes } from "./motes";

/** Brent's Fan Club on TikTok, worn here: the badge, how far they've climbed, the moment they go up, and his side of it. */

const calmly = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** The badge is a picture with their number set into it, so there are six pictures and not fifty. */
export function FanBadge({ level, asleep = false, size = 72, bare = false }: { level: number; asleep?: boolean; size?: number; /** No number: it's too small, or it's beside it. */ bare?: boolean }) {
  const t = tierOf(level);
  return <span className={`fanb fb-${t.id}${asleep ? " gray" : ""}`} style={{ "--s": `${size}px` } as CSSProperties}><img src={`/fan/${t.id}.webp`} alt="" draggable={false} />{!bare && <b translate="no" aria-hidden="true">{level || ""}</b>}</span>;
}
/** Small enough to sit under somebody's name. */
export const FanTag = ({ fan }: { fan: FanShown }) => <span className={`fantag fb-${tierOf(fan.level).id}`} title="Brent's Fan Club on TikTok"><FanBadge level={fan.level} asleep={fan.asleep} size={34} bare /><span>Fan Club</span><b translate="no">{fan.level}</b></span>;

const [SHOTS, ACROSS, WIDE] = [21, 7, 400];
/** The same badge in the round. It was photographed from 21 sides, and it blends from one to the next as it sways or gets dragged. */
function FanTurn({ level, asleep = false }: { level: number; asleep?: boolean }) {
  const t = tierOf(level);
  const face = useRef<HTMLCanvasElement>(null);
  const figure = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; x: number; from: number } | null>(null);
  /** Degrees round, from -30 to 30. */
  const at = useRef({ now: 0, held: 0, let: 0 });
  useEffect(() => {
    const x = face.current?.getContext("2d");
    if (!x) return;
    const film = new Image();
    let [raf, seen, ready, was] = [0, true, false, 99];
    const show = (deg: number) => {
      if (!ready || Math.abs(deg - was) < 0.05) return;
      was = deg;
      const f = ((30 - deg) / 60) * (SHOTS - 1);
      const [a, k] = [Math.min(SHOTS - 2, Math.floor(f)), f - Math.min(SHOTS - 2, Math.floor(f))];
      x.clearRect(0, 0, WIDE, WIDE);
      for (const [i, o] of [[a, 1], [a + 1, k]]) { x.globalAlpha = o; if (o > 0.01) x.drawImage(film, (i % ACROSS) * WIDE, Math.floor(i / ACROSS) * WIDE, WIDE, WIDE, 0, 0, WIDE, WIDE); }
      figure.current?.style.setProperty("--turn", `${deg}deg`);
      figure.current?.style.setProperty("--side", String(Math.sin((deg * Math.PI) / 180)));
    };
    const still = calmly();
    const go = (t0: number) => {
      raf = 0;
      const p = at.current;
      const sway = still ? 0 : Math.sin(t0 / 1500) * 15;
      // Let go of, it eases back into its own sway.
      if (!drag.current) p.let = Math.max(0, p.let - 0.02);
      const aim = drag.current ? p.held : p.held * p.let + sway * (1 - p.let);
      p.now += (aim - p.now) * (drag.current ? 0.35 : 0.12);
      show(p.now);
      if (seen && !document.hidden && (!still || drag.current || Math.abs(p.now - aim) > 0.05 || p.let > 0)) raf = requestAnimationFrame(go);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(go); };
    film.onload = () => { ready = true; face.current?.classList.add("on"); wake(); };
    film.src = `/fan/${t.id}-turn.webp`;
    const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    eye.observe(face.current!);
    document.addEventListener("visibilitychange", wake);
    figure.current?.addEventListener("pointerdown", wake);
    const el = figure.current;
    return () => { cancelAnimationFrame(raf); eye.disconnect(); document.removeEventListener("visibilitychange", wake); el?.removeEventListener("pointerdown", wake); film.onload = null; };
  }, [t.id]);
  const down = (e: PointerEvent<HTMLElement>) => { drag.current = { id: e.pointerId, x: e.clientX, from: at.current.now }; at.current.held = at.current.now; at.current.let = 1; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent<HTMLElement>) => { const d = drag.current; if (d?.id === e.pointerId) at.current.held = Math.max(-30, Math.min(30, d.from + (e.clientX - d.x) * 0.3)); };
  const up = () => { drag.current = null; };
  return (
    <figure ref={figure} className={`fanturn fb-${t.id}${asleep ? " gray" : ""}`} role="img" aria-label={`Level ${level}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <img src={`/fan/${t.id}.webp`} alt="" draggable={false} /><canvas ref={face} width={WIDE} height={WIDE} aria-hidden="true" /><b translate="no" aria-hidden="true">{level}</b>
    </figure>
  );
}
const Dust = ({ n }: { n: number }) => <span className="pays6"><img src="/icons/dust.webp" alt="Moon Dust" /><b translate="no">{num(n)}</b></span>;

/** On the Live app: where they are in it, what's next, and what's waiting. */
export function FanCard({ fan, linked, up }: { fan: FanNow; linked: boolean; /** Collecting is the moment itself. */ up(): void }) {
  const [ladder, setLadder] = useState(false);
  const { me } = fan;
  const due = fanOwed(fan);
  const sheet = ladder && <FanClimb fan={fan} up={() => { setLadder(false); up(); }} close={() => setLadder(false)} />;
  if (!me) return (
    <section className="fancard fannew" aria-label="Brent's Fan Club">
      <div className="fanfan" aria-hidden="true">{[20, 50, 40].map((l) => <FanBadge key={l} level={l} size={l === 50 ? 104 : 78} bare />)}</div>
      <div className="fanword"><small>Brent's Fan Club</small><h3>Your level counts here too</h3>
        <p>{linked ? "Say something in Brent's next LIVE and your Fan Club level lands right here." : "Link your TikTok first. It's just below. Then your Fan Club level lands right here."}</p>
        <button className="b sec" onClick={() => setLadder(true)}>See what every level pays</button></div>
      {sheet}
    </section>
  );
  const far = fanFar(me);
  const quiet = quietFor(me.at, Date.now());
  const next = me.best + 1;
  return (
    <section className={`fancard fb-${tierOf(me.level).id}`} aria-label="Brent's Fan Club">
      <div className="fanhalo"><FanTurn level={me.level} asleep={me.asleep} /></div>
      <div className="fanword">
        <small>Brent's Fan Club</small>
        <h3>{`Level ${me.level}`}</h3>
        {far && <><i className="meter" role="progressbar" aria-label={`Progress to level ${me.level + 1}`} aria-valuenow={Math.round(far.far * 100)}><u style={{ width: `${Math.max(3, far.far * 100)}%` }} /></i><p className="fanleft">{`About ${num(far.left)} fan points to level ${me.level + 1}`}</p></>}
        {me.asleep ? <p>Your badge has gone gray on TikTok. Send Brent a Heart Me and it lights right back up. Your level's safe.</p>
          : quiet >= FAN_WARN && quiet < FAN_GRAY + 7 ? <p>{`Tyrone last saw you ${quiet} days ago. TikTok turns the badge gray after about a week without any fan points.`}</p>
          : !far && <p>{next > TOP_FAN ? "That's the very top. There's nobody above you." : `Tyrone spotted it ${ago(me.at)}.`}</p>}
      </div>
      <div className="fankeys">
        {due.length > 0 && <button className="b pri collect6" onClick={up}><span>{due.length === 1 ? `Collect for level ${due[0]}` : `Collect for ${due.length} levels`}</span><Dust n={fanSum(due, fan.per)} /></button>}
        <button className="fannext" onClick={() => setLadder(true)}>{next <= TOP_FAN ? <><FanBadge level={next} size={40} bare /><span><b>{`Level ${next} pays`}</b><small>See the whole climb</small></span><Dust n={fanDust(next, fan.per)} /></> : <><FanBadge level={TOP_FAN} size={40} bare /><span><b>Every level there is</b><small>See the whole climb</small></span></>}<Icon d="M9 5l7 7-7 7" /></button>
      </div>
      {sheet}
    </section>
  );
}

/** All fifty, bottom of the climb first, with what each one takes and pays. */
function FanClimb({ fan, up, close }: { fan: FanNow; up?(): void; close(): void }) {
  const { me, per, past } = fan;
  const due = fanOwed(fan);
  const here = useRef<HTMLLIElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: "center" }); }, []);
  const best = me?.best ?? 0;
  return (
    <Sheet title="The Fan Club climb" className="climb6 fanclimb" close={close}>
      <p className="fine">Your level comes straight off TikTok. Every one you reach pays Moon Dust once, and it pays by how much climbing it took, so the big ones are big.</p>
      {FAN_TIERS.map((t, k) => {
        const last = (FAN_TIERS[k + 1]?.at ?? TOP_FAN + 1) - 1;
        return (
          <section key={t.id} className={`fb-${t.id}`}>
            <h3><FanBadge level={t.at} size={56} bare /><span>{t.name}</span><small>{t.at === last ? `Level ${last}` : `Levels ${t.at} to ${last}`}</small></h3>
            <ol>{Array.from({ length: last - t.at + 1 }, (_, i) => t.at + i).map((l) => {
              const ready = due.includes(l);
              return (
                <li key={l} ref={l === Math.max(1, best) ? here : undefined} className={l === me?.level ? "at7" : l <= best ? "done7" : ""}>
                  <b translate="no">{l}</b>
                  <div><span>{`${num(stepOf(l))} fan points`}</span>{l === me?.level && <small>You're here</small>}{ready ? <small className="ready7">Ready to collect</small> : me?.paid.includes(l) ? <small>Collected</small> : me && past === "here" && l === me.from && l !== me.level ? <small>Where Tyrone first saw you</small> : null}</div>
                  <Dust n={fanDust(l, per)} />
                </li>
              );
            })}</ol>
          </section>
        );
      })}
      <p className="fine">TikTok doesn't say what a level takes. These are the best numbers anybody's worked out, so call them close.</p>
      {due.length > 0 && up && <button className="b pri collect6" onClick={up}><span>Collect</span><Dust n={fanSum(due, per)} /></button>}
    </Sheet>
  );
}

/** They've gone up. The old badge cracks open, the new one swings round, and the dust's theirs when they tap. */
export function FanUp({ levels, per, collect, close }: { /** Lowest first, and never empty. */ levels: number[]; per: number; /** True once it's in their jar. */ collect(): Promise<boolean>; close(): void }) {
  // What they came in with, so it doesn't change under them the moment it's collected.
  const [got] = useState(levels);
  const top = got[got.length - 1];
  const from = got[0] - 1;
  const dust = fanSum(got, per);
  const took = got.reduce((n, l) => n + stepOf(l), 0);
  const box = useRef<HTMLDialogElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState(false);
  const newTier = tierOf(top).id !== tierOf(Math.max(1, from)).id || from === 0;
  useEffect(() => {
    arm();
    box.current?.showModal();
    const t = setTimeout(() => { setOn(true); sound("bells"); chime(3); setTimeout(() => chime(7), 240); }, calmly() ? 0 : from > 0 ? 1150 : 420);
    return () => clearTimeout(t);
  }, [from]);
  const [cheer, setCheer] = useState(0);
  useEffect(() => {
    if (!on || !air.current || !stage.current || calmly()) return;
    const m = motes(air.current);
    const at = stage.current.getBoundingClientRect();
    const [x, y] = [at.left + at.width / 2, at.top + at.height / 2];
    m.burst(x, y, cheer ? 60 : 130, Math.min(cheer ? 260 : 420, innerHeight * 0.5));
    let [raf, last, t, next] = [0, performance.now(), 0, 0];
    const go = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (t > next && t < 8) { next = t + 0.16 + t * 0.05; const a = Math.random() * Math.PI * 2; m.twinkle(x + Math.cos(a) * at.width * 0.56, y + Math.sin(a) * at.height * 0.52, 1.3); }
      m.draw(dt);
      if (t < 8 || m.busy()) raf = requestAnimationFrame(go);
    };
    raf = requestAnimationFrame(go);
    return () => { cancelAnimationFrame(raf); m.clear(); };
  }, [on, cheer]);
  const take = async () => { setBusy(true); const ok = await collect(); setBusy(false); if (ok) { setMine(true); setCheer(1); sound("bells"); } };
  return (
    <dialog ref={box} className={`fanup fb-${tierOf(top).id}${on ? " open" : ""}`} aria-label="Brent's Fan Club" onClose={close}>
      <canvas className="fanair" ref={air} aria-hidden="true" />
      <div className="giftcard">
        <div className="fanstage" ref={stage}><i className="fanrays" /><i className="fanring" />{from > 0 && <span className="fanold"><FanBadge level={from} size={400} /></span>}{on && <FanTurn level={top} />}</div>
        <div className="inside2" role="status">{on && <>
          <h2>{`Level ${top}`}</h2>
          <p className="whygift">{newTier ? `A new badge in Brent's Fan Club: ${tierOf(top).name}.` : "You've gone up in Brent's Fan Club."}</p>
          <p className="fantook">{got.length === 1 ? `That one took ${num(took)} fan points.` : `That's ${got.length} levels and ${num(took)} fan points.`}</p>
          <p className="fanpay"><img src="/icons/dust.webp" alt="" /><b><Count to={dust} /></b><span>Moon Dust</span></p>
          {mine ? <><p className="fine">It's in your jar. You earned every speck.</p><button className="b pri" onClick={() => box.current?.close()}>Thank you kindly</button></>
            : <><button className="b pri collect6" disabled={busy} onClick={() => void take()}>{busy ? "Filling your jar" : "Collect it"}</button><button className="link" onClick={() => box.current?.close()}>Save it for later</button></>}
        </>}</div>
      </div>
    </dialog>
  );
}

// ---- Brent's side ----
const SHOWN = [10, 20, 30, 40, 41, 50];
const HEARD: [string, string][] = [["people.heard", "People whose level came through"], ["badge", "Badges with a level on them"], ["club", "Club details that say they're yours"], ["club.other", "Somebody else's club, ignored"], ["badge.bare", "Badges with no level on them"], ["badge.gray", "Badges that say gray or not"], ["agree", "Times both agreed"], ["differ", "Times they didn't"], ["banner", "Level-up banners"], ["event", "Level news from TikTok"], ["rule", "Level rules from TikTok"], ["odd", "Numbers that made no sense"]];
export function DeskFans({ go }: { go(p: string): void }) {
  const [d, setD] = useState<FanDesk | null | undefined>(undefined);
  const [note, setNote] = useState("");
  const [look, setLook] = useState(41);
  const [play, setPlay] = useState(0);
  const load = useCallback(async () => setD(await fanDesk()), []);
  useEffect(() => void load(), [load]);
  const pretend = useMemo<FanNow | null>(() => (d ? { per: d.plan.per, past: "here", me: { level: look, best: look, from: look - 1, asleep: false, score: look < TOP_FAN ? Math.round(FAN_POINTS[look] + stepOf(look + 1) * 0.4) : null, at: new Date().toISOString(), paid: [] } } : null), [d, look]);
  if (!d || !pretend) return d === null ? <><p className="trouble" role="alert">Couldn't get the Fan Club. Try again in a moment.</p><div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div></> : <p className="soft" role="status">Polishing the badges.</p>;
  const { plan } = d;
  const keep = async (p: Partial<FanPlan>, line: string) => {
    setD({ ...d, plan: { ...plan, ...p } });
    const r = await saveFans({ ...plan, ...p });
    setNote(r ? line : "That didn't take, boss. Try again.");
    setD(r ?? d);
  };
  return (
    <div className="fandesk">
      <p>Tyrone reads people's Fan Club level in your LIVEs. Their badge shows up on their page, and each level they reach pays them once. It's all hidden till you switch it on.</p>
      <Lever on={plan.on} flip={(on) => void keep({ on }, on ? "It's on, boss. Badges are out and the dust's waiting for them." : "Tucked away, boss. Nothing's lost.")}>Show levels and pay for them</Lever>
      {note && <p className="landed" role="status">{note}</p>}
      <h4>What going from 40 to 41 pays</h4>
      <Pick label="What going from 40 to 41 pays" value={String(plan.per)} options={FAN_RATES.map((r) => [String(r), num(fanDust(41, r))])} onPick={(v) => void keep({ per: Number(v) }, "Got it, boss. Every level moves with it.")} />
      <p className="fine">{`That's a speck of dust for every ${plan.per} fan points. One coin's worth one point.`}</p>
      <dl className="fanrates">{SHOWN.map((l) => <div key={l}><dt><FanBadge level={l} size={46} /></dt><dd><Dust n={fanDust(l, plan.per)} /></dd></div>)}</dl>
      <p className="fine">{`All fifty levels add up to ${num(fanSum(Array.from({ length: TOP_FAN }, (_, i) => i + 1), plan.per))}. Whatever somebody's already collected stays collected.`}</p>
      <h4>Levels they had before Tyrone saw them</h4>
      <Pick label="Levels they had before Tyrone saw them" value={plan.past} options={[["here", "Start from there"], ["all", "Pay every one"]]} onPick={(past) => void keep({ past }, "Got it, boss.")} />
      <p className="fine">{plan.past === "here" ? "Only levels they reach from now on pay. Somebody who's already at 50 has nothing left to collect." : `Somebody at 40 gets all forty at once: ${num(fanSum(Array.from({ length: 40 }, (_, i) => i + 1), plan.per))} dust.`}{" "}{`Waiting right now if you start from there: ${num(d.due.here)}. If you pay every one: ${num(d.due.all)}.`}</p>
      <h4>See what they'll see</h4>
      <div className="howmuch"><b translate="no">{look}</b><input type="range" min={1} max={TOP_FAN} value={look} aria-label="Try a level" style={{ "--at": `${((look - 1) / (TOP_FAN - 1)) * 100}%` } as CSSProperties} onChange={(e: { target: { value: string } }) => setLook(Number(e.target.value))} /></div>
      <FanCard fan={pretend} linked up={() => setPlay(look)} />
      {play > 0 && <FanUp levels={[play]} per={plan.per} collect={async () => true} close={() => setPlay(0)} />}
      <Fold title="What came in" side={d.last ? ago(d.last.at) : ""}>
        {d.last ? <><p className="fine">Your last LIVE that sent anything. Hold a few of the levels below up against TikTok before you switch this on.</p><dl className="facts tall">{HEARD.filter(([k]) => d.last!.heard[k]).map(([k, w]) => <div key={k}><dt>{w}</dt><dd translate="no">{num(d.last!.heard[k])}</dd></div>)}</dl></> : <p className="fine">Nothing yet. Tyrone starts listening for levels at your next LIVE, switched on or not.</p>}
        {d.rules.known > 0 && <p className="fine">{d.rules.off.length ? `TikTok sent its own numbers for ${d.rules.known} levels, and ${d.rules.off.length} aren't what we have.` : `TikTok sent its own numbers for ${d.rules.known} levels, and they match ours.`}</p>}
        {d.rules.off.length > 0 && <ul className="fanoff">{d.rules.off.map((r) => <li key={r.level}>{`Level ${r.level}: we have ${num(r.ours)}, TikTok says ${num(r.theirs)}.`}</li>)}</ul>}
      </Fold>
      <Fold title="Who's been seen" side={num(d.people.length)}>
        {d.people.length ? <ul className="fanfolk">{d.people.map((p) => <li key={p.u}><button onClick={() => go(`@${p.u}`)}><FanBadge level={p.level} asleep={p.asleep} size={50} /><span><b translate="no">{p.name}</b><small translate="no">@{p.at}</small></span><Icon d="M9 5l7 7-7 7" /></button></li>)}</ul> : <p className="fine">Nobody on the site yet.</p>}
        {d.others > 0 && <p className="fine">{`Plus ${num(d.others)} from your LIVEs who aren't on the site.`}</p>}
      </Fold>
    </div>
  );
}
const GRADED: [string, string][] = [["grade", "Badges with a gifter level on them"], ["grade.banner", "Level-up banners"], ["grade.bare", "Badges with no level on them"], ["grade.hidden", "Badges TikTok said not to show"], ["grade.odd", "Levels too high to be real"]];
/** TikTok's gifter levels, for Brent: off till he's held a few up against TikTok and switched them on. */
export function DeskGrades() {
  const [d, setD] = useState<GradeDesk | null | undefined>(undefined);
  const [note, setNote] = useState("");
  const load = useCallback(async () => setD(await gradeDesk()), []);
  useEffect(() => void load(), [load]);
  if (!d) return d === null ? <><p className="trouble" role="alert">Couldn't get the gifter levels. Try again in a moment.</p><div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div></> : <p className="soft" role="status">Cutting the stones.</p>;
  const flip = async (on: boolean) => { setD({ ...d, on }); const r = await saveGrades(on); setNote(r ? (on ? "They're out, boss." : "Tucked away, boss. Nothing's lost.") : "That didn't take, boss. Try again."); setD(r ?? d); };
  return (
    <div className="fandesk">
      <p>TikTok puts a gifter level from 1 to 50 beside people's names. Tyrone reads it in your LIVEs. Switched on, it shows in the Standings, on TikTok cards and in battles. It never shows what anybody spent.</p>
      <Lever on={d.on} flip={(on) => void flip(on)}>Show gifter levels</Lever>
      {note && <p className="landed" role="status">{note}</p>}
      <Fold title="What came in" side={d.last ? ago(d.last.at) : ""}>
        {d.last && GRADED.some(([k]) => d.last!.heard[k]) ? <><p className="fine">Your last LIVE. Hold a few of the levels below up against TikTok before you switch this on.</p><dl className="facts tall">{GRADED.filter(([k]) => d.last!.heard[k]).map(([k, w]) => <div key={k}><dt>{w}</dt><dd translate="no">{num(d.last!.heard[k])}</dd></div>)}</dl></> : <p className="fine">Nothing yet. Tyrone starts listening for these at your next LIVE, switched on or not.</p>}
      </Fold>
      <Fold title="Latest levels" side={num(d.total)}>
        {d.people.length ? <ul className="gradefolk">{d.people.map((p) => <li key={p.at}><span><b translate="no">{p.name}</b><small translate="no">@{p.at}</small></span><GiftTag level={p.level} big /></li>)}</ul> : <p className="fine">Nobody's has come through yet.</p>}
      </Fold>
    </div>
  );
}
