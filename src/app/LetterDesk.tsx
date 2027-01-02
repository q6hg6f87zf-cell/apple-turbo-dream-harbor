import { useCallback, useEffect, useState } from "react";
import { WHYS, type Why } from "../lib/home/notes";
import type { Told } from "../lib/home/notes.server";
import { change2, getLetterDesk, onLetters } from "./api";
import { ago } from "./bits";
import { Things } from "./Pack";
import { GifPic } from "./share";

/** On Brent's desk: private messages somebody chose to show him, and who didn't pass the age check. */
export function LetterDesk({ say }: { say(line: string, move?: "nod"): void }) {
  const [d, setD] = useState<{ told: Told[]; young: { u: string; name: string; at: string }[] } | null>(null);
  const [sure, setSure] = useState("");
  const load = useCallback(async () => setD(await getLetterDesk()), []);
  useEffect(() => { void load(); }, [load]);
  if (!d || (!d.told.length && !d.young.length)) return null;
  const act = async (b: Record<string, unknown>, line: string) => { const r = await onLetters(b); say(r.ok ? line : "That didn't stick, boss."); setSure(""); await load(); };
  const ask = (key: string, first: string, then: string, run: () => void) => <button className="b sec" onClick={() => (sure === key ? run() : setSure(key))}>{sure === key ? then : first}</button>;
  return (
    <>
      {d.told.length > 0 && <><h3>Reported messages</h3><ul className="ltdesk">{d.told.map((t) => (
        <li key={t.id} className={`${t.done ? "done" : ""}${t.why === "young" ? " young" : ""}`}>
          <header><b>{WHYS[t.why as Why] ?? t.why}</b><small>{ago(t.at)}</small></header>
          <p><span translate="no">@{t.by || "?"}</span> reported <span translate="no">{t.name} (@{t.about})</span>{t.room && <> in the group <span translate="no">{t.room}</span></>}</p>
          {t.note && <blockquote translate="no">{t.note}</blockquote>}
          {t.picked.length ? <ul>{t.picked.map((p, i) => <li key={i} className={p.by === t.about ? "them" : ""}><b translate="no">@{p.by}</b> {p.extra ? <em>{p.extra.k === "moved" ? (p.extra.off ? "Called off a plan" : "Moved a plan") : p.extra.k === "back" ? (p.extra.off ? "Took the background down" : "Changed the background") : "Something from the game"}</em> : <span translate="no">{p.body}</span>}{p.was && <em> <span>First said:</span> <span translate="no">{p.was}</span></em>}{p.pics && <Things list={p.pics} name={p.by} seed={i} />}{p.gif && <GifPic g={p.gif} still />}{p.gone && <em> (taken back)</em>}</li>)}</ul> : <p className="fine">They didn't pick any messages.</p>}
          {!t.done && <div className="row2">
            {ask(`off${t.id}`, t.off ? "Let them back in" : "Turn off their messages", t.off ? "Let them take the age check again?" : "Turn them off?", () => void act({ do: "gate", who: t.about, off: !t.off }, t.off ? "They can take the check again, boss." : "Their messages are off, boss."))}
            {ask(`ban${t.id}`, "Take them off the site", "Take them off for good?", () => void change2({ who: t.about, ban: true }).then((r) => { say(r.ok ? "They're off the site, boss." : "That didn't stick, boss."); setSure(""); }))}
            <button className="b sec" onClick={() => void act({ do: "settled", id: t.id }, "Dealt with, boss.")}>Dealt with</button>
          </div>}
        </li>))}</ul></>}
      {d.young.length > 0 && <><h3>Kept out of messages</h3><p className="fine">They didn't pass the age check, or you switched theirs off. The date they gave isn't kept. The whole site's 18 and up, so have a word before you let anybody back in.</p><div className="mem">{d.young.map((y) => <div key={y.u}><span><span translate="no">{y.name}</span><br /><small translate="no">@{y.u}</small> <small>{ago(y.at)}</small></span>{sure === `y${y.u}` ? <button onClick={() => void act({ do: "gate", who: y.u, off: false }, "They can take the check again, boss.")}>Sure?</button> : <button onClick={() => setSure(`y${y.u}`)}>Let them try again</button>}</div>)}</div></>}
    </>
  );
}
