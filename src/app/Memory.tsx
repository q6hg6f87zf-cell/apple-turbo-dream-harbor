import { useCallback, useEffect, useRef, useState } from "react";
import type { Home } from "../lib/home/shape";
import { MOST_LINE, MOST_MEMORY, PARTS, readMemo, writeMemo, type Memo, type Part } from "../lib/home/docs";
import { change, doc, getMemory, type Page1 } from "./api";
import { ago, Icon } from "./bits";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { tr } from "./lang";
import { MOON, pick } from "./voice";
import { Page } from "./Win";

const LOCK = "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z";
const OPENED = "M7 11V8a5 5 0 0 1 9.600-1.900M5.500 11h13v9h-13z";
const HINT: Record<Part, string> = { basics: "", likes: "Loves saskatoon jam", lore: "Won the great snowball war of 2026", fire: "Has a cat called Toast", us: "Job interview on March 4" };

/** memory.md, one line at a time. Whatever's here is what Tyrone knows, and the lock says who else may hear it. */
export function Memory({ home, refresh, say }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Engine["say"] }) {
  const [md, setMd] = useState<string | null>(null);
  const [pages, setPages] = useState<Page1[]>([]);
  const [state, setState] = useState<"" | "stuck" | "lost">("");
  const [sure, setSure] = useState("");
  const [edit, setEdit] = useState<{ part: Part; i: number; text: string } | null>(null);
  const [raw, setRaw] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await getMemory();
    if (!r) return setState("lost");
    setMd(r.memory);
    setPages(r.pages);
    setState("");
  }, []);
  useEffect(() => void load(), [load]);
  // Changes go one behind the other, so two quick taps can't undo each other.
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const save = (next: string) => {
    setMd(next);
    line.current = line.current.then(async () => { const r = await doc({ memory: next }); setState(r.ok ? "" : "stuck"); });
    return line.current;
  };
  if (md === null) return <Page><p className="soft" role="status">{state === "lost" ? "Couldn't reach your notes. Try again in a moment." : "Finding your page."}</p></Page>;
  const m = readMemo(md);
  const set = (part: Part, list: Memo[]) => void save(writeMemo({ ...m, [part]: list }));
  const keep = () => {
    if (!edit) return;
    const text = edit.text.replace(/\s+/g, " ").trim().slice(0, MOST_LINE);
    const was = m[edit.part];
    setEdit(null);
    if (edit.i < 0) { if (text) set(edit.part, [...was, { text, quiet: edit.part !== "fire" }]); }
    else set(edit.part, text ? was.map((x, i) => (i === edit.i ? { ...x, text } : x)) : was.filter((_, i) => i !== edit.i));
  };
  const box = (part: Part) => (
    <form className="memoedit" onSubmit={(e: { preventDefault(): void }) => { e.preventDefault(); keep(); }}>
      <textarea translate="no" autoFocus rows={2} maxLength={MOST_LINE} value={edit!.text} aria-label="What he should know" placeholder={tr(HINT[part])} onChange={(e: { target: { value: string } }) => setEdit({ ...edit!, text: e.target.value })} onKeyDown={(e: { key: string; shiftKey: boolean; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); keep(); } }} />
      <div><button className="b pri">{edit!.i < 0 ? "Add it" : "Keep it"}</button><button type="button" className="b sec" onClick={() => setEdit(null)}>Never mind</button>{edit!.i >= 0 && <button type="button" className="bin" aria-label="Forget this" onClick={() => { const { i } = edit!; setEdit(null); set(part, m[part].filter((_, k) => k !== i)); }}><Icon d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13" /></button>}</div>
    </form>
  );
  const full = md.length > MOST_MEMORY - 60;
  return (
    <Page className="memory">
      <p>What Tyrone knows about you. Tap a line to change it, or its lock to choose who may hear it.</p>
      <p className="keys2"><span><i className="lk on"><Icon d={LOCK} /></i> <span>Only you and him</span></span><span><i className="lk"><Icon d={OPENED} /></i> <span>Fine at the campfire</span></span></p>
      {state === "stuck" && <p className="trouble" role="alert">That didn't save. Change anything to try again.</p>}
      {PARTS.map((p) => (
        <section key={p.id} className={`memo m-${p.id}`}>
          <h3>{p.name}</h3><p className="fine">{p.about}</p>
          <ul>{m[p.id].map((x, i) => (
            <li key={`${i}${x.text}`}>
              {edit?.part === p.id && edit.i === i ? box(p.id) : <>
                {p.id === "us" ? <i className="lk on"><Icon d={LOCK} /></i> : <button className={x.quiet ? "lk on" : "lk"} aria-pressed={x.quiet} aria-label={x.quiet ? "Only you and him. Tap to let him say it at the campfire" : "Fine at the campfire. Tap to keep it between the two of you"} onClick={() => set(p.id, m[p.id].map((y, k) => (k === i ? { ...y, quiet: !y.quiet } : y)))}><Icon d={x.quiet ? LOCK : OPENED} /></button>}
                <button className="ln" translate="no" onClick={() => setEdit({ part: p.id, i, text: x.text })}>{p.id === "basics" ? tr(x.text) : x.text}</button>
              </>}
            </li>
          ))}</ul>
          {edit?.part === p.id && edit.i < 0 ? box(p.id) : p.id !== "basics" && !full && <button className="addl" onClick={() => setEdit({ part: p.id, i: -1, text: "" })}><Icon d="M12 5v14M5 12h14" /><span>{m[p.id].length ? "Add another" : "Add something"}</span></button>}
        </section>
      ))}
      {full && <p className="trouble">That's as much as one page holds. Let go of something and there's room again.</p>}
      <Lever on={home.settings.remember} flip={async (on) => { await change({ settings: { remember: on } }); await refresh(); say(on ? "I'll keep notes, partner." : "Pencil's down, partner.", "nod"); }}>Tyrone keeps it up to date as we talk</Lever>
      <p className="fine">Keep passwords, card numbers and addresses out of here.</p>
      {home.memories.length > 0 && (
        <>
          <h3>From his Discord days</h3>
          <div className="mem">{home.memories.map((x) => <div key={x.id}><span translate="no">{x.claim}</span><button className={sure === x.id ? "sure" : undefined} onClick={async () => { if (sure !== x.id) return setSure(x.id); setSure(""); await change({ forget: x.id }); say(pick("forget", MOON.forget), "nod"); await refresh(); }}>{sure === x.id ? "Forget for good?" : "Forget"}</button></div>)}</div>
        </>
      )}
      <details className="quiet" onToggle={(e: { currentTarget: HTMLDetailsElement }) => { if (e.currentTarget.open) void load(); else setRaw(null); }}>
        <summary>The whole page, copies and earlier versions</summary>
        <label className="paper"><b translate="no">memory.md</b><span>All of it at once. A line that ends in (just us) stays between the two of you.</span><textarea translate="no" rows={12} value={raw ?? md} onChange={(e: { target: { value: string } }) => setRaw(e.target.value)} /></label>
        <div className="row2"><button className="b pri" disabled={raw === null || raw === md || raw.length > MOST_MEMORY} onClick={() => { void save(writeMemo(readMemo(raw!))); setRaw(null); say("Written down, partner.", "nod"); }}>Save my memory</button><button className="b sec" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = "memory.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }}>Save a copy</button></div>
        {pages.length > 1 && <div className="mem">{pages.slice(1, 13).map((p) => <div key={p.id}><span>{p.by === "tyrone" ? "Tyrone wrote" : "You wrote"}<br /><small>{ago(p.at)}</small></span><button onClick={() => { setRaw(p.body); say("Laid that one out for you. Save it if you want it back.", "nod"); }}>Look</button></div>)}</div>}
        <div className="stack"><button className="b sec bad" onClick={async () => { if (sure !== "all") return setSure("all"); setSure(""); const r = await doc({ forget: true }); if (r.ok) { say(pick("forget", MOON.forget), "nod"); await load(); } }}>{sure === "all" ? "Forget everything, for good?" : "Forget everything"}</button></div>
      </details>
    </Page>
  );
}
