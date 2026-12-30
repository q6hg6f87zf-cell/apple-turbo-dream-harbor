import { useEffect, useState } from "react";
import type { Missed, Someone } from "../lib/home/fire";
import { getHere } from "./api";
import { Face, Icon } from "./bits";
import { tr } from "./lang";
import { Drawer, MarkPic, whoAll } from "./Marks";

/** What happened while they were away. It's only there when something did. */
export function WhileAway({ m, far, onCalls, onStart, onOne, close }: { m: Missed; /** There's more new than what's on the page. */ far: boolean; onCalls(): void; onStart(): void; onOne(id: number): void; close(): void }) {
  return (
    <section className="cfaway" aria-label="While you were away">
      <header><b>While you were away</b><button type="button" aria-label="Close" onClick={close}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>
      {m.calls.length > 0 && <button type="button" onClick={onCalls}><i className="cfat" translate="no">@</i><span><b>{m.calls.length === 1 ? "Somebody said something to you" : `${m.calls.length} messages for you`}</b><small>Take me there</small></span></button>}
      {m.loved.slice(0, 2).map((l) => (
        <button type="button" key={l.id} onClick={() => onOne(l.id)}>
          <i className="cfstack">{l.fans.map((f) => <Face key={f.u} u={f.u} face={f.face} mini={f.mini} />)}</i>
          <span><b><span translate="no">{whoAll(l.fans.map((f) => f.name), l.n)}</span> {l.marks.slice(0, 3).map((k) => <MarkPic key={k} k={k} />)}</b><small>{l.body ? <span translate="no">{l.body}</span> : "Something you shared"}</small></span>
        </button>
      ))}
      {far && <button type="button" onClick={onStart}><i className="cfat"><Icon d="M12 4v16M6 14l6 6 6-6" /></i><span><b>{`${m.n} new messages`}</b><small>Start where you left off</small></span></button>}
    </section>
  );
}
/** Everybody at the fire this minute. */
export function HereSheet({ close, go }: { close(): void; go(p: string): void }) {
  const [all, setAll] = useState<Someone[] | null>(null);
  useEffect(() => { let old = false; void getHere().then((h) => !old && setAll(h ?? [])); return () => { old = true; }; }, []);
  return (
    <Drawer title="Round the fire" close={close} className="cfwho cfround">
      <ul>
        {all?.map((f) => <li key={f.u}><button type="button" className="cfperson" onClick={() => { close(); go(`@${f.u}`); }}><span className="cfface on"><Face u={f.u} face={f.face} mini={f.mini} /></span><span className="cfname"><b translate="no">{f.name}</b></span></button></li>)}
        {all && !all.length && <li className="soft">Just you and the fire so far. Somebody will be along.</li>}
        {!all && [0, 1, 2].map((i) => <li key={i} className="cfsoon" aria-hidden="true"><i /><b /></li>)}
      </ul>
    </Drawer>
  );
}
/** Their Georgies, leaning in while they type. */
export function Writing({ who }: { who: Someone[] }) {
  if (!who.length) return null;
  const words = who.length > 2 ? "A few people are writing" : who.length === 2 ? `${who[0].name} ${tr("and")} ${who[1].name} ${tr("are writing")}` : `${who[0].name} ${tr("is writing")}`;
  return <div className="cfwriting" role="status"><span className="cfstack">{who.slice(0, 3).map((f) => <Face key={f.u} u={f.u} face={f.face} mini={f.mini} />)}</span><span className="wait" aria-hidden="true"><i /><i /><i /></span><small translate={who.length > 2 ? undefined : "no"}>{words}</small></div>;
}
