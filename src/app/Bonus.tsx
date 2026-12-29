import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BONUS_STEPS, MOST_BONUS, MOST_EGGS, WHY_LONG, WHYS, type Bonus, type Friend, type Given } from "../lib/home/bonus";
import { dustDesk, giveDust, myGifts } from "./api";
import { ago, Count, Face, Fold, Icon, num } from "./bits";
import { arm, chime } from "./chirps";
import { Box } from "./fields";
import { motes } from "./motes";

/** Moon Dust and eggs from Brent's own hand: the present somebody opens, and the part of his desk that sends them. */

const calmly = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** His reason. The ones he picks from a list are said in their language. Anything he typed is left just as he put it. */
const Why = ({ why }: { why: string }) => (WHYS.some((w) => w[0] === why) ? <>{why}</> : <span translate="no">{why}</span>);

/** The present. Tap it and the lid comes off. The dust's already theirs, so closing it early never loses anything. */
export function Present({ gift, open, thank, close, hatch }: { gift: Bonus; open(): void; thank(): void; close(): void; /** Off to the nest with what was in it. */ hatch(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const tap = useRef<HTMLButtonElement>(null);
  const [on, setOn] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => { arm(); box.current?.showModal(); }, []);
  useEffect(() => {
    if (!on || !air.current || calmly()) return;
    const m = motes(air.current);
    const at = tap.current!.getBoundingClientRect();
    const [x, y] = [at.left + at.width / 2, at.top + at.height * 0.32];
    m.burst(x, y, 90, Math.min(330, innerHeight * 0.4));
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let next = 0;
    const go = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      // It keeps coming up out of the box for a while, thinner and thinner.
      if (t > next && t < 9) { next = t + 0.05 + t * 0.03; m.burst(x + (Math.random() - 0.5) * at.width * 0.4, y, 1, 90 + Math.random() * 110); if (Math.random() < 0.14) m.twinkle(x + (Math.random() - 0.5) * at.width, y - Math.random() * at.height * 0.5); }
      m.draw(dt);
      if (t < 9 || m.busy()) raf = requestAnimationFrame(go);
    };
    raf = requestAnimationFrame(go);
    return () => { cancelAnimationFrame(raf); m.clear(); };
  }, [on]);
  const pop = () => {
    if (on) return;
    setOn(true);
    open();
    chime(2);
    setTimeout(() => chime(6), 260);
    setTimeout(() => setN(gift.dust), calmly() ? 0 : 420);
  };
  return (
    <dialog ref={box} className={on ? "present open" : "present"} aria-labelledby="gift-t" onClose={close}>
      <canvas ref={air} aria-hidden="true" />
      <div className="giftcard">
        <h2 id="gift-t">{on ? "From Brent, to you" : "Brent left you something"}</h2>
        <button ref={tap} className="giftbox" onClick={pop} disabled={on} aria-label="Open it"><i className="rays" /><i className="glow" /><img src="/gift/box.webp" alt="" draggable={false} /><img className="lid" src="/gift/lid.webp" alt="" draggable={false} /></button>
        {on ? <div className="inside2" role="status">
          <p className={gift.eggs ? "much laid" : "much"}>{gift.dust > 0 && <span className="part"><b><Count to={n} /></b><span>Moon Dust</span></span>}{gift.eggs > 0 && <span className="part"><span className="clutch">{Array.from({ length: gift.eggs }, (_, i) => <img key={i} src="/icons/egg.webp" alt="" style={{ "--i": i } as CSSProperties} />)}</span><span>{gift.eggs === 1 ? "An egg" : `${gift.eggs} eggs`}</span></span>}</p>
          <p className="whygift"><Why why={gift.why} /></p>
          <p className="fine">{!gift.eggs ? "It's already in your jar." : gift.dust ? "It's all yours already." : gift.eggs === 1 ? "It's in your nest already." : "They're in your nest already."}</p>
          <div className="row2"><button className="b pri" onClick={() => { thank(); box.current?.close(); }}>Thank Brent</button>{gift.eggs > 0 && <button className="b sec" onClick={() => { box.current?.close(); hatch(); }}>Go and hatch</button>}</div>
        </div> : <div className="inside2"><p>Tap it to open it.</p><button className="link" onClick={() => box.current?.close()}>Save it for later</button></div>}
      </div>
    </dialog>
  );
}
/** When they're in the middle of something, it waits at the top till they're ready. */
export const PresentWaiting = ({ open }: { open(): void }) => <button className="giftwaits" onClick={open}><img src="/gift/small.webp" alt="" /><b>Brent left you something</b><span>Open it</span></button>;

