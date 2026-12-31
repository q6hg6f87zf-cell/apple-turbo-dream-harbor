import { useMemo, useRef, useState } from "react";
import { DESIGNS, MOVING, TONES, TWO_TONE, type Backdrop } from "../lib/home/backdrop";
import type { Someone } from "../lib/home/fire";
import type { Chat } from "../lib/home/notes";
import { calledAfter, MOST_IN, MOST_NAME, type RoomInfo } from "../lib/home/rooms";
import { getBox, onGroup, sendMedia } from "./api";
import { BackPic } from "./Backdrop";
import { Face, Icon, Sheet } from "./bits";
import { Box } from "./fields";
import { askFriend, freshFriends, useFriends } from "./Lanterns";
import { tr } from "./lang";
import { shrink, WHY } from "./share";

/** What a group's called: its name, or a few of the people in it. */
export const roomTitle = (name: string, names: string[]) => name || calledAfter(names) || tr("Just you");
/** A few of them, leaning in. */
export const RoomFace = ({ faces, big }: { faces: Someone[]; big?: boolean }) => <span className={`ltface rmface${big ? " rmbig" : ""}`} data-n={Math.min(3, faces.length)}>{faces.length ? faces.slice(0, 3).map((f) => <Face key={f.u} u={f.u} face={f.face} mini={f.mini} />) : <img src="/icons/squad.webp" alt="" />}</span>;
const WHYNOT: Record<string, string> = { few: "Pick at least two people who can join.", none: "They can't join this one right now.", full: "That's as many as fit in one group.", enough: "You're in as many groups as you can be. Leave one first.", "slow down": "That's plenty of that for today, partner.", off: "You've switched messages off.", age: "Messages are for 18 and up.", nobody: "You're not in this group any more." };
const whyNot = (e: string) => WHYNOT[e] ?? "That didn't go through. Try again in a moment.";

