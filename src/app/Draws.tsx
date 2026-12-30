import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ballBeats, check, hands, shown, tidyEntries, type Deal, type Draw, type Entry, type Result, type Style } from "../lib/home/draws";
import type { BallShow } from "../scene/balls.js";
import { drawing, getDraw, getDraws, type OneDraw } from "./api";
import { ago, Face, Icon, Mug, num } from "./bits";
import { PayWinners } from "./Bonus";
import type { Engine } from "./engine";
import { Box, Drop, Lever } from "./fields";
import { draft } from "./now";
import { roughly } from "./rough";
import { balls, COLOURS, confetti, drawWheel, hear, slices, wake, wheel, type Kind, type Show } from "./spin";
import { Page } from "./Win";

const STYLES: Record<Style, [string, string]> = { wheel: ["The wheel", "Every name on it, spin for a winner"], hat: ["The hat", "Names go in, one comes out"], balls: ["The balls", "Five balls out of sixteen, and everybody holds numbers"] };
const pct = (n: number) => (n >= 0.995 ? "100%" : n < 0.001 ? "<0.1%" : `${(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`);
type Say = Engine["say"];
const rough = roughly("balls");
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/** Run a draw three ways. Anybody can start one; Brent's official ones end at the campfire. */
export function Draws({ owner, proven, start, say, go }: { owner: boolean; /** Their TikTok, once it's been proved. */ proven: string; /** Straight to one draw, from a banner. */ start?: string; say: Say; go(p: string): void }) {
  const [list, setList] = useState<{ draws: Draw[]; gifts: string[] } | null | undefined>(undefined);
  const [open, setOpen] = useState(start ?? "");
  const [making, setMaking] = useState(false);
  const load = useCallback(async () => setList(await getDraws()), []);
  useEffect(() => { if (open) return; void load(); const t = setInterval(() => { if (!document.hidden) void load(); }, 10_000); return () => clearInterval(t); }, [load, open]);
  if (open) return <Table key={open} id={open} owner={owner} proven={proven} gifts={list?.gifts ?? []} say={say} go={go} back={() => setOpen("")} open={setOpen} />;
  if (making) return <Make owner={owner} gifts={list?.gifts ?? []} back={() => setMaking(false)} done={(id) => { setMaking(false); setOpen(id); say("Now we need some names, partner.", "nod"); }} />;
  const row = (d: Draw) => { const on = d.result ? !shown(d.result) : Boolean(d.deal); return (
    <li key={d.id}><button onClick={() => { wake(); setOpen(d.id); }}><Mark s={d.style} /><span className="txt"><b translate="no">{d.title}</b><span>{on ? "Come and watch" : d.result ? <>Won by <span translate="no">{d.result.winners.join(", ")}</span></> : d.prize ? <span translate="no">{d.prize}</span> : "Open"}</span></span>{on ? <em className="onair">On now</em> : d.you === "won" && d.result ? <em className="gold">You won</em> : d.official && <em>Official</em>}</button></li>
  ); };
  const live = list?.draws.filter((d) => (d.result ? !shown(d.result) : d.deal)) ?? [];
  const mine = list?.draws.filter((d) => d.mine && !live.includes(d)) ?? [];
  const rest = list?.draws.filter((d) => !d.mine && !live.includes(d)) ?? [];
  return (
    <Page className="draws">
      <div className="trio" aria-hidden="true"><Mark s="wheel" /><Mark s="hat" /><Mark s="balls" /></div>
      <button className="b pri wide-b" onClick={() => setMaking(true)}>Start a draw</button>
      {list === undefined ? <p className="soft" role="status">Oiling the wheel.</p> : !list ? <p className="soft">Couldn't reach the draws. Try again in a moment.</p> : (
        <>
          {live.length > 0 && <><h3>On right now</h3><ul className="rooms">{live.map(row)}</ul></>}
          {mine.length > 0 && <><h3>Yours</h3><ul className="rooms">{mine.map(row)}</ul></>}
          <h3>From the squad</h3>
          {rest.length ? <ul className="rooms">{rest.map(row)}</ul> : <p className="soft">When somebody runs a draw it shows up here, with everybody's entries, and you can watch it happen.</p>}
        </>
      )}
      <p className="fine">Winners are picked by the site and never by hand. Every draw shows who's in it, their chance and their numbers, and you can check the result yourself afterwards.</p>
    </Page>
  );
}
const Mark = ({ s }: { s: Style }) => (s === "balls" ? <i className="mark ballm"><u>7</u><u>14</u><u>3</u></i> : <img className="mark" src={s === "wheel" ? "/icons/draws.webp" : "/icons/hat.webp"} alt="" />);

