import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Goal, Jot, Kind, Pocket } from "../lib/home/pocket";
import { getPocket, pocket } from "./api";
import { ago, Icon, num, Pick, Sheet } from "./bits";
import { Box } from "./fields";
import { giveFile } from "./framing";
import { tr } from "./lang";
import { draft } from "./now";

export type Which = "goals" | "notes" | "memory" | "sketch";
const FACES: [Which, string, string][] = [
  ["goals", "Goals", "M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M20 4v3.5M20 4h-3.5"],
  ["notes", "Notes", "M6 4h12v11l-5 5H6zM13 20v-5h5M9 9h6M9 12.5h3"],
  ["memory", "Memory", "M12 5a3 3 0 0 0-5.6 1.4A3 3 0 0 0 5 11.5 3.2 3.2 0 0 0 7 17a3 3 0 0 0 5 1.6M12 5a3 3 0 0 1 5.6 1.4A3 3 0 0 1 19 11.5 3.2 3.2 0 0 1 17 17a3 3 0 0 1-5 1.6M12 5v13.6"],
  ["sketch", "Sketch", "M4 20c3 0 3-3 5-3a2.5 2.5 0 1 1 0 5M9.5 14.5L19 5a1.9 1.9 0 0 1 2.6 2.6L12 17"],
];
/** The four pockets under the chat bar. A dot on Goals means there's something left for today. */
export function Pockets({ open, left }: { open(w: Which): void; left: number }) {
  return <nav className="pockets" aria-label="Your pockets">{FACES.map(([k, name, d]) => <button type="button" key={k} onClick={() => open(k)}><Icon d={d} /><span>{name}</span>{k === "goals" && left > 0 && <em translate="no" aria-label={`${left} left today`}>{left}</em>}</button>)}</nav>;
}
export const leftToday = (p: Pocket | null) => p?.goals.filter((g) => g.kind === "daily" && g.done < g.target).length ?? 0;
/** One copy of their goals and notes for as long as the chat's open. */
export function usePocket() {
  const [p, setP] = useState<Pocket | null>(null);
  const load = useCallback(async () => { const r = await getPocket(); if (r) setP(r); return Boolean(r); }, []);
  useEffect(() => void load(), [load]);
  const act = useCallback(async (body: Record<string, unknown>) => { const r = await pocket(body); if (r) setP(r); return Boolean(r); }, []);
  return { p, act, load };
}
type Act = (b: Record<string, unknown>) => Promise<boolean>;
const lang = () => document.documentElement.lang || "en";
const KINDS: [Kind, string][] = [["daily", "Every day"], ["weekly", "Every week"], ["once", "Just once"]];
/** Goals, ticked with a thumb. A missed day never costs anything; the count just starts again. */
export function Goals({ p, act, ask, close }: { p: Pocket | null; act: Act; ask(text: string): void; close(): void }) {
  const [making, setMaking] = useState(false);
  const [f, setF] = useState<{ title: string; kind: Kind; target: string; due: string }>({ title: "", kind: "daily", target: "1", due: "" });
  const [note, setNote] = useState("");
  const [sure, setSure] = useState("");
  const open = p?.goals.filter((g) => !g.finished) ?? [];
  const done = p?.goals.filter((g) => g.finished) ?? [];
  const does = async (b: Record<string, unknown>) => { const ok = await act(b); setNote(ok ? "" : "That didn't save. Try again in a moment."); return ok; };
  const row = (g: Goal) => {
    const full = g.done >= g.target;
    const says = g.kind === "once" ? (g.target > 1 ? `${num(g.done)} of ${num(g.target)}` : g.due ? `By ${new Date(`${g.due}T12:00:00`).toLocaleDateString(lang(), { month: "short", day: "numeric" })}` : "") : g.target > 1 ? (g.kind === "daily" ? `${num(g.done)} of ${num(g.target)} today` : `${num(g.done)} of ${num(g.target)} this week`) : g.kind === "daily" ? "Every day" : "Every week";
    const run = g.run > 1 ? (g.kind === "daily" ? `${num(g.run)} days in a row` : `${num(g.run)} weeks in a row`) : "";
    return (
      <li key={g.id} className={full ? "full" : undefined}>
        <button className="tickit" aria-pressed={full} aria-label={full ? `Undo ${g.title}` : `Tick ${g.title}`} onClick={() => void does({ do: "tick", id: g.id, on: !full })}><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle cx="22" cy="22" r="19" className="ring2" style={{ strokeDasharray: `${Math.min(1, g.done / g.target) * 119.4} 119.4` }} />{full && <path d="M13 23l6.5 6.5L31 17" />}</svg></button>
        <div><b translate="no">{g.title}</b><span>{says}{run && <>{says && ". "}<em>{run}</em></>}</span>
          {g.kind === "daily" && <i className="days7" aria-hidden="true">{g.week.map((on, i) => <u key={i} className={on ? "on" : undefined} />)}</i>}</div>
        <button className="round2" aria-label={`Delete ${g.title}`} onClick={() => (sure === g.id ? void does({ do: "dropgoal", id: g.id }) : setSure(g.id))}>{sure === g.id ? <small>Sure?</small> : <Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" />}</button>
      </li>
    );
  };
  return (
    <Sheet title="Goals" close={close} className="pock">
      {!p ? <p role="status">Going through your pockets.</p> : (
        <>
          {open.length > 0 ? <ul className="goals">{open.map(row)}</ul> : !making && <p>Something you'd like to do more of, or finish. Tyrone can see these, so he can cheer you on.</p>}
          {making ? (
            <form className="rows" onSubmit={async (e) => { e.preventDefault(); if (await does({ do: "goal", title: f.title, kind: f.kind, target: Math.max(1, Math.round(Number(f.target) || 1)), due: f.due })) { setMaking(false); setF({ title: "", kind: "daily", target: "1", due: "" }); } }}>
              <Box label="What's the goal?" value={f.title} onChange={(title) => setF({ ...f, title })} maxLength={80} placeholder="Walk the dog" autoFocus autoComplete="off" />
              <Pick label="How often" value={f.kind} options={KINDS} onPick={(kind) => setF({ ...f, kind })} />
              <Box label={f.kind === "once" ? "How many steps in all" : f.kind === "daily" ? "How many times a day" : "How many times a week"} type="number" inputMode="numeric" min={1} value={f.target} onChange={(target) => setF({ ...f, target })} />
              {f.kind === "once" && <Box label="Finish by (if you like)" type="date" value={f.due} onChange={(due) => setF({ ...f, due })} />}
              <div className="row2"><button className="b pri" disabled={!f.title.trim()}>Add it</button><button type="button" className="b sec" onClick={() => setMaking(false)}>Never mind</button></div>
            </form>
          ) : <div className="row2"><button className="b pri" onClick={() => setMaking(true)}>Add a goal</button><button className="b sec" onClick={() => ask(tr(open.length ? "How am I doing with my goals?" : "Help me pick a goal. Ask me a couple of questions first."))}>{open.length ? "Ask Tyrone how I'm doing" : "Let Tyrone help"}</button></div>}
          {note && <p className="trouble" role="alert">{note}</p>}
          {done.length > 0 && <><h3>Finished</h3><ul className="goals old">{done.map(row)}</ul></>}
        </>
      )}
    </Sheet>
  );
}
/** Quick notes. What's half-written stays on this device until it's saved. */
export function Notes({ p, act, ask, close }: { p: Pocket | null; act: Act; ask(text: string): void; close(): void }) {
  const [text, setText] = useState(() => draft.get("note"));
  const [on, setOn] = useState<Jot | null>(null);
  const [find, setFind] = useState("");
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!on) draft.set("note", text); }, [text, on]);
  const q = find.trim().toLowerCase();
  const list = (p?.jots ?? []).filter((j) => !q || j.body.toLowerCase().includes(q));
  const save = async () => { const ok = await act({ do: "note", id: on?.id, body: text }); setNote(ok ? "" : "That didn't save. It's still here, try again in a moment."); if (ok) { setOn(null); setText(""); draft.set("note", ""); } };
  const leave = () => { setOn(null); setText(draft.get("note")); setSure(false); };
  return (
    <Sheet title={on ? "Your note" : "Notes"} close={close} className="pock">
      <label className="paper jotter"><span>{on ? ago(on.at) : "Jot something down"}</span><textarea translate="no" rows={on ? 9 : 3} maxLength={4000} value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} placeholder={tr("Gift idea for Mum, the name of that song")} /></label>
      <div className="row2"><button className="b pri" disabled={!text.trim() || text === on?.body} onClick={() => void save()}>{on ? "Save changes" : "Keep it"}</button>{on && <button className="b sec" onClick={leave}>Back to all</button>}</div>
      {on && <div className="row2"><button className="b sec" onClick={() => ask(`About this note of mine: "${on.body.slice(0, 1200)}"`)}>Talk to Tyrone about it</button><button className="b sec" onClick={async () => { await act({ do: "pinnote", id: on.id, on: !on.pinned }); leave(); }}>{on.pinned ? "Unpin" : "Pin to the top"}</button><button className="b sec bad" onClick={async () => { if (!sure) return setSure(true); await act({ do: "dropnote", id: on.id }); leave(); }}>{sure ? "Delete it for good?" : "Delete"}</button></div>}
      {note && <p className="trouble" role="alert">{note}</p>}
      {!on && (p?.jots.length ?? 0) > 4 && <Box label="Find a note" value={find} onChange={setFind} type="search" autoComplete="off" />}
      {!on && <ul className="slips">{list.map((j) => <li key={j.id}><button onClick={() => { setOn(j); setText(j.body); setNote(""); }}>{j.pinned && <Icon d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />}<p translate="no">{j.body}</p><small>{ago(j.at)}{j.by === "tyrone" && <>. <span>Tyrone wrote this for you</span></>}</small></button></li>)}</ul>}
      {!on && p && !p.jots.length && <p className="soft">Nothing in here yet. Only you and Tyrone can read these, and he can add one if you ask him.</p>}
    </Sheet>
  );
}

