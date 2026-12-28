import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Home } from "../lib/home/shape";
import { MOST_MEMORY, PARTS, readMemo, writeMemo, type Memory as Memos, type Part } from "../lib/home/docs";
import { change, doc, getMemory, type Page1 } from "./api";
import { ago, Icon } from "./bits";
import { Bring } from "./Bring";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { tr } from "./lang";
import { MOON, pick } from "./voice";
import { Page } from "./Win";

/**
 * memory.md, on two sheets of paper: what he may say at the campfire, and what stays between the two of you. Moving a line
 * from one sheet to the other is all it takes to change who may hear it. The headings are the same ones he files things under.
 */
type Sheets = Record<"open" | "quiet", Partial<Record<Part, string>>>;
const HINT: Record<Part, string> = { basics: "Goes by Moose", likes: "Loves saskatoon jam", lore: "Won the great snowball war of 2026", fire: "Has a cat called Toast", us: "Job interview on March 4" };
const lines = (list: { text: string }[], part: Part) => list.map((x) => `- ${part === "basics" ? tr(x.text) : x.text}`).join("\n");
const lay = (md: string): Sheets => {
  const m = readMemo(md);
  const half = (quiet: boolean) => Object.fromEntries(PARTS.map((p) => [p.id, m[p.id].filter((x) => x.quiet === quiet)] as const).filter(([, l]) => l.length).map(([id, l]) => [id, lines(l, id)]));
  return { open: { fire: "", ...half(false) }, quiet: { us: "", ...half(true) } };
};
/** Back into one page. What the site wrote in English is kept in English, however it was shown. */
const fold = (s: Sheets, was: string) => {
  const m: Memos = { basics: [], likes: [], lore: [], fire: [], us: [] };
  const told = new Map(readMemo(was).basics.map((x) => [tr(x.text), x.text]));
  for (const side of ["open", "quiet"] as const) for (const p of PARTS) for (const l of (s[side][p.id] ?? "").split("\n")) {
    const text = l.replace(/^\s*[-*•–]\s*/, "").trim();
    if (text) m[p.id].push({ text: told.get(text) ?? text, quiet: side === "quiet" || p.id === "us" });
  }
  // Read once more, so a line that's too long or has something odd in it looks here the way it'll be kept.
  return writeMemo(readMemo(writeMemo(m)));
};
const ON: Record<keyof Sheets, Part[]> = { open: ["likes", "lore", "fire"], quiet: ["likes", "lore", "us"] };