type Form = { title: string; about: string; prize: string; style: Style; knockout: boolean; winners: number; official: boolean; seen: boolean; live: boolean; gifted: boolean; min: string; gift: string; each: boolean; worded: boolean; word: string; site: boolean };
const START: Form = { title: "", about: "", prize: "", style: "wheel", knockout: false, winners: 1, official: false, seen: true, live: false, gifted: true, min: "500", gift: "", each: false, worded: true, word: "moon me", site: false };
const sent = (f: Form) => ({ title: f.title, about: f.about, prize: f.prize, style: f.style, knockout: f.knockout, winners: f.winners, official: f.official, seen: f.seen, rule: f.live && (f.gifted || f.word.trim()) ? { min: f.gifted ? Math.max(1, Math.round(Number(f.min) || 0)) : 0, gift: f.gift, each: f.each, word: f.worded ? f.word : "", site: f.site } : null });
function Fields({ f, set, owner, gifts }: { f: Form; set(c: Partial<Form>): void; owner: boolean; gifts: string[] }) {
  return (
    <>
      <div className="styles" role="group" aria-label="Kind of draw">{(Object.keys(STYLES) as Style[]).map((s) => <button type="button" key={s} aria-pressed={f.style === s} onClick={() => set({ style: s })}><Mark s={s} /><b>{STYLES[s][0]}</b><small>{STYLES[s][1]}</small></button>)}</div>
      <Box label="Name it" value={f.title} onChange={(title) => set({ title })} maxLength={80} placeholder="Friday loveaway" autoComplete="off" />
      <Box label="What they win" value={f.prize} onChange={(prize) => set({ prize })} maxLength={120} autoComplete="off" />
      <label className="box"><span>Rules, or anything people should know</span><div><textarea rows={2} maxLength={400} value={f.about} onChange={(e: { target: { value: string } }) => set({ about: e.target.value })} /></div></label>
      <Drop label="How many winners" blank={null} value={String(f.winners)} options={Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)])} onPick={(v) => set({ winners: Number(v) })} />
      {f.style === "wheel" && <Lever on={f.knockout} flip={(knockout) => set({ knockout })}>Knockout: every spin sends one out, last one standing wins</Lever>}
      <Lever on={f.live} flip={(live) => set({ live })}>Fill it from my LIVE</Lever>
      {f.live && (
        <div className="rule rows">
          <Lever on={f.gifted} flip={(gifted) => set({ gifted })}>Gifts get people in</Lever>
          {f.gifted && <>
            <Box label="Coins they have to send in one LIVE" type="number" inputMode="numeric" min={1} value={f.min} onChange={(min) => set({ min })} />
            <Drop label="Which gifts count" blank="Any gift" value={f.gift} options={[...new Set([...gifts, f.gift].filter(Boolean))].map((g) => [g, g])} onPick={(gift) => set({ gift })} />
            <Lever on={f.each} flip={(each) => set({ each })}>Another entry every time they reach it again</Lever>
          </>}
          <Lever on={f.worded} flip={(worded) => set({ worded })}>Saying a word gets people in, for free</Lever>
          {f.worded && <Box label="The word they type in your LIVE chat" value={f.word} onChange={(word) => set({ word })} maxLength={24} placeholder="moon me" autoComplete="off" autoCapitalize="none" />}
          <Lever on={f.site} flip={(site) => set({ site })}>Only people with an account here</Lever>
          <p className="fine">{f.site ? "Good for prizes like Moon Dust. Anybody else who gets there is left out of the draw, and you'll see who they were, so you can tell them to come and join." : "Switch it on when the prize is something only somebody on the site could use, like Moon Dust."}</p>
          <p className="fine">{owner ? "Tyrone adds them the moment they get there, and knows them by their TikTok account, so a changed name can't fool him. Gifts from different LIVEs are never added together." : "Needs My LIVE switched on in the Live app. People are known by their TikTok account, so a changed name can't fool him. Gifts from different LIVEs are never added together."}</p>
          {f.gifted && <p className="fine">Giving away something real? Keep the free word on. Prize draws people can only pay to get into are against the law in many places, and TikTok has rules of its own about giveaways.</p>}
        </div>
      )}
      <Lever on={f.seen || f.official} flip={(seen) => set({ seen, ...(!seen && { official: false }) })}>Let the squad see it and watch</Lever>
      {owner && <><Lever on={f.official} flip={(official) => set({ official })}>Official: everybody can see it, and the winner goes to the campfire</Lever></>}
    </>
  );
}
function Make({ owner, gifts, back, done }: { owner: boolean; gifts: string[]; back(): void; done(id: string): void }) {
  const [f, setF] = useState<Form>(START);
  const [bad, setBad] = useState("");
  return (
    <Page className="draws">
      <button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All draws</button>
      <form className="rows" onSubmit={async (e) => { e.preventDefault(); if (!f.title.trim()) return setBad("It needs a name first."); const r = await drawing({ do: "new", ...sent(f) }); if (!r.ok) return setBad(r.error === "slow down" ? "That's a lot of draws. Give it an hour." : "That didn't save. Try again in a moment."); done(String(r.id)); }}>
        <Fields f={f} set={(c) => { setF({ ...f, ...c }); setBad(""); }} owner={owner} gifts={gifts} />
        {bad && <p className="trouble" role="alert">{bad}</p>}
        <button className="b pri">Next: who's in it</button>
      </form>
    </Page>
  );
}

