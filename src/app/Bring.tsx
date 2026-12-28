import { useMemo, useRef, useState } from "react";
import { addBrought, askIn, newOnes, OTHERS, readBrought } from "../lib/home/bring";
import { PARTS } from "../lib/home/docs";
import { Icon, Sheet } from "./bits";

/**
 * Bringing their memory over from another AI: copy a prompt, paste what it says, tick what Tyrone gets to keep.
 * `page` is their memory as it stands, and `keep` saves the new one.
 */
export function Bring({ page, keep, close }: { page: string; keep(memory: string): Promise<boolean>; close(): void }) {
  const ask = askIn(document.documentElement.lang || "en");
  const [copied, setCopied] = useState(false);
  const [got, setGot] = useState("");
  const [off, setOff] = useState<Set<string>>(new Set());
  const [state, setState] = useState<"" | "busy" | "stuck">("");
  const [note, setNote] = useState("");
  const words = useRef<HTMLTextAreaElement>(null);
  const read = useMemo(() => readBrought(got), [got]);
  const fresh = useMemo(() => newOnes(page, read.lines), [page, read]);
  const wanted = fresh.filter((l) => !off.has(l.text));
  const { memory, left } = useMemo(() => addBrought(page, wanted), [page, wanted]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(ask); setCopied(true); } catch {
      // Some in-app browsers won't. Pick it all out so one press on Copy does it.
      const t = words.current;
      if (t) { t.closest("details")?.setAttribute("open", ""); t.focus(); t.select(); setCopied(document.execCommand("copy")); }
    }
  };
  const paste = async () => { try { const t = await navigator.clipboard.readText(); if (t.trim()) { setGot(t); setNote(""); } else setNote("There's nothing copied yet."); } catch { setNote("Your browser won't let me. Hold your finger on the box and press Paste."); } };
  const flip = (t: string) => setOff((s) => { const n = new Set(s); if (n.has(t)) n.delete(t); else n.add(t); return n; });
  return (
    <Sheet title="Bring your memory with you" close={close} busy={state === "busy"} className="bringover">
      <p>Been talking to another AI? It already knows you. Ask it to write that down, and Tyrone won't have to start from nothing.</p>
      <section>
        <h3>Copy this, and give it to your AI</h3>
        <button className="b pri wide-b" onClick={() => void copy()}><Icon d={copied ? "M5 12.500l4.500 4.500L19 7.500" : "M9 9h10v10H9zM5 15V5h10"} />{copied ? "Copied" : "Copy the prompt"}</button>
        <div className="chips goto">{OTHERS.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer" translate="no">{n}</a>)}</div>
        <details className="quiet"><summary>Read it first</summary><textarea ref={words} className="theask" readOnly value={ask} translate="no" rows={9} aria-label="The prompt" /></details>
      </section>
      <section>
        <h3>Paste what it says</h3>
        <label className="paper"><textarea rows={got ? 4 : 5} value={got} translate="no" aria-label="Paste what it says" placeholder="Hold here to paste its whole answer" onChange={(e: { target: { value: string } }) => { setGot(e.target.value); setNote(""); setState(""); }} /></label>
        {!got && <button className="b sec wide-b" onClick={() => void paste()}>Paste it for me</button>}
        {note && <p className="fine" role="status">{note}</p>}
      </section>
      {got.trim() && !fresh.length && <p className="allgone" role="status">{read.lines.length ? "Tyrone knows all of that already." : "I couldn't find anything about you in there. Ask it to answer with the page from the prompt, then paste the whole thing."}</p>}
      {fresh.length > 0 && (
        <section>
          <h3>Tick what he keeps</h3>
          <p className="fine">All of it's just between you and Tyrone. If something's fine for the campfire, you can move it after.</p>
          {PARTS.filter((p) => fresh.some((l) => l.part === p.id)).map((p) => (
            <fieldset key={p.id} className="keepers"><legend>{p.name}</legend>
              {fresh.filter((l) => l.part === p.id).map((l) => <label key={l.text}><input type="checkbox" checked={!off.has(l.text)} onChange={() => flip(l.text)} /><span translate="no">{l.text}</span></label>)}
            </fieldset>
          ))}
          {read.shed > 0 && <p className="fine" role="status">{read.shed === 1 ? "One line looked like a password or an ID number, so I left it out." : `${read.shed} lines looked like passwords or ID numbers, so I left them out.`}</p>}
          {left > 0 && <p className="trouble">{`His page is nearly full. ${left} of these won't fit, so untick what matters least.`}</p>}
          <button className="b pri wide-b" disabled={!wanted.length || state === "busy" || left > 0} onClick={async () => { setState("busy"); if (await keep(memory)) return close(); setState("stuck"); }}>{state === "busy" ? "Writing it down" : wanted.length === 1 ? "Give him this one" : `Give him these ${wanted.length}`}</button>
          {state === "stuck" && <p className="trouble" role="alert">That didn't save. Nothing's lost, try again in a moment.</p>}
        </section>
      )}
    </Sheet>
  );
}
