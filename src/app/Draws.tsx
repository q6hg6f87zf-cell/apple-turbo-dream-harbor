import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tidyEntries, type Draw, type Result, type Style } from "../lib/home/draws";
import { drawing, getDraw, getDraws, type OneDraw } from "./api";
import { ago, Icon, num } from "./bits";
import type { Engine } from "./engine";
import { Box, Drop, Lever } from "./fields";
import { draft } from "./now";
import { balls, confetti, drawWheel, slices, wake, wheel, type Show } from "./spin";
import { Page } from "./Win";

const STYLES: Record<Style, [string, string]> = { wheel: ["The wheel", "Every name on it, spin for a winner"], hat: ["The hat", "Names go in, one comes out"], balls: ["The balls", "Numbered balls, like the hockey lottery"] };
const pct = (n: number) => (n >= 0.995 ? "100%" : n < 0.001 ? "<0.1%" : `${(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`);
type Say = Engine["say"];

/** Run a draw three ways. Anybody can start one; Brent's official ones end at the campfire. */
export function Draws({ owner, say, go }: { owner: boolean; say: Say; go(p: string): void }) {
  const [list, setList] = useState<{ draws: Draw[]; gifts: string[] } | null | undefined>(undefined);
  const [open, setOpen] = useState("");
  const [making, setMaking] = useState(false);
  const load = useCallback(async () => setList(await getDraws()), []);
  useEffect(() => { if (!open) void load(); }, [load, open]);
  if (open) return <Table key={open} id={open} owner={owner} gifts={list?.gifts ?? []} say={say} go={go} back={() => setOpen("")} open={setOpen} />;
  if (making) return <Make owner={owner} gifts={list?.gifts ?? []} back={() => setMaking(false)} done={(id) => { setMaking(false); setOpen(id); say("Now we need some names, partner.", "nod"); }} />;
  const row = (d: Draw) => (
    <li key={d.id}><button onClick={() => setOpen(d.id)}><Mark s={d.style} /><span className="txt"><b translate="no">{d.title}</b><span>{d.result ? <>Won by <span translate="no">{d.result.winners.join(", ")}</span></> : d.prize ? <span translate="no">{d.prize}</span> : "Open"}</span></span>{d.official && <em>Official</em>}</button></li>
  );
  const mine = list?.draws.filter((d) => d.mine) ?? [];
  const rest = list?.draws.filter((d) => !d.mine) ?? [];
  return (
    <Page className="draws">
      <div className="trio" aria-hidden="true"><Mark s="wheel" /><Mark s="hat" /><Mark s="balls" /></div>
      <button className="b pri wide-b" onClick={() => setMaking(true)}>Start a draw</button>
      {list === undefined ? <p className="soft" role="status">Oiling the wheel.</p> : !list ? <p className="soft">Couldn't reach the draws. Try again in a moment.</p> : (
        <>
          {mine.length > 0 && <><h3>Yours</h3><ul className="rooms">{mine.map(row)}</ul></>}
          <h3>From the squad</h3>
          {rest.length ? <ul className="rooms">{rest.map(row)}</ul> : <p className="soft">Official draws show up here, with everybody's entries.</p>}
        </>
      )}
      <p className="fine">Winners are picked by the site, not by the animation, and never by hand.</p>
    </Page>
  );
}
const Mark = ({ s }: { s: Style }) => (s === "balls" ? <i className="mark ballm"><u>7</u><u>14</u><u>3</u></i> : <img className="mark" src={s === "wheel" ? "/icons/draws.webp" : "/icons/hat.webp"} alt="" />);

