import { useState } from "react";
import { WHYS, type Why } from "../lib/home/notes";
import { onFriends, type Reply } from "./api";
import { freshFriends } from "./Lanterns";
import { Drawer } from "./Marks";

/** One line they can tick. `sort` is what it was, when there weren't any words. */
export type Tickable = { id: number; name: string; gone: boolean; words: string; sort: string };
/** Telling Brent, from a private message or a group. They pick what he sees. */
export function ReportSheet({ u, name, owner, blocked, all, start, send, close, done }: { u: string; name: string; owner: boolean; blocked: boolean; all: Tickable[]; start: number[]; send(b: { why: Why; note: string; ids: number[] }): Promise<Reply>; close(): void; done(blocked: boolean): void }) {
  const [why, setWhy] = useState<Why | "">("");
  const [ids, setIds] = useState<number[]>(start);
  const [words, setWords] = useState("");
  const [bar, setBar] = useState(true);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const go = async () => {
    if (!why) return;
    setBusy(true);
    const r = await send({ why, note: words, ids });
    if (!r.ok) { setBusy(false); return setBad(r.error === "slow down" ? "That's a lot of reports for one day. Tell Brent in Help instead." : "That didn't go through. Try again in a moment."); }
    const b = !owner && !blocked && bar;
    if (b) { await onFriends({ do: "block", who: u }); void freshFriends(); }
    setBusy(false);
    done(b);
  };
  return (
    <Drawer title={`Report ${name}`} close={close} className="lmdrawer lttell">
      <div className="ltwhys" role="radiogroup" aria-label="What's wrong?">{(Object.keys(WHYS) as Why[]).map((k) => <button key={k} role="radio" aria-checked={why === k} onClick={() => setWhy(k)}>{WHYS[k]}</button>)}</div>
      <h3>Which messages should Brent see?</h3>
      <p className="fine">He only sees the ones you tick, and nobody tells them you reported it. If somebody's in danger, call your local emergency number first.</p>
      <ul className="lttick">{all.map((l) => <li key={l.id}><label><input type="checkbox" checked={ids.includes(l.id)} onChange={(e: { target: { checked: boolean } }) => setIds((x) => (e.target.checked ? [...x, l.id] : x.filter((i) => i !== l.id)))} /><span><b translate="no">{l.name}</b> {l.gone ? <span>Taken back</span> : <><span translate="no">{l.words}</span>{l.words && l.sort ? " " : ""}{l.sort && <span>{l.sort}</span>}</>}</span></label></li>)}</ul>
      <label className="ltwords"><span>Anything else he should know</span><textarea rows={2} maxLength={500} value={words} onChange={(e: { target: { value: string } }) => setWords(e.target.value)} /></label>
      {!owner && !blocked && <label className="ltalso"><input type="checkbox" checked={bar} onChange={(e: { target: { checked: boolean } }) => setBar(e.target.checked)} /><span>Block them too</span></label>}
      {bad && <p className="trouble" role="alert">{bad}</p>}
      <button className="b pri wide-b" disabled={!why || busy} onClick={() => void go()}>Send it to Brent</button>
    </Drawer>
  );
}
