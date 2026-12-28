import { Support } from "./Support";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { entry } from "../lib/home/manual";
import { KINDS, topicsOf, type Kind, type Ticket } from "../lib/home/tickets";
import { getHelp, help, lastTrouble, sendMedia, thisDevice } from "./api";
import { ago, Icon, Pick, Sheet } from "./bits";
import { APPS, type App } from "./content";
import type { Engine } from "./engine";
import { answerOf, FAQ, search, type Answer } from "./faq";
import { Box, Drop, Lever } from "./fields";
import { tr } from "./lang";
import { draft } from "./now";
import { shrink } from "./share";
import { appName, Lamps, Marker, Thread, titleOf } from "./Tickets";
import { Page } from "./Win";

type Say = Engine["say"];
type Tab = "ask" | "answers" | "mine";
/** Answers first, a ticket if that doesn't do it, and a place to see where each one's up to. */
export function Help({ from, dots, say, go, seen }: { /** The app they were in when they asked. */ from: string; dots: number; say: Say; go(p: string): void; seen(): void }) {
  const [tab, setTab] = useState<Tab>(dots ? "mine" : "ask");
  const [list, setList] = useState<Ticket[] | null | undefined>(undefined);
  const [on, setOn] = useState("");
  const load = useCallback(async () => setList(await getHelp()), []);
  useEffect(() => { void load(); }, [load, dots]);
  const t = list?.find((x) => x.id === on);
  const open = (x: Ticket) => { setOn(x.id); if (x.fresh) void help({ do: "read", id: x.id }).then(() => { void load(); seen(); }); };
  return (
    <Page className="help">
      <Pick label="Help" value={tab} options={[["ask", "Get help"], ["answers", "Answers"], ["mine", dots ? `My tickets (${dots})` : "My tickets"]]} onPick={setTab} />
      <div hidden={tab !== "ask"}><AskFor from={from} sent={async (id) => { say("Got it, partner. It's on Brent's desk.", "cheer"); await load(); setTab("mine"); setOn(id); }} /></div>
      {tab === "answers" && <Answers go={go} ask={() => setTab("ask")} />}
      {tab === "mine" && (list === undefined ? <p className="soft" role="status">Looking for your tickets.</p> : !list ? <><p className="soft">They didn't load. Try again in a moment.</p><div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div></>
        : list.length ? <ul className="tix">{list.map((x) => (
          <li key={x.id}><button className={x.fresh ? "fresh" : undefined} onClick={() => open(x)}>
            <span><b>{titleOf(x)}</b><small>{appName(x.app) && <span>{appName(x.app)}</span>}<span>{ago(x.notes.at(-1)?.at ?? x.at)}</span></small><q translate="no">{x.notes.at(-1)?.body ?? x.body}</q></span>
            <Lamps state={x.state} />
          </button></li>
        ))}</ul> : <><p className="soft">Nothing sent yet. Anything you send shows up here, with Brent's answers.</p></>)}
      {t && <Mine key={t.id} t={t} close={() => setOn("")} done={load} />}
    </Page>
  );
}
/** The ? button: how this exact page works, the questions people ask about it, and a way to say it's broken. */
export function HelpHere({ spot, close, tell, tyrone }: { spot: string; close(): void; tell(app: string): void; tyrone(q: string): void }) {
  const m = entry(spot);
  const app = spot === "page" ? "you" : spot.split(".")[0];
  const some = FAQ.filter((f) => f.app === (spot === "home" ? "settings" : app) && (spot !== "home" || f.id === "home")).slice(0, 4);
  if (!m) return null;
  return (
    <Sheet title={m.name} close={close} className="here">
      <p className="lede">{m.what}</p>
      <ul className="hows">{m.how.map((h) => <li key={h}>{h}</li>)}</ul>
      {some.length > 0 && <><h3>People also ask</h3>{some.map((f) => <details className="ans" key={f.id} name="here"><summary><b>{f.q}</b></summary><p>{f.a}</p></details>)}</>}
      <div className="row2"><button className="b sec" onClick={() => tyrone(tr(`How does this work: ${tr(m.name)}?`))}>Ask Tyrone</button><button className="b sec" onClick={() => tell(app)}>Something's wrong here</button></div>
    </Sheet>
  );
}
function Mine({ t, close, done }: { t: Ticket; close(): void; done(): Promise<void> }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    const r = await help({ do: "add", id: t.id, text });
    setBusy(false);
    if (!r.ok) return setNote(r.error === "slow down" ? "That's plenty for one day. Brent's got them all." : "That didn't send. Try again in a moment.");
    setText("");
    setNote("");
    await done();
  };
  return (
    <Sheet title={titleOf(t)} close={close} busy={busy}>
      <div className="ticket">
        <Lamps state={t.state} />
        <Thread t={t} />
        {!t.notes.length && <p className="fine">Brent reads every one. His answer will show up here.</p>}
        <form onSubmit={send}>
          <label className="box"><span>Add something</span><div><textarea rows={2} maxLength={2000} value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} /></div></label>
          {note && <p className="trouble" role="alert">{note}</p>}
          <button className="b pri" disabled={busy || !text.trim()}>{busy ? "Sending" : "Send"}</button>
        </form>
      </div>
    </Sheet>
  );
}