/** "50 Moon Dust and 2 eggs". */
const What = ({ g, each }: { g: { dust: number; eggs: number }; each?: boolean }) => <>{g.dust > 0 && <span>{each ? `${num(g.dust)} dust` : `${num(g.dust)} Moon Dust`}</span>}{g.dust > 0 && g.eggs > 0 && " + "}{g.eggs > 0 && <span>{g.eggs === 1 ? "an egg" : `${g.eggs} eggs`}</span>}</>;
/** Everything he's ever given them. Nothing here if there's been nothing yet. */
export function FromBrent() {
  const [all, setAll] = useState<Bonus[]>([]);
  useEffect(() => { void myGifts().then((g) => setAll(g ?? [])); }, []);
  if (!all.length) return null;
  return <Fold title="From Brent" side={num(all.length)}><ul className="hadfrom">{all.map((g) => <li key={g.id}><img src="/gift/small.webp" alt="" /><span><b><What g={g} /></b><Why why={g.why} /></span><small>{ago(g.at)}</small></li>)}</ul></Fold>;
}

// ---- Brent's side ----
const TROUBLE: Record<string, string> = { dust: `Put something in it first. Up to ${MOST_BONUS} dust and ${MOST_EGGS} eggs.`, why: "Give them a reason first.", who: "Pick somebody first." };
type Desk = { friends: Friend[]; given: Given[]; month: number };
/** How much, and why. Two taps to send, so a slip of the thumb never gives anything away. */
function Wrap({ who, sent, reason = "" }: { who: string[]; sent(d: Desk, n: number): void; /** Already filled in, for him to change if he likes. */ reason?: string }) {
  const [dust, setDust] = useState(50);
  const [eggs, setEggs] = useState(0);
  const [why, setWhy] = useState(reason.slice(0, WHY_LONG));
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const form = JSON.stringify([who, dust, eggs, why]);
  /** The same present sent twice, because the signal dropped, is still one present. */
  const batch = useRef({ form: "", id: "" });
  useEffect(() => { setSure(false); setNote(""); }, [form]);
  const n = who.length;
  const some = (k: number) => [dust ? `${num(dust * k)} dust` : "", eggs ? (eggs * k === 1 ? "1 egg" : `${num(eggs * k)} eggs`) : ""].filter(Boolean).join(" and ");
  const give = async () => {
    if (!sure) return setSure(true);
    setBusy(true);
    if (batch.current.form !== form) batch.current = { form, id: crypto.randomUUID() };
    const r = await giveDust({ batch: batch.current.id, who, dust, eggs, why });
    setBusy(false);
    setSure(false);
    if (!r.ok) return setNote(TROUBLE[r.error] ?? "That didn't take, boss. Tap it again. Nobody gets it twice.");
    batch.current = { form: "", id: "" };
    setWhy("");
    sent(r as unknown as Desk, Number(r.n));
  };
  return (
    <form className="wrap1" onSubmit={(e) => { e.preventDefault(); void give(); }}>
      <div className="howmuch"><b translate="no">{dust}</b><input type="range" min={0} max={MOST_BONUS} value={dust} aria-label="How much Moon Dust" style={{ "--at": `${(dust / MOST_BONUS) * 100}%` } as CSSProperties} onChange={(e: { target: { value: string } }) => setDust(Number(e.target.value))} /></div>
      <div className="chips"><button type="button" aria-pressed={dust === 0} onClick={() => setDust(0)}>No dust</button>{BONUS_STEPS.map((s) => <button type="button" key={s} translate="no" aria-pressed={dust === s} onClick={() => setDust(s)}>{s}</button>)}</div>
      <div className="eggs4" role="group" aria-label="How many eggs"><b>Eggs</b>{Array.from({ length: MOST_EGGS }, (_, i) => <button type="button" key={i} aria-label={i ? `${i + 1} eggs` : "1 egg"} aria-pressed={eggs > i} onClick={() => setEggs(eggs === i + 1 ? 0 : i + 1)}><img src="/icons/egg.webp" alt="" /></button>)}<span translate="no">{eggs || ""}</span></div>
      <Box label="What it's for" value={why} onChange={setWhy} maxLength={WHY_LONG} placeholder="They'll see this when they open it" autoComplete="off" />
      <div className="chips">{WHYS.map(([w]) => <button type="button" key={w} aria-pressed={why === w} onClick={() => setWhy(w)}>{w}</button>)}</div>
      <button className={`b ${sure ? "pri" : "sec"} wide-b`} disabled={busy || !n || !why.trim() || !(dust + eggs)}>{busy ? "Tying the bow" : !n ? "Pick somebody first" : !(dust + eggs) ? "Put something in it" : !why.trim() ? "Say what it's for" : sure ? (n === 1 ? `Yes, give ${some(1)}` : `Yes, give ${some(n)} in all`) : n === 1 ? `Give ${some(1)}` : `Give ${some(1)} each to ${num(n)} people`}</button>
      {sure && <p className="fine">Tap again to send it. You can't take it back.</p>}
      {note && <p className="trouble" role="alert">{note}</p>}
    </form>
  );
}
export function DeskDust({ go }: { go(p: string): void }) {
  const [d, setD] = useState<Desk | null | undefined>(undefined);
  const [who, setWho] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [note, setNote] = useState("");
  const load = useCallback(async () => setD(await dustDesk()), []);
  useEffect(() => void load(), [load]);
  const list = useMemo(() => { const f = find.trim().toLowerCase().replace(/^@/, ""); return (d?.friends ?? []).filter((p) => !f || p.name.toLowerCase().includes(f) || p.u.includes(f)); }, [d, find]);
  if (!d) return d === null ? <><p className="trouble" role="alert">Couldn't get the list. Try again in a moment.</p><div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div></> : <p className="soft" role="status">Getting the ribbon out.</p>;
  const others = d.friends.filter((p) => !p.me).map((p) => p.u);
  const came = d.friends.filter((p) => p.came && !p.me).map((p) => p.u);
  const flip = (u: string) => { setNote(""); setWho((w) => (w.includes(u) ? w.filter((x) => x !== u) : [...w, u])); };
  const same = (a: string[]) => a.length > 0 && a.length === who.length && a.every((u) => who.includes(u));
  const all = (a: string[]) => { setNote(""); setWho(same(a) ? [] : a); };
  const nameOf = (u: string) => d.friends.find((p) => p.u === u)?.name ?? u;
  return (
    <div className="dustdesk">
      <p>A bonus from you: up to {MOST_BONUS} Moon Dust and {MOST_EGGS} eggs each. It lands on their screen as a present with your reason inside. Anybody with alerts on hears about it on their phone too.</p>
      <Box label="Who's it for?" value={find} onChange={setFind} placeholder="Find somebody" autoCapitalize="none" autoComplete="off" type="search" />
      <div className="chips">
        <button type="button" aria-pressed={same(others)} onClick={() => all(others)}>{`Everybody, ${num(others.length)}`}</button>
        {came.length > 0 && <button type="button" aria-pressed={same(came)} onClick={() => all(came)}>{`At your last LIVE, ${num(came.length)}`}</button>}
        {who.length > 0 && <button type="button" onClick={() => setWho([])}>Clear</button>}
      </div>
      <ul className="picklist" aria-label="Members">{list.map((p) => <li key={p.u}><button type="button" role="checkbox" aria-checked={who.includes(p.u)} onClick={() => flip(p.u)}><Face u={p.u} face={p.face} mini={p.mini} /><span><b translate="no">{p.name}</b><small><span translate="no">@{p.u}</span>{p.me ? <em>You</em> : <em>{num(p.dust)} dust</em>}</small></span><i><Icon d="M5 12.5l4.5 4.5L19 7.5" /></i></button></li>)}{!list.length && <li className="soft">Nobody here goes by that name.</li>}</ul>
      {who.length > 0 && <p className="picked"><b>For:</b> <span translate="no">{who.slice(0, 6).map(nameOf).join(", ")}</span>{who.length > 6 && <span>{` and ${num(who.length - 6)} more`}</span>}</p>}
      <Wrap who={who} sent={(x, n) => { setD(x); setWho([]); setFind(""); setNote(n === 1 ? "Done, boss. It's waiting for them." : `Done, boss. ${num(n)} people have one waiting.`); }} />
      {note && <p className="landed" role="status">{note}</p>}
      {d.given.length > 0 && <Fold title="What you've given" side={num(d.month)}><p className="fine">{num(d.month)} Moon Dust in the last 30 days.</p><ul className="hadfrom">{d.given.map((g) => <li key={g.batch}><img src="/gift/small.webp" alt="" /><span><b><What g={g} each={g.n > 1} />{g.n > 1 && <> <span>{`each to ${num(g.n)} people`}</span></>}</b><Why why={g.why} /><small className="tothem">{g.people.slice(0, 4).map((p) => <button key={p.u} className="link" translate="no" onClick={() => go(`@${p.u}`)}>{p.name}</button>)}{g.n > 4 && <span>{`and ${num(g.n - 4)} more`}</span>}</small><small>{g.seen === 0 ? "Not opened yet" : g.n === 1 ? (g.thanked ? "Opened, and said thanks" : "Opened") : g.thanked ? `${num(g.seen)} opened, ${num(g.thanked)} said thanks` : `${num(g.seen)} opened`}</small></span><small>{ago(g.at)}</small></li>)}</ul></Fold>}
    </div>
  );
}
/** When a draw's over: the prize goes straight to whoever won it, if it's Moon Dust or eggs and they're on the site. */
export function PayWinners({ names, entries, why, sent }: { names: string[]; entries: { name: string; u?: string }[]; why: string; sent(): void }) {
  const [on, setOn] = useState(false);
  const won = useMemo(() => names.map((n) => ({ n, u: entries.find((e) => e.name === n)?.u })), [names, entries]);
  const who = useMemo(() => won.flatMap((w) => w.u ?? []), [won]);
  const left = won.filter((w) => !w.u).map((w) => w.n);
  if (!who.length) return null;
  if (!on) return <button className="b pri wide-b" onClick={() => setOn(true)}>{who.length === 1 ? "Send the winner Moon Dust or eggs" : "Send the winners Moon Dust or eggs"}</button>;
  return <div className="giving pay7"><p><b>For:</b> <span translate="no">{won.filter((w) => w.u).map((w) => w.n).join(", ")}</span></p>{left.length > 0 && <p className="fine"><span translate="no">{left.join(", ")}</span>: <span>no page here to send it to.</span></p>}<Wrap who={who} reason={why} sent={sent} /></div>;
}
/** On somebody's page, for Brent. */
export function GiveDust({ who }: { who: string }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState("");
  const only = useMemo(() => [who], [who]);
  if (note) return <p className="landed" role="status">{note}</p>;
  if (!on) return <button className="link giverole" onClick={() => setOn(true)}>Give them Moon Dust or eggs</button>;
  return <div className="giving"><Wrap who={only} sent={() => setNote("Done, boss. It's waiting for them.")} /></div>;
}