const formOf = (w: Draw): Form => ({ title: w.title, about: w.about, prize: w.prize, style: w.style, knockout: w.knockout, winners: w.winners, official: w.official, seen: w.seen, live: Boolean(w.rule), gifted: !w.rule || w.rule.min > 0, min: String(w.rule?.min || 500), gift: w.rule?.gift ?? "", each: w.rule?.each ?? false, worded: Boolean(w.rule?.word), word: w.rule?.word ?? "", site: Boolean(w.rule?.site) });
const WRONG: Record<string, string> = { empty: "Nobody's in it yet. Add some names first.", many: "That's more than 20,000 entries. Trim it a little.", closed: "This one's already been drawn." };
function Table({ id, owner, proven, gifts, say, go, back, open }: { id: string; owner: boolean; proven: string; gifts: string[]; say: Say; go(p: string): void; back(): void; open(id: string): void }) {
  const [d, setD] = useState<OneDraw | null | undefined>(undefined);
  const [text, setText] = useState(() => draft.get(`draw-${id}`));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Form | null>(null);
  const [sure, setSure] = useState(false);
  /** Set while the show's on, and after it. A draw opened later goes straight to the result. */
  const [act, setAct] = useState<"" | "on" | "done">("");
  /** The balls out so far, while they're dropping. */
  const [call, setCall] = useState<{ go: number; nums: number[] }>({ go: 0, nums: [] });
  /** How many spins have landed, on a knockout. */
  const [landed, setLanded] = useState(0);
  /** This phone's clock against the site's, so everybody sees the same ball at the same moment. */
  const skew = useRef(0);
  const take = useCallback((r: OneDraw | null) => {
    if (r) { skew.current = r.now - Date.now(); if (r.draw.result && !shown(r.draw.result, r.now)) setAct((a) => a || "on"); }
    setD((was) => r ?? was ?? null);
  }, []);
  const load = useCallback(async () => take(await getDraw(id)), [id, take]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { draft.set(`draw-${id}`, text); }, [text, id]);
  // Wherever they've scrolled to, they shouldn't miss it.
  useEffect(() => { if (act === "on") document.querySelector(".draws .show")?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); }, [act]);
  // Quicker once it's locked: that's when people are waiting for it to start.
  const every = !d || d.draw.result ? 0 : d.draw.deal ? 1600 : d.draw.rule ? 6000 : 9000;
  useEffect(() => { if (!every) return; const t = setInterval(() => { if (!document.hidden) void load(); }, every); return () => clearInterval(t); }, [every, load]);
  const list = useMemo(() => (d ? (d.draw.deal ? d.draw.deal.entries.map((e) => ({ ...e })) : tidyEntries([...d.typed, ...d.live])).sort((a, b) => b.tickets - a.tickets) : []), [d]);
  const deal = d?.draw.deal ?? null;
  // Worked out here from the locked list, exactly the way the site does it.
  const held = useMemo(() => (deal?.n ? hands(deal) : null), [deal]);
  const total = list.reduce((n, e) => n + e.tickets, 0);
  if (d === undefined) return <Page><p className="soft" role="status">Setting the table.</p></Page>;
  if (!d) return <Page className="draws"><button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All draws</button><p className="soft">That draw isn't here any more.</p></Page>;
  const w = d.draw;
  const res = w.result;
  const doing = async (body: Record<string, unknown>) => { const r = await drawing({ id, ...body }); setNote(r.ok ? "" : r.error === "slow down" ? "Easy, partner. Give it a minute." : "That didn't take. Try again in a moment."); await load(); return r.ok; };
  const step = async (what: "lock" | "run") => {
    setBusy(true);
    wake();
    const r = await drawing({ do: what, id });
    setBusy(false);
    if (!r.ok) return setNote(WRONG[r.error] ?? "That didn't take. Try again in a moment.");
    setNote("");
    take({ ...d, draw: r.draw as Draw, now: Number(r.now ?? Date.now()) });
  };
  const again = async () => {
    const r = await drawing({ do: "new", ...w, rule: null });
    if (!r.ok || !deal) return setNote("That didn't take. Try again in a moment.");
    await drawing({ do: "add", id: r.id, text: deal.entries.map((e) => `${e.at ? `@${e.at}` : e.name} x${e.tickets}`).join("\n") });
    open(String(r.id));
  };
  const on = act === "on";
  /** The balls that came closest to somebody's numbers, over every go. If they won, that's the go they won. */
  const nearest = (name: string) => { const sets = held?.get(name); const goes = res?.balls?.draws; if (!sets || !goes) return undefined; const won = goes.find((x) => x.name === name); if (won) return won.nums; let best = goes[goes.length - 1].nums; let n = -1; for (const g of goes) { const m = Math.max(...sets.map((c) => hitsOf(c, g.nums))); if (m >= n) { n = m; best = g.nums; } } return best; };
  const me = list.find((e) => e.id === d.me);
  const finished = () => { setAct("done"); if (w.official && w.mine) setTimeout(() => void drawing({ do: "tell", id }), 1500); say(me && res?.winners.includes(me.name) ? "That's you, partner. That's YOU." : w.official ? "Winner's up at the campfire, partner." : "Fair and square, partner.", "cheer"); };
  /** Won an earlier go of this one, so their numbers are out of it. */
  const gone = res?.balls?.draws.slice(0, call.go).flatMap((x) => (x.name ? [x.name] : [])) ?? [];
  /** What to mark the numbers against: the balls dropping now, or the ones that decided it. */
  const out = on ? call.nums : me ? nearest(me.name) : undefined;
  return (
    <Page className="draws">
      <button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All draws</button>
      <header className="dhead"><h3 translate="no">{w.title}</h3>{w.prize && <p className="prize" translate="no">{w.prize}</p>}{w.about && <p translate="no">{w.about}</p>}<p className="fine"><span>Run by</span> <span translate="no">{w.host}</span>{w.official && <>. <span>Official draw</span></>}</p></header>
      {w.style === "balls" && deal && (!res || on) ? <Machine key={deal.at} deal={deal} res={res} skew={skew.current} onCall={(g, nums) => setCall({ go: g, nums })} onDone={finished} />
        : res && deal ? <Stage key={res.at} draw={w} deal={deal} res={res} live={on} fresh={act === "done"} skew={skew.current} onStep={setLanded} onDone={finished} />
        : <Preview style={w.style} list={list} n={deal?.n} />}
      {deal && !res && <p className="waiton" role="status">{w.mine ? "The list's locked and everybody can see it. Start when you're ready." : "The list's locked. It starts any moment, and you'll see it here as it happens."}</p>}
      {!res && w.mine && (deal
        ? <><button className="b pri wide-b big-go" disabled={busy} onClick={() => void step("run")}>{busy ? "Here we go" : w.style === "wheel" ? "Spin it" : w.style === "hat" ? "Pull a name" : "Drop the balls"}</button><button className="b sec wide-b" onClick={() => void doing({ do: "open" })}>Open the list again</button></>
        : <><button className="b pri wide-b big-go" disabled={busy || !list.length} onClick={() => void step("lock")}>{w.style === "balls" ? "Lock it and deal the numbers" : "Lock the list"}</button><p className="fine">Nobody can be added or taken out after this, so everybody sees exactly who's in before it starts.</p></>)}
      {note && <p className="trouble" role="alert">{note}</p>}
      {me ? <Mine e={me} total={total} res={on ? null : res} balls={deal?.n ? held?.get(me.name) : undefined} deal={deal} out={out} on={on} />
        : !w.mine && list.length > 0 && <p className="fine notin">{proven ? "You're not in this one." : "You're not in this one, as far as we can tell. If you sent something in the LIVE, prove your TikTok is yours in the Live app and your entries show up here."}</p>}
      {on && deal && held && call.nums.length > 0 && call.nums.length === deal.k - 1 && <LastBall held={held} deal={deal} out={call.nums} gone={gone} me={me?.name} />}
      {on && deal && held && call.nums.length > 0 && <Alive held={held} out={call.nums} list={list} me={me?.name} gone={gone} all={deal.k} />}
      {on && deal && res && w.style === "wheel" && w.knockout && <Standing deal={deal} steps={res.steps} landed={landed} me={me?.name} />}
      {!on && (
        <>
          {!deal && w.rule && <Ways w={w} />}
          <h3>{res ? "Who was in it" : "Who's in it"}</h3>
          {total > 0 && <p className="fine countup"><b translate="no">{num(list.length)}</b> {list.length === 1 ? "person" : "people"}, <b translate="no">{num(total)}</b> {total === 1 ? "entry" : "entries"}{deal?.n ? <>. <span>{`Every entry holds ${deal.each} ${deal.each === 1 ? "set" : "sets"} of ${deal.k} numbers out of ${deal.n}.`}</span></> : ""}</p>}
          {!deal && w.mine && (
            <form className="addin" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && (await doing({ do: "add", text }))) setText(""); }}>
              <label className="box"><span>Add people, one to a line. Use their TikTok @ and we'll match them up. "@jess 3" gives Jess three entries.</span><div><textarea translate="no" rows={4} value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} placeholder={"@jess 3\n@moose\nKat x2"} /></div></label>
              <button className="b sec" disabled={!text.trim()}>Add them</button>
            </form>
          )}
          {list.length ? <People d={d} list={list} total={total} held={held} near={nearest} go={go} doing={doing} /> : <p className="soft">{w.rule ? "Nobody yet. They'll appear by themselves while the LIVE's on." : "Nobody yet."}</p>}
          {!deal && d.close.length > 0 && w.rule && <><h3>Nearly in</h3><ul className="near">{d.close.map((c) => <li key={c.name + (c.at ?? "")}><b translate="no">{c.name}</b><i><u style={{ width: `${Math.min(100, (c.coins / w.rule!.min) * 100)}%` }} /></i><small translate="no">{num(c.coins)} / {num(w.rule!.min)}</small></li>)}</ul></>}
          {!deal && w.mine && d.away.length > 0 && <><h3>Not on the site yet</h3><p className="fine">{d.away.length === 1 ? "They got there, but there's no account here with their TikTok on it, so they're not in it." : "They got there, but there's no account here with their TikTok on it, so they're not in it. The moment one of them joins and proves it, they are."}</p><ul className="away6">{d.away.slice(0, 60).map((a) => <li key={a.name + (a.at ?? "")} translate="no">{a.at ? `@${a.at}` : a.name}</li>)}</ul></>}
          {res && w.mine && owner && !w.sentAt && <PayWinners names={res.winners} entries={deal?.entries ?? []} why={w.title} sent={() => void doing({ do: "sent", on: true })} />}
          <Proof w={w} />
          {w.mine && (
            <>
              {edit ? (
                <form className="rows card2" onSubmit={async (e) => { e.preventDefault(); if (await doing({ do: "edit", ...sent(edit) })) setEdit(null); }}><Fields f={edit} set={(c) => setEdit({ ...edit, ...c })} owner={owner} gifts={gifts} /><button className="b pri">Save it</button></form>
              ) : (
                <div className="row2">
                  {res && <button className="b sec" aria-pressed={Boolean(w.sentAt)} onClick={() => void doing({ do: "sent", on: !w.sentAt })}>{w.sentAt ? "Prize sent. Undo" : "Mark the prize as sent"}</button>}
                  {res ? <button className="b sec" onClick={() => void again()}>Run it again</button> : !deal && <button className="b sec" onClick={() => setEdit(formOf(w))}>Change the details</button>}
                  {res && w.official && <button className="b sec" onClick={() => go("fire")}>To the campfire</button>}
                </div>
              )}
            </>
          )}
          {(w.mine || owner) && <button className="link bad" onClick={async () => { if (!sure) return setSure(true); await drawing({ do: "drop", id }); back(); }}>{sure ? "Delete it, for good?" : "Delete this draw"}</button>}
        </>
      )}
    </Page>
  );
}
/** How to get in, in one plain sentence each. */
function Ways({ w }: { w: Draw }) {
  const r = w.rule!;
  return (
    <div className="rulenote">
      {r.min > 0 && <p>{r.gift ? <>Send <b translate="no">{num(r.min)}</b> coins of <b translate="no">{r.gift}</b> in one of <span translate="no">{w.host}</span>'s LIVEs and you're in.</> : <>Send <b translate="no">{num(r.min)}</b> coins or more in one of <span translate="no">{w.host}</span>'s LIVEs and you're in.</>} {r.each && "Every time you reach it again is another entry."}</p>}
      {r.word && <p>Say <b translate="no">{r.word}</b> in <span translate="no">{w.host}</span>'s LIVE chat for a free entry.</p>}
      {r.site && <p>This one's just for people with an account here. Prove your TikTok's yours in the Live app, so we know it's you.</p>}
    </div>
  );
}
const split = (c: string) => c.split("-").map(Number);
const hitsOf = (c: string, out: number[]) => split(c).reduce((n, x) => n + Number(out.includes(x)), 0);
/** Sets of numbers, best match first, with the balls that came out lit up. */
function Sets({ sets, out, on }: { sets: string[]; out?: number[]; on?: boolean }) {
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => { const lit = out ?? []; return lit.length ? sets.map((c) => [c, hitsOf(c, lit)] as const).sort((a, b) => b[1] - a[1]) : sets.map((c) => [c, 0] as const).sort((a, b) => { const [x, y] = [split(a[0]), split(b[0])]; for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }); }, [sets, out]);
  const need = out?.length ?? 0;
  return (
    <>
      <ul className="sets" translate="no">{sorted.slice(0, all ? 4000 : 12).map(([c, h]) => <li key={c} className={need && h === need ? "alive" : need && (on || h < need) ? "dead" : undefined}>{split(c).map((n) => <i key={n} className={out?.includes(n) ? "hit" : undefined}>{n}</i>)}</li>)}</ul>
      {sorted.length > 12 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${num(sorted.length)}`}</button>}
    </>
  );
}
/** Your own entries, first thing under the show. */
function Mine({ e, total, res, balls: sets, deal, out, on }: { e: Entry; total: number; res: Result | null; balls?: string[]; deal: Deal | null; out?: number[]; on: boolean }) {
  const won = res?.winners.includes(e.name);
  const alive = sets && out?.length ? sets.filter((c) => hitsOf(c, out) === out.length).length : -1;
  return (
    <section className={`mineis${won ? " yay" : ""}`}>
      <h3>{won ? "You won" : "You're in it"}</h3>
      <p><b translate="no">{num(e.tickets)}</b> {e.tickets === 1 ? "entry" : "entries"}, <b translate="no">{pct(e.tickets / total)}</b> <span>chance</span>{on && alive >= 0 && <>. <span>{alive ? `${num(alive)} of your sets still alive` : "None of your sets are left in this one"}</span></>}</p>
      {sets && deal && <><h4>{`Your ${num(sets.length)} sets of numbers`}</h4><Sets sets={sets} out={out} on={on} /></>}
    </section>
  );
}
/** While the balls drop: whose numbers can still come up, and how good their chance is now. */
function Alive({ held, out, list, me, gone, all }: { held: Map<string, string[]>; out: number[]; list: Entry[]; me?: string; gone: string[]; all: number }) {
  const rows = list.filter((e) => !gone.includes(e.name)).map((e) => [e.name, held.get(e.name)!.filter((c) => hitsOf(c, out) === out.length).length] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const sum = rows.reduce((n, [, x]) => n + x, 0);
  if (out.length >= all) return null;
  return <section className="alive2"><h3>Still in it</h3>{rows.length ? <ul className="ins">{rows.slice(0, 8).map(([n, x]) => <li key={n} className={n === me ? "me" : undefined}><b translate="no">{n}</b><span translate="no">{num(x)}</span><small translate="no">{pct(x / sum)}</small></li>)}</ul> : <p className="soft">Nobody holds these. The balls go back in.</p>}{rows.length > 8 && <p className="fine">{`And ${num(rows.length - 8)} more`}</p>}</section>;
}
/** One ball to go. Every number that can still come up has somebody's name on it. */
function LastBall({ held, deal, out, gone, me }: { held: Map<string, string[]>; deal: Deal; out: number[]; gone: string[]; me?: string }) {
  const who = useMemo(() => { const m = new Map<number, string>(); for (const [name, sets] of held) if (!gone.includes(name)) for (const c of sets) { const q = split(c); if (q.filter((x) => out.includes(x)).length === out.length) m.set(q.find((x) => !out.includes(x))!, name); } return [...m].sort((a, b) => a[0] - b[0]); }, [held, out.join(), gone.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!who.length || !deal.k) return null;
  return <section className="lastball"><h3>One ball to go</h3><p>Whichever of these drops, that's who wins.</p><ul>{who.map(([n, name]) => <li key={n} className={name === me ? "me" : undefined}><i style={{ "--k": COLOURS[(n - 1) % COLOURS.length] } as Record<string, string>} translate="no">{n}</i><b translate="no">{name}</b></li>)}</ul></section>;
}
/** A knockout, as it goes: everybody, and who's out. Nobody's a winner here until there's only the winners left. */
function Standing({ deal, steps, landed, me }: { deal: Deal; steps: string[]; landed: number; me?: string }) {
  const rows = useMemo(() => {
    const lost = new Map<string, number>();
    const when = new Map<string, number>();
    steps.slice(0, landed).forEach((n, i) => { lost.set(n, (lost.get(n) ?? 0) + 1); when.set(n, i); });
    return deal.entries.map((e) => ({ name: e.name, left: e.tickets - (lost.get(e.name) ?? 0), had: e.tickets, at: when.get(e.name) ?? -1 })).sort((a, b) => Number(b.left > 0) - Number(a.left > 0) || (a.left > 0 ? b.left - a.left : b.at - a.at));
  }, [deal, steps, landed]);
  const up = rows.filter((r) => r.left > 0).length;
  return <section className="standing"><h3>{up === 1 ? "Last one standing" : `${num(up)} still standing`}</h3><ul>{rows.slice(0, 60).map((r) => <li key={r.name} className={`${r.left ? "" : "gone4"}${r.name === me ? " me" : ""}`}><b translate="no">{r.name}</b>{r.left > 0 && r.had > 1 && <small translate="no">{r.left}</small>}{!r.left && <small>Out</small>}</li>)}</ul>{rows.length > 60 && <p className="fine">{`And ${num(rows.length - 60)} more`}</p>}</section>;
}
function People({ d, list, total, held, near, go, doing }: { d: OneDraw; list: Entry[]; total: number; held: Map<string, string[]> | null; near(name: string): number[] | undefined; go(p: string): void; doing(b: Record<string, unknown>): Promise<boolean> }) {
  const [find, setFind] = useState("");
  const [see, setSee] = useState("");
  const [all, setAll] = useState(false);
  const w = d.draw;
  const q = find.trim().toLowerCase().replace(/^@/, "");
  const some = q ? list.filter((e) => e.name.toLowerCase().includes(q) || e.at?.includes(q) || e.u?.includes(q)) : list;
  const host = w.mine && !w.deal;
  return (
    <>
      {list.length > 12 && <Box label="Find a name or an @" value={find} onChange={setFind} type="search" autoComplete="off" autoCapitalize="none" />}
      <ul className="ins full">
        {some.slice(0, all || q ? 2000 : 25).map((e) => {
          const key = e.id ?? e.name;
          const sets = held?.get(e.name);
          const out = near(e.name);
          const typed = host ? d.typed.filter((t) => t.id === e.id) : [];
          const maybe = typed.find((t) => t.maybe)?.maybe;
          const won = w.result?.winners.includes(e.name);
          return (
            <li key={key} className={`${e.id === d.me ? "me" : ""}${won ? " won1" : ""}`}>
              <div className="r1">
                {e.u ? <button className="facebtn" aria-label={e.name} onClick={() => go(`@${e.u}`)}><Face u={e.u} /></button> : <Mug who={{ name: e.name, pic: e.at ? d.pics[e.at] : undefined }} />}
                <span className="txt"><b translate="no">{e.name}</b><span>{e.at && <a href={`https://www.tiktok.com/@${encodeURIComponent(e.at)}`} target="_blank" rel="noopener noreferrer" translate="no">@{e.at}</a>}{e.at && " "}{e.u ? <em className="inn">In the squad</em> : !e.at && <em>Typed in</em>}{!w.deal && e.live && <em className="hot">From the LIVE</em>}</span></span>
                <span className="odds"><b translate="no">{pct(e.tickets / total)}</b><small><b translate="no">{num(e.tickets)}</b> {e.tickets === 1 ? "entry" : "entries"}</small></span>
              </div>
              {typed[0] && <span className="step"><button aria-label={`One less for ${e.name}`} onClick={() => void doing({ do: "entry", entry: typed[0].n, tickets: typed[0].tickets - 1 })}><Icon d="M6 12h12" /></button><b translate="no">{typed[0].tickets}</b><button aria-label={`One more for ${e.name}`} onClick={() => void doing({ do: "entry", entry: typed[0].n, tickets: typed[0].tickets + 1 })}><Icon d="M12 6v12M6 12h12" /></button>{maybe && <button className="link" onClick={() => void doing({ do: "link", entry: typed.find((t) => t.maybe)!.n, u: maybe.u })}>{`Is this @${maybe.u} in the squad?`}</button>}</span>}
              {sets && <><button className="link" aria-expanded={see === key} onClick={() => setSee(see === key ? "" : key)}>{see === key ? "Hide the numbers" : out?.length ? `Best match: ${Math.max(...sets.map((c) => hitsOf(c, out)))} of ${out.length}` : "See the numbers"}</button>{see === key && <Sets sets={sets} out={out} />}</>}
            </li>
          );
        })}
      </ul>
      {!q && some.length > 25 && <button className="b sec wide-b" onClick={() => setAll(!all)}>{all ? "Just the first 25" : `Show all ${num(some.length)}`}</button>}
      {q && !some.length && <p className="soft">Nobody by that name is in this one.</p>}
    </>
  );
}
function Preview({ style, list, n = 16 }: { style: Style; list: Entry[]; n?: number }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (style === "wheel" && c.current) drawWheel(c.current, list.length ? slices(list) : slices(["", "", "", "", "", ""].map((name) => ({ name, tickets: 1 }))), 0); }, [style, list]);
  return style === "wheel" ? <div className="show"><canvas ref={c} className="wheelc" role="img" aria-label="The wheel" /></div> : <div className="show idle">{style === "hat" ? <img className="hatc" src="/icons/hat.webp" alt="" /> : <i className="ballsc">{(n ? Array.from({ length: Math.min(n, 24) }, (_, i) => i + 1) : [7, 14, 3]).map((x) => <u key={x}>{x}</u>)}</i>}</div>;
}
type Line = [string, string | undefined, Kind];
/** What's just happened, under the show. A name going past is small and quiet, somebody out is crossed out, and gold's only ever for a winner. */
const Calls = ({ soon, line }: { soon: number; line: Line }) => <p className={`calls${soon > 0 || !line[2] ? "" : ` is-${line[2]}`}`} role="status">{soon > 0 ? <><span>Starts in</span><b translate="no">{soon}</b></> : line[1] !== undefined ? <><span>{line[0]}</span><b key={`${line[2] === "pass" ? "" : line[0]}${line[2] === "pass" ? "" : line[1]}`} translate="no">{line[1]}</b></> : <b translate={/[a-z]/i.test(line[0]) ? undefined : "no"}>{line[0]}</b>}</p>;
/** Seconds to go, for everybody at once. */
function useSoon(res: Result | null, skew: number) {
  const [soon, setSoon] = useState(0);
  const starts = res?.starts;
  useEffect(() => {
    if (!starts) return;
    const look = () => { const s = Math.ceil((Date.parse(starts) - Date.now() - skew) / 1000); setSoon(Math.max(0, s)); return s; };
    if (look() <= 0) return;
    const t = setInterval(() => { if (look() <= 0) clearInterval(t); }, 200);
    return () => clearInterval(t);
  }, [starts, skew]);
  return soon;
}
/** The ball machine. It's rolled out as soon as the list's locked, so it's warm and turning before anybody presses anything. */
function Machine({ deal, res, skew, onDone, onCall }: { deal: Deal; res: Result | null; skew: number; onDone(): void; onCall(go: number, nums: number[]): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const flat = useRef<HTMLCanvasElement>(null);
  const [show, setShow] = useState<BallShow | null>(null);
  const [state, setState] = useState<"" | "ready" | "flat">(() => (calm() ? "flat" : ""));
  const [far, setFar] = useState(0);
  const [line, setLine] = useState<Line>(["", undefined, ""]);
  const soon = useSoon(res, skew);
  const skip = useRef<() => void>(() => undefined);
  const tell = useRef({ onDone, onCall });
  tell.current = { onDone, onCall };
  useEffect(() => {
    if (state === "flat") return;
    let dead = false;
    let mine: BallShow | null = null;
    const canvas = c.current!;
    const lost = (e: Event) => { e.preventDefault(); rough.on(); if (!dead) setState("flat"); };
    canvas.addEventListener("webglcontextlost", lost);
    rough.start();
    void document.fonts?.load?.('800 40px "National Park"').catch(() => undefined);
    void import("../scene/balls.js").then((m) => m.makeBalls(canvas, { n: deal.n, k: deal.k, easy: rough.is() || (navigator.hardwareConcurrency || 8) < 5, hear, step: (n) => !dead && setFar(n), stop: () => dead })).then((s) => {
      rough.done();
      if (!s) return;
      if (dead) return s.dispose();
      mine = s;
      setShow(s);
      setState("ready");
    }).catch((e: unknown) => { console.error("[balls]", e); rough.done(); if (!dead) setState("flat"); });
    return () => { dead = true; rough.done(); canvas.removeEventListener("webglcontextlost", lost); mine?.dispose(); };
  }, [state === "flat"]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = res?.at;
  useEffect(() => {
    if (!res?.balls || (state !== "flat" && !show)) return;
    let over = false;
    const clock = () => (Date.now() + skew - Date.parse(res.starts)) / 1000;
    const say = (a: string, b?: string) => setLine([a, b, b ? "win" : ""]);
    const end = () => { if (over) return; over = true; tell.current.onDone(); };
    const call = (g: number, nums: number[]) => tell.current.onCall(g, nums);
    if (state === "flat") { const s = balls(flat.current!, deal, res, { clock, onSay: say, onCall: call, onDone: end }); skip.current = s.skip; return () => s.stop(); }
    show!.play({ draws: res.balls.draws, beats: ballBeats(res.balls.draws, deal.k), clock, onSay: say, onCall: call, onDone: end });
    skip.current = () => show!.skip();
    return () => { over = true; };
    // Once for each result. It can't change.
  }, [at, show, state === "flat"]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="show machine">
      {state === "flat" ? <canvas ref={flat} className="ballc" role="img" aria-label={STYLES.balls[0]} /> : <div className={`drum9${state === "ready" ? " lit9" : ""}`}><canvas ref={c} role="img" aria-label={STYLES.balls[0]} />{state === "" && <p role="status"><i style={{ "--far": Math.max(0.06, far) } as Record<string, number>} />Rolling out the machine.</p>}</div>}
      {res && <Calls soon={soon} line={line} />}
      {res && <button className="b sec" onClick={() => skip.current()}>Skip to the winner</button>}
    </div>
  );
}
/** The wheel or the hat, then the winner. Anybody opening it afterwards just gets the winner. */
function Stage({ draw, deal, res, live, fresh, skew, onDone, onStep }: { draw: Draw; deal: Deal; res: Result; live: boolean; /** They watched it, so it's worth a bit of paper in the air. */ fresh: boolean; skew: number; onDone(): void; onStep(done: number): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const bang = useRef<HTMLCanvasElement>(null);
  const show = useRef<Show | null>(null);
  const [line, setLine] = useState<Line>(["", undefined, ""]);
  const [slip, setSlip] = useState(-1);
  const [over, setOver] = useState(!live);
  const soon = useSoon(live ? res : null, skew);
  const tell = useRef({ onDone, onStep });
  tell.current = { onDone, onStep };
  useEffect(() => {
    if (!live) return;
    const end = () => { setOver(true); tell.current.onDone(); };
    const clock = () => (Date.now() + skew - Date.parse(res.starts)) / 1000;
    if (draw.style === "wheel") show.current = wheel(c.current!, deal, res, draw.knockout, { clock, onSay: (a, b, k = "") => setLine([a, b, k]), onDone: end, onStep: (n) => tell.current.onStep(n) });
    else {
      let was = -1;
      const t = setInterval(() => {
        const i = Math.floor((clock() - 1.7) / 3);
        if (i >= res.steps.length) { clearInterval(t); return end(); }
        if (i > was) { was = i; setSlip(i); setLine(["Winner", res.steps[i], "win"]); hear("page"); hear("win"); }
      }, 120);
      show.current = { stop: () => clearInterval(t), skip: () => { clearInterval(t); end(); } };
    }
    return () => show.current?.stop();
    // Once. The result can't change.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (over && fresh && bang.current) return confetti(bang.current); }, [over, fresh]);
  return (
    <div className={`show${over ? " ended" : ""}`}>
      {!over && (draw.style === "hat" ? <div className={`hatshow${slip >= 0 ? " out" : ""}`}>{slip >= 0 && <b key={slip} className="slip" translate="no">{res.steps[slip]}</b>}<img className="hatc" src="/icons/hat.webp" alt="" /></div> : <canvas ref={c} className="wheelc" role="img" aria-label={STYLES[draw.style][0]} />)}
      {!over && <Calls soon={soon} line={line} />}
      {!over && <button className="b sec" onClick={() => show.current?.skip()}>Skip to the winner</button>}
      {over && <div className="won"><canvas ref={bang} aria-hidden="true" /><span>{res.winners.length > 1 ? "The winners" : "The winner"}</span>{res.winners.map((n) => { const e = deal.entries.find((x) => x.name === n); return <strong key={n} translate="no">{n}{e?.at && !n.includes(`@${e.at}`) && <small>@{e.at}</small>}</strong>; })}{draw.prize && <p translate="no">{draw.prize}</p>}<small>{ago(res.at)}</small>{draw.sentAt && <small>The prize has been sent</small>}</div>}
    </div>
  );
}
/** Anybody can work the whole thing out again, right here in their own browser. */
function Proof({ w }: { w: Draw }) {
  const [ok, setOk] = useState<ReturnType<typeof check> | null>(null);
  const { result: res, deal } = w;
  const b = res?.balls;
  const line = (good: boolean, yes: string, no: string) => <li className={good ? "good" : "bad"}><Icon d={good ? "M5 13l4 4L19 7" : "M6 6l12 12M18 6L6 18"} />{good ? yes : no}</li>;
  return (
    <details className="quiet fairly">
      <summary>{res ? "How it was drawn, and how to check it" : "How this stays fair"}</summary>
      <p>The secret that picks the winner was made the moment this draw was, before anybody was in it. Its fingerprint is below and can't be changed. After the draw the secret comes out, and anybody can check that it fits.</p>
      {res && deal && <button className="b sec" onClick={() => setOk(check(w))}>Check it now</button>}
      {ok && <ul className="ticks" role="status">
        {line(ok.seal, "The secret fits the fingerprint that was on show from the start.", "The secret doesn't fit the fingerprint.")}
        {line(ok.list, "The locked list is exactly the one it was drawn from.", "The list isn't the one it was drawn from.")}
        {line(ok.result, "Working it out again gives the same result, in the same order.", "Working it out again gives a different result.")}
      </ul>}
      {b && deal && <><h4>The balls</h4><ol className="proof2">{b.draws.map((x, i) => <li key={i}><span translate="no">{x.nums.join(" ")}</span> <b translate={x.name ? "no" : undefined}>{x.name ?? "Nobody left holds those"}</b></li>)}</ol></>}
      {b && deal?.v === 2 && <p>Every set of numbers anybody held was as likely as any other. Sets nobody held couldn't come up, so no go was wasted.</p>}
      {res && !b && <p>{w.knockout ? "Each spin knocked out one entry at random. Somebody's gone when their last entry is, so more entries really is a better chance." : w.style === "wheel" ? "Each slice is as wide as that person's share of the entries, and the stop was picked at random before it spun." : "One slip in the hat for every entry, pulled at random."}</p>}
      {res && w.knockout && res.steps.length > 0 && <p className="fine"><span>Out, in order:</span> <span translate="no">{res.steps.slice(-40).join(", ")}</span></p>}
      {deal && deal.again > 0 && <p className="fine">{deal.again === 1 ? "The list was opened up again once before it was drawn." : `The list was opened up again ${deal.again} times before it was drawn.`}</p>}
      <dl className="codes"><div><dt>Fingerprint</dt><dd translate="no">{w.seal}</dd></div>{deal && <div><dt>List code</dt><dd translate="no">{deal.seed}</dd></div>}{res && <div><dt>Secret</dt><dd translate="no">{res.secret}</dd></div>}</dl>
    </details>
  );
}