/** One heading and what's under it. It grows as you write, like a page does. */
function Jotting({ part, value, set }: { part: Part; value: string; set(v: string): void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  /** Where the pencil goes after we've added a dash for them. */
  const nib = useRef(-1);
  useLayoutEffect(() => { const e = box.current; if (!e) return; if (nib.current >= 0) { e.setSelectionRange(nib.current, nib.current); nib.current = -1; } e.style.height = "0"; e.style.height = `${e.scrollHeight}px`; }, [value]);
  const name = PARTS.find((p) => p.id === part)!.name;
  return (
    <label className="jotting">{part !== "us" && <b>{name}</b>}
      <textarea ref={box} data-part={part} translate="no" rows={1} value={value} aria-label={tr(name)} placeholder={`- ${tr(HINT[part])}`} onChange={(e: { target: { value: string } }) => set(e.target.value)}
        onFocus={() => { if (!value) { nib.current = 2; set("- "); } }} onBlur={() => { if (/^\s*-?\s*$/.test(value)) set(""); }}
        onKeyDown={(e: { key: string; nativeEvent: { isComposing: boolean }; currentTarget: HTMLTextAreaElement; preventDefault(): void }) => { if (e.key !== "Enter" || e.nativeEvent.isComposing) return; e.preventDefault(); const t = e.currentTarget; const at = t.selectionStart; nib.current = at + 3; set(`${value.slice(0, at)}\n- ${value.slice(t.selectionEnd)}`); }} />
    </label>
  );
}
export function Memory({ home, refresh, say }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Engine["say"] }) {
  const [was, setWas] = useState<string | null>(null);
  const [on, setOn] = useState<Sheets>({ open: {}, quiet: {} });
  const [pages, setPages] = useState<Page1[]>([]);
  const [state, setState] = useState<"" | "busy" | "stuck" | "lost">("");
  const [sure, setSure] = useState("");
  const [bringing, setBringing] = useState(false);
  const load = useCallback(async () => {
    const r = await getMemory();
    if (!r) return setState("lost");
    setWas(r.memory);
    setOn(lay(r.memory));
    setPages(r.pages);
    setState("");
  }, []);
  useEffect(() => void load(), [load]);
  if (was === null) return <Page><p className="soft" role="status">{state === "lost" ? "Couldn't reach your notes. Try again in a moment." : "Finding your page."}</p></Page>;
  const next = fold(on, was);
  const same = next === fold(lay(was), was);
  const save = async () => {
    setState("busy");
    const r = await doc({ memory: next });
    if (!r.ok) return setState("stuck");
    say("Written down, partner.", "nod");
    await load();
  };
  // Nothing but what they signed up with: this is when it helps most.
  const thin = (["likes", "lore", "fire", "us"] as const).every((p) => !readMemo(next)[p].length);
  const invite = <button className={`fetchme${thin ? " big3" : ""}`} onClick={() => setBringing(true)}><Icon d="M12 4v11M7.500 10.500L12 15l4.500-4.500M4 19h16" /><span><b>Bring your memory from another AI</b><small>ChatGPT, Gemini, Claude, whoever knows you</small></span></button>;
  const sheet = (side: keyof Sheets, title: string, about: string) => {
    const has = (side === "quiet" ? [...PARTS].reverse() : [...PARTS]).map((p) => p.id).filter((p) => on[side][p] !== undefined);
    const rest = ON[side].filter((p) => on[side][p] === undefined);
    const set = (p: Part, v: string) => setOn((s) => ({ ...s, [side]: { ...s[side], [p]: v } }));
    return (
      <section className={`leaf ${side}`}>
        <header><h3>{title}</h3><p>{about}</p></header>
        {has.map((p) => <Jotting key={p} part={p} value={on[side][p] ?? ""} set={(v) => set(p, v)} />)}
        {rest.length > 0 && <div className="more">{rest.map((p) => <button key={p} onClick={() => { set(p, ""); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>(`.leaf.${side} [data-part=${p}]`)?.focus()); }}>{`+ ${tr(PARTS.find((q) => q.id === p)!.name)}`}</button>)}</div>}
      </section>
    );
  };
  return (
    <Page className="memory">
      <p>This is what Tyrone knows about you. He reads it every time you talk, and you can change any of it.</p>
      {thin && invite}
      <div className="pad2">
        <svg className="stub" viewBox="0 0 150 22" aria-hidden="true"><path d="M2 11l20-8v16z" fill="#f2d3a2" /><path d="M2 11l7-2.800v5.600z" fill="#3a3a42" /><path d="M22 3h92v5.400H22z" fill="#ffcf5a" /><path d="M22 8.400h92v5.300H22z" fill="#f2a82e" /><path d="M22 13.700h92V19H22z" fill="#c97d18" /><path d="M114 3h12v16h-12z" fill="#b9c0cc" /><path d="M117 3v16M120.500 3v16" stroke="#7d8594" strokeWidth="1.200" /><path d="M126 3h12a8 8 0 0 1 0 16h-12z" fill="#f08a92" /></svg>
        {sheet("open", "Fine to mention at the campfire", "He might bring these up in front of everybody.")}
        {sheet("quiet", "Just between us", "Only used when it's you and him.")}
      </div>
      <div className="stack"><button className="b pri" disabled={same || state === "busy" || next.length > MOST_MEMORY} onClick={() => void save()}>{state === "busy" ? "Writing it down" : same ? "All written down" : "Save my memory"}</button></div>
      {next.length > MOST_MEMORY && <p className="trouble">That's more than one page holds. Trim it a little.</p>}
      {state === "stuck" && <p className="trouble" role="alert">That didn't save. Nothing's lost, try again in a moment.</p>}
      {!thin && invite}
      <Lever on={home.settings.remember} flip={async (on) => { await change({ settings: { remember: on } }); await refresh(); say(on ? "I'll keep notes, partner." : "Pencil's down, partner.", "nod"); }}>Tyrone can add to it as we talk</Lever>
      <p className="fine">Keep passwords, card numbers and addresses out of here.</p>
      {home.memories.length > 0 && (
        <>
          <h3>From his Discord days</h3>
          <div className="mem">{home.memories.map((x) => <div key={x.id}><span translate="no">{x.claim}</span><button className={sure === x.id ? "sure" : undefined} onClick={async () => { if (sure !== x.id) return setSure(x.id); setSure(""); await change({ forget: x.id }); say(pick("forget", MOON.forget), "nod"); await refresh(); }}>{sure === x.id ? "Forget for good?" : "Forget"}</button></div>)}</div>
        </>
      )}
      {pages.length > 1 && (
        <details className="quiet">
          <summary>Earlier versions</summary>
          <div className="mem">{pages.slice(1, 13).map((p) => <div key={p.id}><span>{p.by === "tyrone" ? "Tyrone wrote" : "You wrote"}<br /><small>{ago(p.at)}</small></span><button onClick={() => { setOn(lay(p.body)); document.querySelector(".memory")?.scrollTo(0, 0); say("Laid that one out for you. Save it if you want it back.", "nod"); }}>Look</button></div>)}</div>
        </details>
      )}
      <div className="stack">
        <button className="b sec" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([next], { type: "text/markdown" })); a.download = "memory.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }}>Save a copy as memory.md</button>
        <button className="b sec bad" onClick={async () => { if (sure !== "all") return setSure("all"); setSure(""); const r = await doc({ forget: true }); if (r.ok) { say(pick("forget", MOON.forget), "nod"); await load(); } }}>{sure === "all" ? "Forget everything, for good?" : "Forget everything"}</button>
      </div>
      {bringing && <Bring page={next} close={() => setBringing(false)} keep={async (memory) => { const r = await doc({ memory }); if (!r.ok) return false; await load(); say("Well now. Feels like I've known you for years, partner.", "cheer"); return true; }} />}
    </Page>
  );
}
