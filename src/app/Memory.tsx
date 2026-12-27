import { useCallback, useEffect, useState } from "react";
import type { Home } from "../lib/home/shape";
import { BLANK_MEMORY, MOST_MEMORY, OPEN, openHalf, QUIET } from "../lib/home/docs";
import { change, doc, getMemory, type Page1 } from "./api";
import { ago } from "./bits";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { MOON, pick } from "./voice";
import { Page } from "./Win";

/** The private half, plus anything written outside both headings: if it isn't marked open, it's private. */
const quietHalf = (md: string) => {
  const open = openHalf(md);
  return md.replace(open, "").replace(OPEN, "").replace(QUIET, "").replace(/^# My memory\s*/m, "").trim();
};
const whole = (open: string, quiet: string) => `# My memory\n\n${OPEN}\n${open.trim() ? `${open.trim()}\n` : ""}\n${QUIET}\n${quiet.trim() ? `${quiet.trim()}\n` : ""}`;
/** memory.md, in two plain boxes. Whatever's here is what Tyrone knows. */
export function Memory({ home, refresh, say }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Engine["say"] }) {
  const [was, setWas] = useState<string | null>(null);
  const [open, setOpen] = useState("");
  const [quiet, setQuiet] = useState("");
  const [pages, setPages] = useState<Page1[]>([]);
  const [state, setState] = useState<"" | "busy" | "stuck" | "lost">("");
  const [sure, setSure] = useState("");
  const put = (md: string) => { setOpen(openHalf(md)); setQuiet(quietHalf(md)); };
  const load = useCallback(async () => {
    const r = await getMemory();
    if (!r) return setState("lost");
    setWas(r.memory);
    setPages(r.pages);
    put(r.memory);
    setState("");
  }, []);
  useEffect(() => void load(), [load]);
  const next = whole(open, quiet);
  const same = was !== null && next === whole(openHalf(was), quietHalf(was));
  const save = async (md: string) => {
    setState("busy");
    const r = await doc({ memory: md });
    if (!r.ok) return setState("stuck");
    say("Written down, partner.", "nod");
    await load();
  };
  if (was === null) return <Page><p className="soft" role="status">{state === "lost" ? "Couldn't reach your notes. Try again in a moment." : "Finding your page."}</p></Page>;
  return (
    <Page className="memory">
      <p>This is what Tyrone knows about you. He reads it every time you talk, and you can change any of it.</p>
      <label className="paper"><b>Fine to mention at the campfire</b><span>He might bring these up in front of everybody.</span><textarea translate="no" rows={7} value={open} onChange={(e: { target: { value: string } }) => setOpen(e.target.value)} placeholder="- Drives a truck. Coffee, black." /></label>
      <label className="paper quiet2"><b>Just between us</b><span>Only used when it's you and him.</span><textarea translate="no" rows={7} value={quiet} onChange={(e: { target: { value: string } }) => setQuiet(e.target.value)} placeholder="- Has a big interview on Friday." /></label>
      <div className="stack"><button className="b pri" disabled={same || state === "busy" || next.length > MOST_MEMORY} onClick={() => void save(next)}>{state === "busy" ? "Writing it down" : same ? "All written down" : "Save my memory"}</button></div>
      {next.length > MOST_MEMORY && <p className="trouble">That's more than one page holds. Trim it a little.</p>}
      {state === "stuck" && <p className="trouble" role="alert">That didn't save. Nothing's lost, try again in a moment.</p>}
      <Lever on={home.settings.remember} flip={async (on) => { await change({ settings: { remember: on } }); await refresh(); say(on ? "I'll keep notes, partner." : "Pencil's down, partner.", "nod"); }}>Tyrone can add to it as we talk</Lever>
      <p className="fine">Keep passwords, card numbers and addresses out of here.</p>
      {home.memories.length > 0 && (
        <>
          <h3>From his Discord days</h3>
          <div className="mem">{home.memories.map((m) => <div key={m.id}><span translate="no">{m.claim}</span><button className={sure === m.id ? "sure" : undefined} onClick={async () => { if (sure !== m.id) return setSure(m.id); setSure(""); await change({ forget: m.id }); say(pick("forget", MOON.forget), "nod"); await refresh(); }}>{sure === m.id ? "Forget for good?" : "Forget"}</button></div>)}</div>
        </>
      )}
      {pages.length > 1 && (
        <details className="quiet">
          <summary>Earlier versions</summary>
          <div className="mem">{pages.slice(1, 13).map((p) => <div key={p.id}><span>{p.by === "tyrone" ? "Tyrone wrote" : "You wrote"}<br /><small>{ago(p.at)}</small></span><button onClick={() => { put(p.body); scrollTo(0, 0); say("Laid that one out for you. Save it if you want it back.", "nod"); }}>Look</button></div>)}</div>
        </details>
      )}
      <div className="stack">
        <button className="b sec" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([next], { type: "text/markdown" })); a.download = "memory.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }}>Save a copy as memory.md</button>
        <button className="b sec bad" onClick={async () => { if (sure !== "all") return setSure("all"); setSure(""); const r = await doc({ forget: true }); if (r.ok) { put(BLANK_MEMORY); say(pick("forget", MOON.forget), "nod"); await load(); } }}>{sure === "all" ? "Forget everything, for good?" : "Forget everything"}</button>
      </div>
    </Page>
  );
}
