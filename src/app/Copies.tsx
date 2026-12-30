import { useCallback, useEffect, useRef, useState } from "react";
import { COPIES_KEPT, KINDS, type Copies as All, type Copy, type Inside } from "../lib/home/copies";
import { bringCopy, getCopies, onCopy } from "./api";
import type { Engine } from "./engine";
import { num, Sheet } from "./bits";
import { Box } from "./fields";

const lang = () => document.documentElement.lang || "en";
const when = (at: string) => new Date(at).toLocaleString(lang(), { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const mb = (n: number) => `${(Math.max(n, 1e5) / 1e6).toLocaleString(lang(), { maximumFractionDigits: 1 })} MB`;
const WHY: Record<string, string> = {
  code: "That isn't the code this one's locked with. If you've changed your owner code since, try the one you had then.",
  file: "That file isn't a copy of the site, or some of it's missing.",
  gone: "That one isn't there any more.",
  copy: "I couldn't copy how things are right now, so I haven't touched anything. Check your bucket, then try again.",
  busy: "It didn't go through, so nothing's changed. Try again in a minute.",
  "slow down": "That's a lot of tries. Give it an hour.",
};
const STATE = { nobucket: "Nothing's being copied: the four R2 settings aren't in Vercel.", nocode: "Nothing's being copied: SQUAD_OWNER_CODE isn't in Vercel, and that's what copies are locked with.", away: "I can't reach the place the copies are kept. Check your bucket's key." };

/** The nightly copies, on Brent's desk: what there is, one more, and the way back. */
export function Copies({ say }: { say: Engine["say"] }) {
  const [all, setAll] = useState<All | null>(null);
  const [open, setOpen] = useState<Copy | null>(null);
  const [busy, setBusy] = useState<"" | "make" | "bring">("");
  const [bad, setBad] = useState("");
  const [rest, setRest] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => { const r = await getCopies(); if (r) setAll(r); }, []);
  useEffect(() => { void load(); }, [load]);
  const make = async () => {
    setBusy("make"); setBad("");
    const r = await onCopy({ do: "make" });
    setBusy("");
    if (!r.ok) return setBad(r.error === "copy" ? "That didn't work. Press Check everything on your desk and it'll tell you why." : WHY[r.error] ?? WHY.busy);
    await load();
    say("Locked up tight, boss.", "nod");
  };
  const bring = async (f?: File) => {
    if (!f) return;
    setBusy("bring"); setBad("");
    const id = await bringCopy(f);
    setBusy("");
    if (file.current) file.current.value = "";
    if (!id) return setBad("That file didn't make it. Try again on a better connection.");
    await load();
    setOpen({ id, at: new Date().toISOString(), kind: "phone", bytes: f.size });
  };
  const list = all?.copies ?? [];
  return (
    <>
      <p>{`Updating the site never touches what people have, because all of it lives in the database. On top of that, a full copy is made every night, locked with your owner code and kept for ${COPIES_KEPT} days.`}</p>
      {all && all.state !== "on" && <p className="trouble" role="alert">{STATE[all.state]}</p>}
      {all?.night && !all.night.ok && all.night.said && <p className="trouble" role="alert">{`Last night's didn't work. ${all.night.said}`}</p>}
      {all?.state === "on" && !list.length && <p className="fine">The first one gets made after four in the morning, as soon as somebody's on the site. Or make one now.</p>}
      {list.length > 0 && <ul className="copylist">{(rest ? list : list.slice(0, 4)).map((c) => (
        <li key={c.id}><span><b translate="no">{when(c.at)}</b><small><span translate="no">{mb(c.bytes)}</span><span>{KINDS[c.kind]}</span></small></span><button className="b sec" onClick={() => setOpen(c)}>Open</button></li>
      ))}</ul>}
      {list.length > 4 && !rest && <button className="link" onClick={() => setRest(true)}>{`Show all ${list.length}`}</button>}
      {all?.state === "on" && <div className="row2">
        <button className="b sec" disabled={Boolean(busy)} onClick={() => void make()}>{busy === "make" ? "Copying everything" : "Make one now"}</button>
        <button className="b sec" disabled={Boolean(busy)} onClick={() => file.current?.click()}>{busy === "bring" ? "Bringing it in" : "Bring one from this phone"}</button>
        <input ref={file} type="file" accept=".msq,application/octet-stream" hidden aria-label="A copy saved on this phone" onChange={(e: { target: HTMLInputElement }) => void bring(e.target.files?.[0])} />
      </div>}
      {bad && <p className="trouble" role="alert">{bad}</p>}
      {open && <One copy={open} close={() => { setOpen(null); void load(); }} />}
    </>
  );
}

/** One copy: look inside it, save it, or go back to it. */
function One({ copy, close }: { copy: Copy; close(): void }) {
  const [code, setCode] = useState("");
  const [inside, setInside] = useState<Inside | null>(null);
  const [step, setStep] = useState<"" | "look" | "sure" | "back" | "done">("");
  const [bad, setBad] = useState("");
  const at = when(inside?.at ?? copy.at);
  const look = async () => {
    setStep("look"); setBad("");
    const r = await onCopy({ do: "look", id: copy.id, code });
    setStep("");
    if (r.ok) setInside(r.inside as Inside); else setBad(WHY[r.error] ?? WHY.busy);
  };
  const back = async () => {
    setStep("back"); setBad("");
    const r = await onCopy({ do: "back", id: copy.id, code });
    setStep(r.ok ? "done" : "");
    if (!r.ok) setBad(WHY[r.error] ?? WHY.busy);
  };
  const save = async () => { const r = await onCopy({ do: "save", id: copy.id }); if (r.ok && r.url) location.assign(String(r.url)); else setBad(WHY.gone); };
  if (step === "done") return (
    <Sheet title="It's back" close={() => location.reload()} className="onecopy">
      <p>{`The site's the way it was on ${at}.`}</p>
      <p>How things were a minute ago is at the top of your list, so you can undo this the same way. Anybody who's on the site right now should load it again.</p>
      <div className="stack"><button className="b pri" onClick={() => location.reload()}>Load the site again</button></div>
    </Sheet>
  );
  return (
    <Sheet title={copy.kind === "phone" && !inside ? "The copy from your phone" : at} close={close} busy={step === "back"} className="onecopy">
      {!inside ? <form onSubmit={(e: { preventDefault(): void }) => { e.preventDefault(); void look(); }}>
        <p>Look inside first. That doesn't change anything.</p>
        <Box label="Owner code" type="password" value={code} onChange={setCode} autoComplete="off" required />
        {bad && <p className="trouble" role="alert">{bad}</p>}
        <div className="stack"><button className="b pri" disabled={!code.trim() || step === "look"}>{step === "look" ? "Opening it" : "Look inside"}</button>
          <button type="button" className="b sec" onClick={() => void save()}>Save it to this phone</button></div>
        <p className="fine">It's locked, so nobody can read it without your owner code. It does have everybody's details in it, so throw old ones away.</p>
      </form> : <>
        <dl className="insides"><div><dt>People</dt><dd translate="no">{num(inside.people)}</dd></div><div><dt>Campfire messages</dt><dd translate="no">{num(inside.said)}</dd></div></dl>
        <p>Going back puts everything here the way it was then: points, Moon Dust, gardens, houses, chats, all of it.</p>
        {inside.joined.length || inside.since ? <div className="undoes"><b>What you'd lose</b><ul>
          {inside.joined.length > 0 && <li>{inside.joined.length + inside.joinedMore === 1 ? "1 person who's joined since. They'd have to sign up again." : `${num(inside.joined.length + inside.joinedMore)} people who've joined since. They'd have to sign up again.`}<small translate="no">{inside.joined.map((u) => `@${u}`).join(", ")}{inside.joinedMore ? " ..." : ""}</small></li>}
          {inside.since > 0 && <li>{inside.since === 1 ? "1 campfire message" : `${num(inside.since)} campfire messages`}</li>}
          <li>Whatever anybody's earned, grown, bought or changed since</li>
        </ul></div> : <p className="fine">Nobody's joined and nothing's been said since then.</p>}
        <p className="fine">What people deleted, and anybody you've removed, stays that way. Before it starts, I'll copy how things are now, so you can undo it.</p>
        {bad && <p className="trouble" role="alert">{bad}</p>}
        <div className="stack">{step === "sure" || step === "back"
          ? <><button className="b danger" disabled={step === "back"} onClick={() => void back()}>{step === "back" ? "Putting it back. Keep this open." : "Yes, go back"}</button>{step === "sure" && <button className="b sec" onClick={() => setStep("")}>No, leave it</button>}</>
          : <button className="b sec" onClick={() => setStep("sure")}>Go back to this one</button>}</div>
      </>}
    </Sheet>
  );
}