/** Friends to pick from. Tapping one picks them, and tapping again lets them go. */
function Pals({ all, on, flip }: { all: Chat[]; on: string[]; flip(u: string): void }) {
  const [find, setFind] = useState("");
  const list = all.filter((c) => !find.trim() || `${c.name} ${c.u}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <>
      {all.length > 8 && <input className="rmfind" type="search" value={find} aria-label="Find a friend" placeholder="Find a friend" onChange={(e: { target: { value: string } }) => setFind(e.target.value)} />}
      <ul className="rmpals">{list.map((c) => <li key={c.u}><button type="button" aria-pressed={on.includes(c.u)} onClick={() => flip(c.u)}><span className={`ltface${c.on ? " on" : ""}`}><Face u={c.u} face={c.face} mini={c.mini} /><i><Icon d="M5 12.500l4.500 4.500L19 7.500" /></i></span><small translate="no">{c.name}</small></button></li>)}</ul>
      {!list.length && <p className="soft">Nobody by that name.</p>}
    </>
  );
}
/** Starting something new. One person's a private message, and more than one's a group. */
export function NewChat({ all, open, made, close }: { all: Chat[]; open(u: string): void; made(id: string, line: string): void; close(): void }) {
  const [on, setOn] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);
  const can = all.filter((c) => c.way === "ready");
  const start = async () => {
    if (on.length === 1) return open(on[0]);
    setBusy(true); setBad("");
    const r = await onGroup({ do: "make", name, who: on });
    setBusy(false);
    if (!r.ok) return setBad(whyNot(r.error));
    const no = ((r.no as string[] | undefined) ?? []).map((u) => can.find((c) => c.u === u)?.name ?? u);
    made(String(r.id), no.length ? `${no.join(", ")} ${tr("couldn't be added.")}` : "");
  };
  const one = can.find((c) => c.u === on[0]);
  return (
    <Sheet title="New message" close={close} className="rmsheet">
      {!can.length ? <p>None of your friends have turned messages on yet. Once they have, they'll be here.</p> : <>
        <p className="soft">Pick one friend for a private message, or a few for a group.</p>
        <Pals all={can} on={on} flip={(u) => { setBad(""); setOn((l) => (l.includes(u) ? l.filter((x) => x !== u) : l.length >= MOST_IN - 1 ? l : [...l, u])); }} />
        {on.length > 1 && <><Box label="Name the group" value={name} onChange={setName} maxLength={MOST_NAME} autoComplete="off" placeholder={calledAfter(on.map((u) => can.find((c) => c.u === u)?.name ?? u))} /><p className="fine">You can skip the name. Everybody in it sees who else is there, even if they aren't friends.</p></>}
        {bad && <p className="trouble" role="alert">{bad}</p>}
        <button className="b pri" disabled={!on.length || busy} onClick={() => void start()}>{on.length > 1 ? `Start a group of ${on.length + 1}` : one ? `Write to ${one.name}` : "Pick somebody"}</button>
      </>}
    </Sheet>
  );
}

type Tab = "" | "add" | "look" | "leave";
/** Everything about a group: who's in it, what it's called, what's behind it, and the way out. */
export function GroupSheet({ info, me, say, go, changed, left, close }: { info: RoomInfo; me: string; say(line: string): void; go(p: string): void; changed(): void; left(): void; close(): void }) {
  const [tab, setTab] = useState<Tab>("");
  const [name, setName] = useState(info.name);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState("");
  const [pals, setPals] = useState<Chat[] | null>(null);
  const [on, setOn] = useState<string[]>([]);
  const mates = useFriends(true);
  const friends = useMemo(() => new Set((mates?.friends ?? []).map((f) => f.u)), [mates]);
  const asked = useMemo(() => new Set((mates?.sent ?? []).map((f) => f.u)), [mates]);
  const file = useRef<HTMLInputElement>(null);
  const others = info.people.filter((p) => !p.you);
  const act = async (b: Record<string, unknown>) => { setBusy(true); setLine(""); const r = await onGroup({ ...b, room: info.id }); setBusy(false); if (!r.ok) setLine(whyNot(r.error)); else changed(); return r; };
  const adding = async () => { setTab("add"); setLine(""); const b = await getBox(); setPals((b?.chats ?? []).filter((c) => c.way === "ready" && !info.people.some((p) => p.u === c.u))); };
  const tone: [string, string] = info.back?.c && info.back.c2 ? [info.back.c, info.back.c2] : [TONES[0][1], TONES[0][2]];
  const hang = (b: Backdrop | null) => act({ do: "back", back: b });
  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true); setLine("Hanging your picture.");
    const p = await shrink(f, 2000);
    const up = typeof p === "string" ? { ok: false as const, error: p } : await sendMedia(p.blob, { w: p.w, h: p.h, hush: true });
    setBusy(false);
    if (!up.ok) return setLine(WHY[up.error] ?? WHY.unavailable);
    await hang({ k: "photo", photo: up.id, dim: 25 });
  };
  const tile = (b: Backdrop | null, title: string) => <button key={b?.k ?? "none"} type="button" disabled={busy} aria-pressed={(info.back?.k ?? "") === (b?.k ?? "")} onClick={() => void hang(b)}><span>{b ? <BackPic b={b} /> : <i className="rmnone" />}</span><b>{title}</b></button>;
  const toned = (k: string): Backdrop => ({ k, c: tone[0], c2: tone[1] });
  const title = roomTitle(info.name, others.map((p) => p.name));
  return (
    <Sheet title={tab === "add" ? "Add people" : tab === "look" ? "Background" : tab === "leave" ? "Leave the group?" : "This group"} close={close} className="rmsheet">
      {tab && <button type="button" className="rmback" onClick={() => { setTab(""); setLine(""); }}><Icon d="M14 6l-6 6 6 6" /><span>Back</span></button>}
      {tab === "" && <>
        <div className="rmhead"><RoomFace big faces={others} /><b translate="no">{title}</b><small>{info.people.length === 1 ? "Just you" : `${info.people.length} people`}</small></div>
        <form className="rmname" onSubmit={async (e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); if (name.trim() !== info.name && (await act({ do: "name", name })).ok) setLine("Saved. Everybody sees the new name."); }}>
          <Box label="Name" value={name} onChange={setName} maxLength={MOST_NAME} autoComplete="off" placeholder={calledAfter(others.map((p) => p.name))} />
          <button className="b sec" disabled={busy || name.trim() === info.name}>Save</button>
        </form>
        {line && <p className="fine" role="status">{line}</p>}
        <div className="rmkeys">
          <button type="button" disabled={info.people.length >= MOST_IN} onClick={() => void adding()}><Icon d="M10 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c.4-3.600 3.200-5.500 7-5.500 1.300 0 2.500.2 3.500.7M18 13v7M14.500 16.500h7" /><span>Add people</span></button>
          <button type="button" onClick={() => { setTab("look"); setLine(""); }}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9.500h.01" /><span>Background</span></button>
          <button type="button" aria-pressed={info.muted} disabled={busy} onClick={() => void act({ do: "mute", on: !info.muted }).then((r) => { if (r.ok) setLine(info.muted ? "Your phone will ring for this one again." : "Muted. Your phone won't ring for this one."); })}><Icon d={info.muted ? "M5 9.500v5h3l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5" : "M5 9.500v5h3l4.500 4v-13l-4.500 4zM16 9c1.500 1.600 1.500 4.400 0 6M18.500 6.500c3 3 3 8 0 11"} /><span>{info.muted ? "Unmute" : "Mute"}</span></button>
          <button type="button" className="bad" onClick={() => { setTab("leave"); setLine(""); }}><Icon d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9.500" /><span>Leave</span></button>
        </div>
        <h3>Who's in it</h3>
        <ul className="rmlist">{info.people.map((p) => (
          <li key={p.u}>
            <button type="button" className="rmone" onClick={() => { close(); go(`@${p.u}`); }}><span className={`ltface${p.on ? " on" : ""}`}><Face u={p.u} face={p.face} mini={p.mini} /></span><span><b translate={p.you ? undefined : "no"}>{p.you ? "You" : p.name}</b><small>{p.keeper ? "Looks after the group" : p.on ? "Here now" : <span translate="no">@{p.u}</span>}</small></span></button>
            {!p.you && p.u !== me && mates && !friends.has(p.u) && (asked.has(p.u) ? <small className="soft">Asked</small> : <button type="button" className="b sec" onClick={() => void askFriend(p.u, p.name).then((r) => { if (r.tie) { say(r.line); void freshFriends(); } else setLine(r.line); })}>Add friend</button>)}
            {info.keeper && !p.you && <button type="button" className="rmout" aria-label={`Take ${p.name} out`} disabled={busy} onClick={() => { if (sure !== p.u) return setSure(p.u); setSure(""); void act({ do: "out", who: p.u }); }}>{sure === p.u ? "Take out?" : <Icon d="M6 6l12 12M18 6L6 18" />}</button>}
          </li>))}</ul>
      </>}
      {tab === "add" && (!pals ? <p className="soft" role="status">Finding your friends.</p> : !pals.length ? <p>Everybody you could add is already in it.</p> : <>
        <p className="soft">They'll see what's said from now on, and nothing from before.</p>
        <Pals all={pals} on={on} flip={(u) => setOn((l) => (l.includes(u) ? l.filter((x) => x !== u) : [...l, u]))} />
        {line && <p className="fine" role="status">{line}</p>}
        <button className="b pri" disabled={!on.length || busy} onClick={async () => { const r = await act({ do: "add", who: on }); if (!r.ok) return; const no = ((r.no as string[] | undefined) ?? []).map((u) => pals.find((c) => c.u === u)?.name ?? u); setOn([]); setTab(""); setLine(no.length ? `${no.join(", ")} ${tr("couldn't be added.")}` : "They're in."); }}>{on.length === 1 ? "Add 1 person" : on.length ? `Add ${on.length} people` : "Pick somebody"}</button>
      </>)}
      {tab === "look" && <>
        <p className="soft">Everybody in the group sees it.</p>
        {line && <p className="fine" role="status">{line}</p>}
        <div className="backs">{tile(null, "Plain night")}{[...DESIGNS, ...MOVING].map(([k, n]) => tile(toned(k), n))}</div>
        <h3>Colours</h3>
        <div className="tones">{TONES.map(([n, c, c2]) => <button key={n} type="button" disabled={busy} aria-label={n} aria-pressed={tone[0] === c && tone[1] === c2 && Boolean(info.back?.c)} style={{ background: `linear-gradient(135deg,${c} 50%,${c2} 50%)` }} onClick={() => void hang({ k: info.back && TWO_TONE.includes(info.back.k) ? info.back.k : "fade", c, c2 })} />)}</div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="b sec wide-b" disabled={busy} onClick={() => file.current?.click()}>{info.back?.k === "photo" ? "Pick a different photo" : "Use a photo"}</button>
      </>}
      {tab === "leave" && <>
        <p>You won't see it any more, and nobody can add you back for a week. What you've said stays unless you take it down first.</p>
        {line && <p className="trouble" role="alert">{line}</p>}
        <button className="b pri" disabled={busy} onClick={async () => { if ((await act({ do: "leave" })).ok) { close(); left(); } }}>Leave the group</button>
      </>}
    </Sheet>
  );
}