// ---- the sketch pad ----
type Stroke = { c: string; w: number; pts: [number, number][]; rub?: boolean } | { c: string; w: number; text: string; x: number; y: number };
const COLOURS = ["#1c0f1e", "#ffffff", "#e0182f", "#ff7a2a", "#ffc13a", "#2fae5a", "#18a8c8", "#2f5cff", "#8a4bf0", "#ff6ab0", "#8a5230"];
const PAPERS = ["#fffaf0", "#0b1030", "#cfe8ff", "#d8f0c8"];
/** What's on the pad, kept while the page is open so closing it by mistake costs nothing. */
const pad: { all: Stroke[]; paper: string } = { all: [], paper: PAPERS[0] };
const SIDE = 1000;
function paint(x: CanvasRenderingContext2D, s: Stroke, paper: string) {
  if ("text" in s) { x.fillStyle = s.c; x.font = `700 ${s.w * 3 + 26}px "National Park",sans-serif`; x.textBaseline = "middle"; s.text.split("\n").forEach((l, i) => x.fillText(l, s.x, s.y + i * (s.w * 3 + 32))); return; }
  x.strokeStyle = s.rub ? paper : s.c; x.fillStyle = x.strokeStyle; x.lineWidth = s.rub ? s.w * 2.4 : s.w; x.lineCap = x.lineJoin = "round";
  const [a] = s.pts;
  if (s.pts.length < 3) { x.beginPath(); x.arc(a[0], a[1], x.lineWidth / 2, 0, Math.PI * 2); x.fill(); return; }
  x.beginPath(); x.moveTo(a[0], a[1]);
  for (let i = 1; i < s.pts.length - 1; i += 1) { const [p, q] = [s.pts[i], s.pts[i + 1]]; x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  x.stroke();
}
/** Draw him something. He has eyes, so he'll say what he thinks it is. */
export function Sketch({ close, show, post }: { close(): void; show(b: Blob, words: string): void; post(b: Blob): Promise<boolean> }) {
  const c = useRef<HTMLCanvasElement>(null);
  const [all, setAll] = useState<Stroke[]>(pad.all);
  const [undone, setUndone] = useState<Stroke[]>([]);
  const [paper, setPaper] = useState(pad.paper);
  const [ink, setInk] = useState(COLOURS[0]);
  const [w, setW] = useState(12);
  const [tool, setTool] = useState<"pen" | "rub" | "text">("pen");
  const [words, setWords] = useState("");
  const [at, setAt] = useState<[number, number] | null>(null);
  const [busy, setBusy] = useState("");
  const now = useRef<Stroke | null>(null);
  useEffect(() => { pad.all = all; pad.paper = paper; }, [all, paper]);
  const draw = useCallback(() => {
    const x = c.current?.getContext("2d");
    if (!x) return;
    x.fillStyle = paper; x.fillRect(0, 0, SIDE, SIDE);
    for (const s of all) paint(x, s, paper);
    if (now.current) paint(x, now.current, paper);
    if (at && words) paint(x, { c: ink, w, text: words, x: at[0], y: at[1] }, paper);
  }, [all, paper, at, words, ink, w]);
  useEffect(draw, [draw]);
  const spot = (e: PointerEvent<HTMLCanvasElement>): [number, number] => { const b = e.currentTarget.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * SIDE, ((e.clientY - b.top) / b.height) * SIDE]; };
  const add = (s: Stroke) => { setAll((l) => [...l, s]); setUndone([]); };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (tool === "text") return setAt(spot(e));
    e.currentTarget.setPointerCapture(e.pointerId);
    now.current = { c: ink, w, pts: [spot(e)], ...(tool === "rub" && { rub: true }) };
    draw();
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => { const s = now.current; if (!s || !("pts" in s)) return; const p = spot(e); const q = s.pts[s.pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 3) return; s.pts.push(p); draw(); };
  const up = () => { const s = now.current; now.current = null; if (s) add(s); };
  const settle = () => { if (at && words.trim()) add({ c: ink, w, text: words, x: at[0], y: at[1] }); setAt(null); setWords(""); };
  const file = () => new Promise<Blob | null>((ok) => c.current!.toBlob(ok, "image/jpeg", 0.9));
  const give = async (to: "tyrone" | "fire" | "save") => {
    settle();
    await new Promise((ok) => setTimeout(ok, 60));
    const b = await file();
    if (!b) return;
    if (to === "tyrone") return show(b, tr("I drew you something. What do you see?"));
    if (to === "save") return void giveFile(b, "sketch.jpg");
    setBusy("Hanging it by the fire.");
    setBusy((await post(b)) ? "It's up at the campfire." : "That didn't send. Try again.");
  };
  const empty = !all.length && !words;
  return (
    <Sheet title="Sketch pad" close={close} className="pock sketch">
      <canvas ref={c} width={SIDE} height={SIDE} role="img" aria-label="Your drawing" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {tool === "text" && <div className="say2">{at ? <><input value={words} autoFocus maxLength={80} aria-label="Your words" placeholder="Your words" onChange={(e: { target: { value: string } }) => setWords(e.target.value)} onKeyDown={(e: { key: string }) => e.key === "Enter" && settle()} /><button className="b pri" onClick={settle}>Done</button></> : <p className="fine">Tap the paper where the words should start.</p>}</div>}
      <div className="tools">
        {([["pen", "Pen", "M4 20l4-1L19 8l-3-3L5 16z"], ["rub", "Eraser", "M8 19l-4-4 10-10 6 6-8 8zM10 9l6 6M12 19h8"], ["text", "Words", "M5 7V5h14v2M12 5v14M9 19h6"]] as const).map(([k, name, d]) => <button key={k} aria-pressed={tool === k} aria-label={name} onClick={() => { settle(); setTool(k); }}><Icon d={d} /></button>)}
        <i />
        <button aria-label="Undo" disabled={!all.length} onClick={() => { setUndone([...undone, all[all.length - 1]]); setAll(all.slice(0, -1)); }}><Icon d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6" /></button>
        <button aria-label="Put it back" disabled={!undone.length} onClick={() => { setAll([...all, undone[undone.length - 1]]); setUndone(undone.slice(0, -1)); }}><Icon d="M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6" /></button>
        <button aria-label="Clear the page" disabled={!all.length} onClick={() => { setUndone([]); setAll([]); }}><Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" /></button>
      </div>
      <div className="inks2" role="group" aria-label="Colour">{COLOURS.map((k) => <button key={k} aria-label={k} aria-pressed={ink === k && tool !== "rub"} style={{ background: k }} onClick={() => { setInk(k); if (tool === "rub") setTool("pen"); }} />)}<label aria-label="Any colour" style={{ background: "conic-gradient(#ff4f7a,#ffb52e,#5cffb0,#3a86ff,#a04bff,#ff4f7a)" }}><input type="color" value={ink} onChange={(e: { target: { value: string } }) => { setInk(e.target.value); if (tool === "rub") setTool("pen"); }} /></label></div>
      <div className="slide"><label><span>Size</span><input type="range" min={3} max={70} value={w} onChange={(e: { target: { value: string } }) => setW(Number(e.target.value))} /></label><div className="papers" role="group" aria-label="Paper">{PAPERS.map((k) => <button key={k} aria-label="Paper" aria-pressed={paper === k} style={{ background: k }} onClick={() => setPaper(k)} />)}</div></div>
      <button className="b pri wide-b" disabled={empty} onClick={() => void give("tyrone")}>Show Tyrone</button>
      <div className="row2"><button className="b sec" disabled={empty} onClick={() => void give("fire")}>Put it at the campfire</button><button className="b sec" disabled={empty} onClick={() => void give("save")}>Save it</button></div>
      {busy && <p className="fine" role="status">{busy}</p>}
    </Sheet>
  );
}
/** Memory, without leaving the chat. */
export const MemorySheet = ({ close, children }: { close(): void; children: ReactNode }) => <Sheet title="Memory" close={close} className="pock mem2">{children}</Sheet>;
