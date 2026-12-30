import { useEffect, useMemo, useRef, useState } from "react";
import { amendAll, SIDES, TABS, type Edit, type Line, type Side, type Tab } from "../lib/home/book";
import { fromDoor, MOST_LINE, MOST_MEMORY } from "../lib/home/docs";
import type { Home } from "../lib/home/shape";
import { change, doc, getMemory, type Page1 } from "./api";
import { ago, Fold, Icon, Sheet } from "./bits";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { tr } from "./lang";
import { MOON, pick } from "./voice";

/** What slides over the memory book: writing a line, finding one, and everything that isn't a page. */
export const FIRE = "M12 21c-4 0-6.5-2.5-6.5-6 0-3 2-4.5 3-7 .8 1 1.2 2 1.3 3C11.5 9 12 6 11 3c4 2 7.5 6.500 7.500 11.500C18.500 18.500 16 21 12 21z";
export const LOCK = "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3";
export const GLASS = "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.200 16.200L21 21";
export const SIDE: Record<Side, { name: string; icon: string; who: string }> = {
  open: { name: "Campfire", icon: FIRE, who: "Fine in front of everybody" },
  quiet: { name: "Just us", icon: LOCK, who: "Only you and Tyrone" },
};
export const TAB: Record<Tab, string> = { basics: "Basics", likes: "Likes", lore: "Lore", notes: "Notes" };
/** How a line reads here. What the site wrote in English is shown in their language and kept as it was. */
export const reads = (l: Line) => (l.tab === "basics" && fromDoor(l.text) ? tr(l.text) : l.text);

