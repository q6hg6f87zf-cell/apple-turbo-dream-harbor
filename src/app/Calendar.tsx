import { useCallback, useEffect, useMemo, useState } from "react";
import type { Happening } from "../lib/home/town.server";
import { calendar, getCalendar } from "./api";
import { Face, Icon } from "./bits";
import type { Engine } from "./engine";
import { Box } from "./fields";
import { Page } from "./Win";

const lang = () => document.documentElement.lang || "en";
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
/** Birthdays belong to a date, not a moment, so nobody's lands on the wrong day in another time zone. */
export const whenOf = (h: Happening) => (h.kind === "birthday" ? new Date(`${h.at.slice(0, 10)}T12:00:00`) : new Date(h.at));
export function near(h: Happening, now = new Date()) {
  const d = whenOf(h);
  const n = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  const time = h.kind === "event" ? d.toLocaleTimeString(lang(), { hour: "numeric", minute: "2-digit" }) : "";
  const day = Math.abs(n) < 2 ? new Intl.RelativeTimeFormat(lang(), { numeric: "auto" }).format(n, "day") : d.toLocaleDateString(lang(), { weekday: "short", month: "short", day: "numeric" });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}${time ? `, ${time}` : ""}`;
}
/** A file any phone calendar understands. */
function keep(h: Happening) {
  const z = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, "");
  const t = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  const at = new Date(h.at);
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Moon Squad//EN", "BEGIN:VEVENT", `UID:${h.id}@moonsquad`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(at)}`, `DTEND:${z(new Date(+at + 36e5))}`, `SUMMARY:${t(h.title)}`, `DESCRIPTION:${t([h.about, h.link].filter(Boolean).join("\n"))}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "moon-squad.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function Calendar({ owner, say, go }: { owner: boolean; say: Engine["say"]; go(p: string): void }) {
  const [all, setAll] = useState<Happening[] | null | undefined>(undefined);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [day, setDay] = useState("");
  const [sure, setSure] = useState("");
  const load = useCallback(async () => setAll(await getCalendar()), []);
  useEffect(() => void load(), [load]);
  const by = useMemo(() => { const m = new Map<string, Happening[]>(); for (const h of all ?? []) { const k = dayKey(whenOf(h)); m.set(k, [...(m.get(k) ?? []), h]); } return m; }, [all]);
  const start = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = dayKey(new Date());
  const shown = (all ?? []).filter((h) => (day ? dayKey(whenOf(h)) === day : whenOf(h) >= new Date(new Date().setHours(0, 0, 0, 0)) || h.kind === "event")).slice(0, day ? 50 : 30);
  const turn = (n: number) => { setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)); setDay(""); };
  return (
    <Page className="calendar">
      <div className="month">
        <header><button aria-label="Month before" onClick={() => turn(-1)}><Icon d="M15 5l-7 7 7 7" /></button><h3 translate="no">{month.toLocaleDateString(lang(), { month: "long", year: "numeric" })}</h3><button aria-label="Month after" onClick={() => turn(1)}><Icon d="M9 5l7 7-7 7" /></button></header>
        <div className="dows" aria-hidden="true" translate="no">{Array.from({ length: 7 }, (_, i) => <span key={i}>{new Date(2023, 0, i + 1).toLocaleDateString(lang(), { weekday: "narrow" })}</span>)}</div>
        <div className="days">
          {Array.from({ length: start }, (_, i) => <i key={i} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const k = dayKey(d);
            const on = by.get(k);
            return <button key={k} translate="no" className={k === today ? "now" : undefined} aria-pressed={day === k} aria-label={`${d.toLocaleDateString(lang(), { month: "long", day: "numeric" })}${on ? `, ${on.length}` : ""}`} onClick={() => setDay(day === k ? "" : k)}>{i + 1}{on && <u>{on.some((h) => h.kind === "event") && <b className="ev" />}{on.some((h) => h.kind === "birthday") && <b className="bd" />}</u>}</button>;
          })}
        </div>
      </div>
      {all === undefined ? <p className="soft" role="status">Turning the page.</p> : !all ? <p className="soft">Couldn't reach the calendar. Try again in a moment.</p> : !shown.length ? <p className="soft">{day ? "Nothing that day." : "Nothing coming up yet."}</p> : (
        <ul className="ups">
          {shown.map((h) => (
            <li key={h.id} className={h.kind}>
              {h.kind === "birthday" ? <button className="who" onClick={() => go(`@${h.u}`)} aria-label={h.title}><Face u={h.u!} face={h.face} mini={h.mini} /></button> : <time translate="no"><b>{whenOf(h).getDate()}</b>{whenOf(h).toLocaleDateString(lang(), { month: "short" })}</time>}
              <div><b translate="no">{h.title}</b><span><span translate="no">{near(h)}</span>{h.kind === "birthday" && <>, <span>birthday</span></>}</span>{h.about && <p translate="no">{h.about}</p>}
                {h.kind === "event" && (
                  <div className="row2">
                    <button className={`b ${h.mine ? "pri" : "sec"}`} aria-pressed={h.mine} onClick={async () => { await calendar({ do: "going", id: h.id, on: !h.mine }); if (!h.mine) say("Saved you a chair, partner.", "nod"); await load(); }}>{h.mine ? "Going" : "I'm in"}{h.going > 0 && <small translate="no">{h.going}</small>}</button>
                    <button className="b sec" onClick={() => keep(h)}>Add to my phone</button>
                    {h.link && <a className="b sec" href={h.link} target="_blank" rel="noopener noreferrer">Open the link</a>}
                    {owner && <button className="b sec" onClick={async () => { if (sure !== h.id) return setSure(h.id); await calendar({ do: "drop", id: h.id }); await load(); }}>{sure === h.id ? "Sure?" : "Take down"}</button>}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {owner && <Add done={async () => { say("On the calendar, boss. I'll holler at the campfire when it's close.", "cheer"); await load(); }} />}
      <p className="fine">Tyrone calls out birthdays and events at the campfire on the day.</p>
    </Page>
  );
}
function Add({ done }: { done(): Promise<void> }) {
  const [f, setF] = useState({ title: "", about: "", link: "", at: "" });
  const [bad, setBad] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => { setF((o) => ({ ...o, [k]: v })); setBad(false); };
  return (
    <details className="quiet card2">
      <summary>Add an event</summary>
      <form className="rows" onSubmit={async (e) => { e.preventDefault(); const at = new Date(f.at); const r = Number.isNaN(+at) ? null : await calendar({ do: "event", ...f, at: at.toISOString() }); if (!r?.ok) return setBad(true); setF({ title: "", about: "", link: "", at: "" }); await done(); }}>
        <Box label="What's happening" value={f.title} onChange={set("title")} maxLength={80} required />
        <Box label="When" type="datetime-local" value={f.at} onChange={set("at")} required />
        <label className="box"><span>A few words about it</span><div><textarea rows={3} maxLength={600} value={f.about} onChange={(e: { target: { value: string } }) => set("about")(e.target.value)} /></div></label>
        <Box label="A link, if there is one" type="url" value={f.link} onChange={set("link")} maxLength={300} placeholder="https://" />
        {bad && <p className="trouble" role="alert">It needs a name and a time. Links have to start with https.</p>}
        <button className="b pri">Put it up</button>
      </form>
    </details>
  );
}