type Form = { title: string; about: string; prize: string; style: Style; knockout: boolean; winners: number; official: boolean; live: boolean; min: string; gift: string; each: boolean };
const START: Form = { title: "", about: "", prize: "", style: "wheel", knockout: false, winners: 1, official: false, live: false, min: "500", gift: "", each: false };
const sent = (f: Form) => ({ title: f.title, about: f.about, prize: f.prize, style: f.style, knockout: f.knockout, winners: f.winners, official: f.official, rule: f.live ? { min: Math.max(1, Math.round(Number(f.min) || 0)), gift: f.gift, each: f.each } : null });
function Fields({ f, set, owner, gifts }: { f: Form; set(c: Partial<Form>): void; owner: boolean; gifts: string[] }) {
  return (
    <>
      <div className="styles" role="group" aria-label="Kind of draw">{(Object.keys(STYLES) as Style[]).map((s) => <button type="button" key={s} aria-pressed={f.style === s} onClick={() => set({ style: s })}><Mark s={s} /><b>{STYLES[s][0]}</b><small>{STYLES[s][1]}</small></button>)}</div>
      <Box label="Name it" value={f.title} onChange={(title) => set({ title })} maxLength={80} placeholder="Friday loveaway" autoComplete="off" />
      <Box label="What they win" value={f.prize} onChange={(prize) => set({ prize })} maxLength={120} autoComplete="off" />
      <label className="box"><span>Rules, or anything people should know</span><div><textarea rows={2} maxLength={400} value={f.about} onChange={(e: { target: { value: string } }) => set({ about: e.target.value })} /></div></label>
      <Drop label="How many winners" blank={null} value={String(f.winners)} options={Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)])} onPick={(v) => set({ winners: Number(v) })} />
      {f.style === "wheel" && <Lever on={f.knockout} flip={(knockout) => set({ knockout })}>Knockout: every spin sends one out, last one standing wins</Lever>}
      <Lever on={f.live} flip={(live) => set({ live })}>Fill it from my LIVE gifts</Lever>
      {f.live && (
        <div className="rule rows">
          <Box label="Coins they have to send in one LIVE" type="number" inputMode="numeric" min={1} value={f.min} onChange={(min) => set({ min })} />
          <Drop label="Which gifts count" blank="Any gift" value={f.gift} options={[...new Set([...gifts, f.gift].filter(Boolean))].map((g) => [g, g])} onPick={(gift) => set({ gift })} />
          <Lever on={f.each} flip={(each) => set({ each })}>Another entry every time they reach it again</Lever>
          <p className="fine">{owner ? "Tyrone adds them the moment they get there. Gifts from different LIVEs are never added together." : "Needs My LIVE switched on in the Live app. Gifts from different LIVEs are never added together."}</p>
        </div>
      )}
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