const WHERE: [string, string][] = [["home", "Home screen"], ...(Object.entries(APPS) as [App, string][]).filter(([k]) => k !== "help").sort((a, b) => a[1].localeCompare(b[1]))];
type Form = { kind: Kind | ""; app: string; topic: string; about: string; body: string };
const kept = (from: string): Form => { try { const f = JSON.parse(draft.get("ticket") || "null") as Form | null; if (f?.body) return f; } catch { /* Nothing worth keeping. */ } return { kind: from ? "broken" : "", app: from, topic: "", about: "", body: "" }; };
/** Pick what it is and the words write themselves. All of it can be changed before it goes. */
function AskFor({ from, sent }: { from: string; sent(id: string): Promise<void> }) {
  const [f, setF] = useState<Form>(() => kept(from));
  const [pic, setPic] = useState<{ blob: Blob; w: number; h: number } | null>(null);
  const marked = useRef<{ blob: Blob; w: number; h: number } | null>(null);
  const [device, setDevice] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const details = [thisDevice(), lastTrouble() && `Last error: ${lastTrouble()}`].filter(Boolean).join("\n");
  useEffect(() => draft.set("ticket", f.body.trim() ? JSON.stringify(f) : ""), [f]);
  /** What we last wrote for them. If it's still exactly that, picking something else may replace it. */
  const ours = useRef("");
  const set = (c: Partial<Form>) => setF((o) => {
    const n = { ...o, ...c };
    if ("kind" in c) { n.topic = ""; if (c.kind === "broken" && !n.app) n.app = from; }
    if ("app" in c && !topicsOf(n.kind, n.app).some((t) => t.id === n.topic)) n.topic = "";
    if ("kind" in c || "app" in c || "topic" in c) {
      const line = topicsOf(n.kind, n.app).find((t) => t.id === n.topic)?.line;
      const fresh = line ? tr(line) : "";
      if (!o.body.trim() || o.body === ours.current) { n.body = fresh; ours.current = fresh; }
    }
    return n;
  });
  const pickTopic = (topic: string) => { set({ topic }); setTimeout(() => { const b = box.current; if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }, 60); };
  const topics = topicsOf(f.kind, f.app);
  const tip = answerOf(topics.find((t) => t.id === f.topic)?.faq) ?? (f.kind && f.kind !== "person" && f.kind !== "idea" && f.body !== ours.current ? search(f.body.replace(ours.current, ""), 4)[0] : undefined);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!f.kind) return setNote("Pick what it's about first.");
    if (f.body.trim().length < 3 || (f.body === ours.current && !marked.current)) { box.current?.focus(); return setNote("Finish the sentence, or add a picture, so Brent knows what to look for."); }
    setBusy(true);
    setNote("");
    let media: string | undefined;
    if (marked.current) {
      const up = await sendMedia(marked.current.blob, marked.current);
      if (!up.ok) { setBusy(false); return setNote("The picture didn't go. Try again, or take it off and send the rest."); }
      media = up.id;
    }
    const r = await help({ do: "ask", ...f, media, device: device ? details : "" });
    setBusy(false);
    if (!r.ok) return setNote(r.error === "slow down" ? "That's plenty for one day. Brent's got them all." : r.error === "text" ? "Say a little more about it first." : "That didn't send. Your words are safe here. Try again in a moment.");
    ours.current = "";
    marked.current = null;
    setPic(null);
    setF({ kind: "", app: "", topic: "", about: "", body: "" });
    await sent(String(r.id));
  };
  return (
    <form className="askfor" onSubmit={send}>
      <h3>What's going on?</h3>
      <div className="chips">{KINDS.map((k) => <button type="button" key={k.id} aria-pressed={f.kind === k.id} onClick={() => set({ kind: k.id })}>{k.label}</button>)}</div>
      {f.kind && (
        <>
          <div className="sideby">
            {(f.kind === "broken" || (f.kind === "idea" && f.topic === "app")) && <Drop label="Which app" value={f.app} options={WHERE} onPick={(app) => set({ app })} />}
            {topics.length > 0 && <Drop label={f.kind === "idea" ? "What kind of idea" : "What happened"} value={f.topic} options={topics.map((t) => [t.id, t.label])} onPick={pickTopic} />}
            {f.kind === "person" && <Box label="Who is it" prefix="@" value={f.about} onChange={(about) => set({ about })} maxLength={40} autoCapitalize="none" autoComplete="off" spellCheck={false} />}
          </div>
          {f.kind === "person" && <p className="fine">Only Brent sees this. They won't be told it was you. If you're in danger right now, call your local emergency number first.</p>}
          {tip && <Try a={tip} />}
          <label className="box"><span>In your words</span><div><textarea ref={box} rows={5} maxLength={2000} value={f.body} onChange={(e: { target: { value: string } }) => set({ body: e.target.value })} /></div></label>
          {pic ? <Marker file={pic} onDone={(blob, w, h) => { marked.current = { blob, w, h }; }} onDrop={() => { marked.current = null; setPic(null); }} />
            : <button type="button" className="b sec wide-b" onClick={() => file.current?.click()}><Icon d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />Add a picture</button>}
          <input ref={file} type="file" accept="image/*" hidden onChange={async (e: { target: HTMLInputElement }) => { const p = e.target.files?.[0]; e.target.value = ""; if (!p) return; const s = await shrink(p, 1500); if (typeof s === "string") return setNote("That picture didn't work. Try a JPEG or PNG."); setNote(""); setPic(s); }} />
          {f.kind !== "person" && f.kind !== "idea" && <><Lever on={device} flip={setDevice}>Send what device I'm on</Lever>{device && <p className="fine tiny" translate="no">{details}</p>}</>}
          {note && <p className="trouble" role="alert">{note}</p>}
          <button className="b pri wide-b" disabled={busy}>{busy ? "Sending" : "Send to Brent"}</button>
        </>
      )}
    </form>
  );
}
const Try = ({ a }: { a: Answer }) => <details className="ans hunch" key={a.id}><summary><small>This might sort it</small><b>{a.q}</b></summary><p>{a.a}</p></details>;

function Answers({ go, ask }: { go(p: string): void; ask(): void }) {
  const [q, setQ] = useState("");
  const list = q.trim() ? search(q) : FAQ;
  return (
    <>
      <div className="findit"><Box label="What do you want to know?" value={q} onChange={setQ} type="search" autoComplete="off" placeholder="Eggs, password, alerts" /></div>
      {list.length ? list.map((f) => (
        <details className="ans" key={f.id} name="answers">
          <summary><b>{f.q}</b></summary>
          <p>{f.a}</p>
          <button className="b sec" onClick={() => go(f.app)}><img src={f.app === "club" ? "/critters/face/alley-fox.webp" : f.app === "mini" ? "/icons/you.webp" : `/icons/${f.app}.webp`} alt="" /><span>{`Open ${APPS[f.app as App]}`}</span></button>
        </details>
      )) : <p className="soft">Nothing about that yet.</p>}
      <div className="stack"><button className="b pri" onClick={ask}>Ask Brent</button></div>
      <Support />
    </>
  );
}
