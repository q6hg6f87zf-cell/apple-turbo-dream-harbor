import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Goal, Jot, Kind, Pocket } from "../lib/home/pocket";
import { getPocket, pocket } from "./api";
import { ago, Icon, num, Pick, Sheet } from "./bits";
import { Box } from "./fields";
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

/** Memory, without leaving the chat. */
export const MemorySheet = ({ close, children }: { close(): void; children: ReactNode }) => <Sheet title="Memory" close={close} className="pock mem2">{children}</Sheet>;