function Table({ id, owner, gifts, say, go, back, open }: { id: string; owner: boolean; gifts: string[]; say: Say; go(p: string): void; back(): void; open(id: string): void }) {
  const [d, setD] = useState<OneDraw | null | undefined>(undefined);
  const [text, setText] = useState(() => draft.get(`draw-${id}`));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Form | null>(null);
  const [sure, setSure] = useState(false);
  /** Set while the show's on, and after it. A draw opened later goes straight to the result. */
  const [act, setAct] = useState<"" | "on" | "done">("");
  const load = useCallback(async () => { const r = await getDraw(id); setD((was) => r ?? was ?? null); }, [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { draft.set(`draw-${id}`, text); }, [text, id]);
  const waiting = Boolean(d && !d.draw.result && d.draw.rule);
  useEffect(() => { if (!waiting) return; const t = setInterval(() => { if (!document.hidden) void load(); }, 7000); return () => clearInterval(t); }, [waiting, load]);
  const all = useMemo(() => (d ? tidyEntries([...d.typed, ...d.live]).sort((a, b) => b.tickets - a.tickets) : []), [d]);
  const total = all.reduce((n, e) => n + e.tickets, 0);
  if (d === undefined) return <Page><p className="soft" role="status">Setting the table.</p></Page>;
  if (!d) return <Page className="draws"><button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All draws</button><p className="soft">That draw isn't here any more.</p></Page>;
  const w = d.draw;
  const res = w.result;
  const doing = async (body: Record<string, unknown>) => { const r = await drawing({ id, ...body }); setNote(r.ok ? "" : r.error === "slow down" ? "Easy, partner. Give it a minute." : "That didn't take. Try again in a moment."); await load(); return r.ok; };
  const run = async () => {
    setBusy(true);
    wake();
    const r = await drawing({ do: "run", id });
    setBusy(false);
    if (!r.ok) return setNote({ empty: "Nobody's in it yet. Add some names first.", many: "That's more than 20,000 entries. Trim it a little.", closed: "This one's already been drawn." }[r.error] ?? "That didn't take. Try again in a moment.");
    setNote("");
    setAct("on");
    setD({ ...d, draw: r.draw as Draw });
  };
  const again = async () => {
    const r = await drawing({ do: "new", ...w, rule: null });
    if (!r.ok || !res) return setNote("That didn't take. Try again in a moment.");
    await drawing({ do: "add", id: r.id, text: res.entries.map((e) => `${e.name} x${e.tickets}`).join("\n") });
    open(String(r.id));
  };
  return (
    <Page className="draws">
      <button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All draws</button>
      <header className="dhead"><h3 translate="no">{w.title}</h3>{w.prize && <p className="prize" translate="no">{w.prize}</p>}{w.about && <p translate="no">{w.about}</p>}<p className="fine"><span>Run by</span> <span translate="no">{w.host}</span>{w.official && <>. <span>Official draw</span></>}</p></header>
      {res ? <Stage key={res.at} draw={w} res={res} live={act === "on"} onDone={() => { setAct("done"); if (w.official && w.mine) void drawing({ do: "tell", id }); say(w.official ? "Winner's up at the campfire, partner." : "Fair and square, partner.", "cheer"); }} />
        : <Preview style={w.style} list={all} />}
      {!res && w.mine && <button className="b pri wide-b big-go" disabled={busy || !all.length} onClick={() => void run()}>{busy ? "Here we go" : w.style === "wheel" ? "Spin it" : w.style === "hat" ? "Pull a name" : "Drop the balls"}</button>}
      {note && <p className="trouble" role="alert">{note}</p>}
      {(!res || act !== "on") && (
        <>
          {!res && w.rule && <p className="rulenote">{w.rule.gift ? <>Send <b translate="no">{num(w.rule.min)}</b> coins of <b translate="no">{w.rule.gift}</b> in one of <span translate="no">{w.host}</span>'s LIVEs and you're in.</> : <>Send <b translate="no">{num(w.rule.min)}</b> coins or more in one of <span translate="no">{w.host}</span>'s LIVEs and you're in.</>} {w.rule.each && "Every time you reach it again is another entry."}</p>}
          <h3>{res ? "Who was in it" : "Who's in it"} {total > 0 && <small translate="no">({num(total)})</small>}</h3>
          {!res && w.mine && (
            <form className="addin" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && (await doing({ do: "add", text }))) setText(""); }}>
              <label className="box"><span>Add names, one to a line. "Jess 3" gives Jess three entries.</span><div><textarea translate="no" rows={4} value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} placeholder={"Jess 3\nMoose\nKat x2"} /></div></label>
              <button className="b sec" disabled={!text.trim()}>Add them</button>
            </form>
          )}
          {all.length ? (
            <ul className="ins">
              {(res ? res.entries.map((e) => ({ ...e })).sort((a, b) => b.tickets - a.tickets) : all).slice(0, 300).map((e) => {
                const mine = d.typed.filter((t) => t.name.toLowerCase() === e.name.toLowerCase());
                const auto = d.live.find((t) => t.name.toLowerCase() === e.name.toLowerCase());
                const sum = res ? res.entries.reduce((n, x) => n + x.tickets, 0) : total;
                return (
                  <li key={e.name}><b translate="no">{e.name}</b>{!res && auto && <em>LIVE</em>}<span translate="no">{num(e.tickets)}</span><small translate="no">{pct(e.tickets / sum)}</small>
                    {!res && w.mine && mine[0] && <span className="step"><button aria-label={`One less for ${e.name}`} onClick={() => void doing({ do: "entry", entry: mine[0].id, tickets: mine[0].tickets - 1 })}><Icon d="M6 12h12" /></button><button aria-label={`One more for ${e.name}`} onClick={() => void doing({ do: "entry", entry: mine[0].id, tickets: mine[0].tickets + 1 })}><Icon d="M12 6v12M6 12h12" /></button></span>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="soft">{w.rule ? "Nobody yet. They'll appear by themselves while the LIVE's on." : "Nobody yet."}</p>}
          {res && <Proof res={res} style={w.style} knockout={w.knockout} />}
          {w.mine && (
            <>
              {edit ? (
                <form className="rows card2" onSubmit={async (e) => { e.preventDefault(); if (await doing({ do: "edit", ...sent(edit) })) setEdit(null); }}><Fields f={edit} set={(c) => setEdit({ ...edit, ...c })} owner={owner} gifts={gifts} /><button className="b pri">Save it</button></form>
              ) : (
                <div className="row2">
                  {res ? <button className="b sec" onClick={() => void again()}>Run it again</button> : <button className="b sec" onClick={() => setEdit({ title: w.title, about: w.about, prize: w.prize, style: w.style, knockout: w.knockout, winners: w.winners, official: w.official, live: Boolean(w.rule), min: String(w.rule?.min ?? 500), gift: w.rule?.gift ?? "", each: w.rule?.each ?? false })}>Change the details</button>}
                  {res && w.official && <button className="b sec" onClick={() => go("fire")}>To the campfire</button>}
                  <button className="b sec bad" onClick={async () => { if (!sure) return setSure(true); await drawing({ do: "drop", id }); back(); }}>{sure ? "Delete it?" : "Delete"}</button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Page>
  );
}
function Preview({ style, list }: { style: Style; list: { name: string; tickets: number }[] }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (style === "wheel" && c.current) drawWheel(c.current, list.length ? slices(list) : slices(["", "", "", "", "", ""].map((name) => ({ name, tickets: 1 }))), 0); }, [style, list]);
  return style === "wheel" ? <div className="show"><canvas ref={c} className="wheelc" role="img" aria-label="The wheel" /></div> : <div className="show idle">{style === "hat" ? <img className="hatc" src="/icons/hat.webp" alt="" /> : <i className="ballsc">{[7, 14, 3, 22, 9, 18].map((n) => <u key={n}>{n}</u>)}</i>}</div>;
}
/** The show, then the winner. Anybody opening it afterwards just gets the winner. */
function Stage({ draw, res, live, onDone }: { draw: Draw; res: Result; live: boolean; onDone(): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const bang = useRef<HTMLCanvasElement>(null);
  const show = useRef<Show | null>(null);
  const [line, setLine] = useState<[string, string?]>([""]);
  const [slip, setSlip] = useState(-1);
  const [over, setOver] = useState(!live);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!live) return;
    const end = () => { setOver(true); done.current(); };
    const tell = { onSay: (a: string, b?: string) => setLine([a, b]), onDone: end };
    if (draw.style === "wheel") show.current = wheel(c.current!, res, draw.knockout, tell);
    else if (draw.style === "balls") show.current = balls(c.current!, res, tell);
    else {
      const timers = res.steps.map((n, i) => setTimeout(() => { setSlip(i); setLine(["Winner", n]); }, 1700 + i * 3000));
      timers.push(setTimeout(end, 1700 + res.steps.length * 3000));
      show.current = { stop: () => timers.forEach(clearTimeout), skip: () => { timers.forEach(clearTimeout); end(); } };
    }
    return () => show.current?.stop();
    // Once. The result can't change.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (over && live && bang.current) return confetti(bang.current); }, [over, live]);
  return (
    <div className={`show${over ? " over" : ""}`}>
      {!over && (draw.style === "hat" ? <div className={`hatshow${slip >= 0 ? " out" : ""}`}>{slip >= 0 && <b key={slip} className="slip" translate="no">{res.steps[slip]}</b>}<img className="hatc" src="/icons/hat.webp" alt="" /></div> : <canvas ref={c} className={draw.style === "wheel" ? "wheelc" : "ballc"} role="img" aria-label={STYLES[draw.style][0]} />)}
      {!over && <p className="calls" role="status">{line[1] ? <><span>{line[0]}</span><b translate="no">{line[1]}</b></> : <b translate={/^[A-Z][a-z]+ .*\./.test(line[0]) ? undefined : "no"}>{line[0]}</b>}</p>}
      {!over && <button className="b sec" onClick={() => show.current?.skip()}>Skip to the winner</button>}
      {over && <div className="won"><canvas ref={bang} aria-hidden="true" /><span>{res.winners.length > 1 ? "The winners" : "The winner"}</span>{res.winners.map((n) => <strong key={n} translate="no">{n}</strong>)}{draw.prize && <p translate="no">{draw.prize}</p>}<small>{ago(res.at)}</small></div>}
    </div>
  );
}
function Proof({ res, style, knockout }: { res: Result; style: Style; knockout: boolean }) {
  const b = res.balls;
  return (
    <details className="quiet">
      <summary>How it was drawn</summary>
      {b ? <><p>Every entry held {b.each} of the possible combinations of {b.k} balls out of {b.n}. More entries, more combinations.</p><ol className="proof2">{b.draws.map((x, i) => <li key={i}><span translate="no">{x.nums.join(" ")}</span> <b translate={x.name ? "no" : undefined}>{x.name ?? "Nobody left holds those"}</b></li>)}</ol><p className="fine">Draw code <span translate="no">{b.seed}</span></p></>
        : <p>{knockout ? "Each spin knocked out one entry at random. Somebody's gone when their last entry is, so more entries really is a better chance." : style === "wheel" ? "Each slice is as wide as that person's share of the entries, and the stop was picked at random before it spun." : "One slip in the hat for every entry, pulled at random."}</p>}
      {knockout && res.steps.length > 0 && <p className="fine"><span>Out, in order:</span> <span translate="no">{res.steps.slice(-40).join(", ")}</span></p>}
    </details>
  );
}