/** Writing a line or changing one. Who may hear it and where it goes are one tap each. */
export function LineSlip({ was, side: from, tab: under, page, keep, close }: { /** Nothing when it's a new one. */ was?: Line; side: Side; tab: Tab; page: string; keep(edits: Edit[]): void; close(): void }) {
  const [text, setText] = useState(was?.text ?? "");
  const [side, setSide] = useState(from);
  const [tab, setTab] = useState(under);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!was) box.current?.focus(); }, [was]);
  // A list pasted in is a line each.
  const rows = text.split("\n").map((t) => t.trim()).filter(Boolean);
  const edits: Edit[] = rows.map((t, i) => ({ was: i ? undefined : was, now: { side, tab, text: t } }));
  const full = amendAll(page, edits).length > MOST_MEMORY;
  const left = MOST_LINE - Math.max(0, ...rows.map((t) => [...t].length));
  const same = was && rows.length === 1 && rows[0] === was.text && side === was.side && tab === was.tab;
  const done = () => { if (!rows.length || full) return; if (!same) keep(edits); close(); };
  return (
    <Sheet title={was ? "Change this line" : "Write a line"} close={close} className={`bk-slip bk-for-${side}`}>
      <textarea ref={box} rows={3} value={text} translate="no" aria-label={tr(was ? "Change this line" : "Write a line")} placeholder={tr("Something worth remembering")} enterKeyHint="done"
        onChange={(e: { target: { value: string } }) => setText(e.target.value.split("\n").map((t) => [...t].slice(0, MOST_LINE).join("")).join("\n"))}
        onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); done(); } }} />
      {left < 40 && <p className="fine" role="status">{`${left} left`}</p>}
      <h3 id="bk-who">Who may hear it</h3>
      <div className="bk-who" role="radiogroup" aria-labelledby="bk-who">
        {SIDES.map((s) => <button key={s} type="button" role="radio" aria-checked={side === s} className={`bk-${s}`} onClick={() => setSide(s)}><Icon d={SIDE[s].icon} /><b>{SIDE[s].name}</b><small>{SIDE[s].who}</small></button>)}
      </div>
      <h3 id="bk-where">Where it goes</h3>
      <div className="bk-where" role="radiogroup" aria-labelledby="bk-where">{TABS.map((t) => <button key={t} type="button" role="radio" aria-checked={tab === t} onClick={() => setTab(t)}>{TAB[t]}</button>)}</div>
      {full && <p className="trouble" role="alert">Your book's full. Rub something out first.</p>}
      <div className="row2">
        {was && <button className="b sec bad" onClick={() => { keep([{ was }]); close(); }}>Rub it out</button>}
        <button className="b pri" disabled={!rows.length || full} onClick={done}>{was ? "Done" : "Write it down"}</button>
      </div>
    </Sheet>
  );
}
/** The lines that come from joining follow what's under You, so that's where they're changed. */
export function DoorSlip({ line, go, close }: { line: Line; go(to: string): void; close(): void }) {
  return (
    <Sheet title="This one comes from You" close={close} className="bk-door">
      <p className="bk-said" translate="no">{reads(line)}</p>
      <p>You told Tyrone this when you joined. Change it under You, or hide it from others there, and this page follows.</p>
      <button className="b pri" onClick={() => { close(); go("you"); }}>Open You</button>
    </Sheet>
  );
}
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Every line in the book, and fewer as you type. */
export function FindLine({ lines, turn, close }: { lines: Line[]; turn(l: Line): void; close(): void }) {
  const [q, setQ] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);
  const hits = useMemo(() => { const w = plain(q).split(/\s+/).filter(Boolean); return lines.filter((l) => { const t = plain(reads(l)); return w.every((x) => t.includes(x)); }); }, [q, lines]);
  return (
    <Sheet title="Find a line" close={close} className="bk-find">
      <input ref={box} type="search" value={q} aria-label="Find a line" placeholder="A word from it" autoComplete="off" onChange={(e: { target: { value: string } }) => setQ(e.target.value)} />
      {hits.length ? <ul>{hits.map((l, i) => <li key={`${l.side}${l.tab}${i}`}><button onClick={() => { close(); turn(l); }}><Icon d={SIDE[l.side].icon} /><span><b translate="no">{reads(l)}</b><small>{TAB[l.tab]}</small></span></button></li>)}</ul> : <p className="soft" role="status">Nothing in the book says that.</p>}
    </Sheet>
  );
}
/** Everything about the book that isn't on one of its pages. */
export function BookMore({ home, page, refresh, say, look, gone, close }: { home: Extract<Home, { state: "in" }>; page: string; refresh(): Promise<void>; say: Engine["say"]; /** Lays an earlier version out to read. */ look(p: Page1): void; /** Everything's been forgotten. */ gone(): Promise<void>; close(): void }) {
  const [pages, setPages] = useState<Page1[]>([]);
  const [sure, setSure] = useState("");
  useEffect(() => { void getMemory().then((r) => r && setPages(r.pages)); }, []);
  const copy = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([page], { type: "text/markdown" })); a.download = "memory.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  return (
    <Sheet title="Your memory" close={close} className="bk-more">
      <p>This is what Tyrone knows about you. He reads it every time you talk, and you can change any of it.</p>
      <Lever on={home.settings.remember} flip={async (on) => { await change({ settings: { remember: on } }); await refresh(); say(on ? "I'll keep notes, partner." : "Pencil's down, partner.", "nod"); }}>Tyrone can add to it as we talk</Lever>
      <p className="fine">Keep passwords, card numbers and addresses out of here.</p>
      {home.memories.length > 0 && (
        <Fold title="From his Discord days" side={String(home.memories.length)}>
          <div className="mem">{home.memories.map((x) => <div key={x.id}><span translate="no">{x.claim}</span><button className={sure === x.id ? "sure" : undefined} onClick={async () => { if (sure !== x.id) return setSure(x.id); setSure(""); await change({ forget: x.id }); say(pick("forget", MOON.forget), "nod"); await refresh(); }}>{sure === x.id ? "Forget for good?" : "Forget"}</button></div>)}</div>
        </Fold>
      )}
      {pages.length > 1 && (
        <Fold title="Earlier versions">
          <div className="mem">{pages.slice(1, 13).map((p) => <div key={p.id}><span>{p.by === "tyrone" ? "Tyrone wrote" : "You wrote"}<br /><small>{ago(p.at)}</small></span><button onClick={() => { close(); look(p); }}>Look</button></div>)}</div>
        </Fold>
      )}
      <div className="stack">
        <button className="b sec" onClick={copy}>Save a copy as memory.md</button>
        <button className="b sec bad" onClick={async () => { if (sure !== "all") return setSure("all"); setSure(""); const r = await doc({ forget: true }); if (r.ok) { say(pick("forget", MOON.forget), "nod"); await gone(); close(); } }}>{sure === "all" ? "Forget everything, for good?" : "Forget everything"}</button>
      </div>
    </Sheet>
  );
}
