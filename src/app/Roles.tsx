import { useEffect, useState } from "react";
import { BUBBLE_PICKS, MOST_ROLES, ROLE_IDEAS } from "../lib/home/backdrop";
import type { Folk } from "../lib/home/shape";
import { desk, getFolks } from "./api";
import { Icon } from "./bits";
import { Box } from "./fields";
import { getRoles, RoleTag, type RoleRow } from "./Looks";

/** Brent's: he makes the roles up, and he says who wears them. A role's a name and a colour, and never lets anybody do anything. */
const WRONG: Record<string, string> = { name: "Give it a name first.", taken: "There's already one called that.", full: "Sixteen's the most there can be.", enough: "They've got four already. Take one off first.", nobody: "Nobody here goes by that name." };
export function DeskRoles() {
  const [all, setAll] = useState<RoleRow[] | null>(null);
  const [open, setOpen] = useState(0);
  const [folks, setFolks] = useState<Folk[]>([]);
  const [f, setF] = useState({ name: "", color: BUBBLE_PICKS[5] });
  const [find, setFind] = useState("");
  const [sure, setSure] = useState(0);
  const [note, setNote] = useState("");
  useEffect(() => { void getRoles().then((r) => setAll(r ?? [])); void getFolks("").then((p) => setFolks(p ?? [])); }, []);
  const act = async (body: object) => { const r = await desk(body); setNote(r.ok ? "" : WRONG[r.error] ?? "That didn't take, boss. Try again."); if (r.ok) setAll(r.roles as RoleRow[]); return r.ok; };
  if (!all) return <p className="soft" role="status">Getting them out of the drawer.</p>;
  const it = all.find((r) => r.id === open);
  const hits = it ? folks.filter((p) => !p.owner && !it.who.some((w) => w.u === p.username) && (!find || p.name.toLowerCase().includes(find.toLowerCase()) || p.username.includes(find.toLowerCase()))).slice(0, find ? 8 : 5) : [];
  const start = (r?: RoleRow) => { setOpen(r?.id ?? -1); setF(r ? { name: r.name, color: r.color } : { name: "", color: BUBBLE_PICKS[(5 + all.length * 3) % BUBBLE_PICKS.length] }); setFind(""); setSure(0); setNote(""); };
  return (
    <div className="roles">
      <p>Make up a role, pick its colour, and give it to anybody. It shows beside their name at the campfire and on their page. It's only a badge, so it never lets them do anything extra.</p>
      {all.length > 0 && <ul>{all.map((r, i) => <li key={r.id} className={open === r.id ? "on" : undefined}><button aria-expanded={open === r.id} onClick={() => (open === r.id ? setOpen(0) : start(r))}><RoleTag n={r.name} c={r.color} /><small>{r.who.length === 0 ? "Nobody yet" : r.who.length === 1 ? "1 person" : `${r.who.length} people`}</small><Icon d="M6 9l6 6 6-6" /></button>
        {open === r.id && it && <div>
          <div className="wearers">{it.who.map((w) => <button key={w.u} onClick={() => void act({ do: "give", role: it.id, who: w.u, on: false })} aria-label={`Take it off ${w.name}`}><b translate="no">{w.name}</b><Icon d="M6 6l12 12M18 6L6 18" /></button>)}</div>
          <Box label="Give it to somebody" value={find} onChange={setFind} autoCapitalize="none" autoComplete="off" />
          <div className="chips">{hits.map((p) => <button key={p.username} translate="no" onClick={() => { void act({ do: "give", role: it.id, who: p.username }); setFind(""); }}>{p.name}</button>)}</div>
          <Edit f={f} setF={setF} done={() => void act({ do: "role", role: it.id, ...f })} word="Save the changes" />
          <div className="row2">{i > 0 && <button className="b sec" onClick={() => void act({ do: "first", role: it.id })}>Put it first</button>}<button className={`b sec${sure === it.id ? " bad" : ""}`} onClick={async () => { if (sure !== it.id) return setSure(it.id); if (await act({ do: "unrole", role: it.id })) setOpen(0); }}>{sure === it.id ? "Take it off everybody?" : "Get rid of it"}</button></div>
          {i > 0 && <p className="fine">When somebody has more than one, the campfire shows whichever's higher on this list.</p>}
        </div>}</li>)}</ul>}
      {open === -1 ? <div className="newrole"><Edit f={f} setF={setF} done={async () => { if (await act({ do: "role", ...f })) setOpen(0); }} word="Make this role" />{!all.length && <div className="chips">{ROLE_IDEAS.map(([n, c]) => <button key={n} onClick={() => setF({ name: n, color: c })}>{n}</button>)}</div>}</div>
        : all.length < MOST_ROLES && <button className="b sec wide-b" onClick={() => start()}>Make a new role</button>}
      {note && <p className="trouble" role="alert">{note}</p>}
    </div>
  );
}
function Edit({ f, setF, done, word }: { f: { name: string; color: string }; setF(f: { name: string; color: string }): void; done(): void; word: string }) {
  return <form onSubmit={(e) => { e.preventDefault(); done(); }}>
    <Box label="What it says" value={f.name} onChange={(name) => setF({ ...f, name })} maxLength={20} autoComplete="off" />
    <div className="colours" role="group" aria-label="Role colour">{BUBBLE_PICKS.slice(0, 10).map((c) => <button key={c} type="button" style={{ background: c }} aria-label={c} aria-pressed={c === f.color} onClick={() => setF({ ...f, color: c })} />)}<label className={BUBBLE_PICKS.includes(f.color) ? "ownhue" : "ownhue on"} style={BUBBLE_PICKS.includes(f.color) ? undefined : { background: f.color }}><input type="color" aria-label="Any colour" value={f.color} onChange={(e: { target: { value: string } }) => setF({ ...f, color: e.target.value })} /></label></div>
    {f.name.trim() && <p className="fine">It'll look like this: <RoleTag n={f.name.trim()} c={f.color} /></p>}
    <button className="b pri" disabled={!f.name.trim()}>{word}</button>
  </form>;
}
/** On somebody's page, for Brent: tap one to give it, tap it again to take it back. */
export function GiveRoles({ who, done }: { who: string; done(): Promise<void> }) {
  const [all, setAll] = useState<RoleRow[] | null>(null);
  const [note, setNote] = useState("");
  const [on, setOn] = useState(false);
  useEffect(() => { if (on) void getRoles().then((r) => setAll(r ?? [])); }, [on]);
  if (!on) return <button className="link giverole" onClick={() => setOn(true)}>Give them a role</button>;
  if (!all) return null;
  return <div className="giving">{all.length ? <div className="chips">{all.map((r) => { const has = r.who.some((w) => w.u === who); return <button key={r.id} translate="no" aria-pressed={has} onClick={async () => { const x = await desk({ do: "give", role: r.id, who, on: !has }); setNote(x.ok ? "" : WRONG[x.error] ?? "That didn't take, boss. Try again."); if (x.ok) { setAll(x.roles as RoleRow[]); await done(); } }}>{r.name}</button>; })}</div> : <p className="fine">There aren't any roles yet. Make some on your desk, in You.</p>}{note && <p className="trouble" role="alert">{note}</p>}</div>;
}
