import { useCallback, useEffect, useRef, useState } from "react";
import { PART, type Ring } from "../lib/home/rings";
import type { Look } from "../lib/home/shape";
import { change, getRings, ring as onRing, ringFile, ringThumb, shaOf } from "./api";
import { num } from "./bits";
import type { Engine } from "./engine";
import { Box, Lever } from "./fields";
import { giveFile, measure } from "./framing";
import { Portrait } from "./Portrait";
import { Page } from "./Win";

const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1000)} KB`);
/** Brent's rings, with his words on them. Put your picture in one, or take the ring itself home. */
export function Rings({ owner, face, look, say, refresh }: { owner: boolean; face?: string; look: Look; say: Engine["say"]; refresh(): Promise<void> }) {
  const [rings, setRings] = useState<Ring[] | null | undefined>(undefined);
  const [open, setOpen] = useState<Ring | null>(null);
  const [making, setMaking] = useState<Ring | null | undefined>(undefined);
  const load = useCallback(async () => setRings(await getRings()), []);
  useEffect(() => void load(), [load]);
  const shelves = [...new Set((rings ?? []).map((r) => r.shelf))].sort((a, b) => Number(!a) - Number(!b));
  return (
    <Page className="rings-app">
      <p>Put your picture in a Moon Squad ring and take it to your TikTok.</p>
      <div className="row2"><button className="b pri" onClick={() => setMaking(rings?.find((r) => !r.retired) ?? null)}>{face ? "Make a new picture" : "Make my picture"}</button></div>
      {owner && <AddRing onDone={(line) => { say(line, "cheer"); void load(); }} />}
      {rings === undefined ? <p className="soft" role="status">Getting the rings out of the case.</p> : !rings ? <p className="soft">The case is stuck. Try again in a moment.</p> : !rings.length ? <p className="soft">No rings on the shelf right now. Brent's working on it.</p> : shelves.map((s) => (
        <div key={s}>
          {(s || shelves.length > 1) && <h3>{s || "Moon Squad rings"}</h3>}
          <ul className="case">
            {rings.filter((r) => r.shelf === s).map((r) => (
              <li key={r.id} className={r.retired ? "away" : undefined}><button onClick={() => setOpen(r)}><img src={ringThumb(r)} alt="" loading="lazy" /><b>{r.name}</b>{r.retired ? <small>Put away</small> : r.about && <small>{r.about}</small>}</button></li>
            ))}
          </ul>
        </div>
      ))}
      {open && <OneRing ring={open} owner={owner} onClose={() => setOpen(null)} wear={() => { setMaking(open); setOpen(null); }} onChange={async (line) => { say(line, "nod"); setOpen(null); await load(); }} />}
      {making !== undefined && <Portrait has={Boolean(face)} rings={(rings ?? []).filter((r) => !r.retired)} first={making} mini={look.mini} onClose={() => setMaking(undefined)} onDone={async (line, show) => { setMaking(undefined); say(line, "cheer"); await change({ look: { ...look, show } }); await refresh(); }} />}
    </Page>
  );
}

function OneRing({ ring: r, owner, onClose, wear, onChange }: { ring: Ring; owner: boolean; onClose(): void; wear(): void; onChange(line: string): Promise<void> }) {
  const box = useRef<HTMLDialogElement>(null);
  const [full, setFull] = useState("");
  const [note, setNote] = useState("");
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ name: r.name, about: r.about, shelf: r.shelf });
  const [sure, setSure] = useState(false);
  useEffect(() => {
    box.current?.showModal();
    let url = "";
    let old = false;
    ringFile(r).then((b) => { url = URL.createObjectURL(b); if (!old) setFull(url); }).catch(() => !old && setNote("The full-size ring didn't load. Close this and try again."));
    return () => { old = true; if (url) URL.revokeObjectURL(url); };
  }, [r]);
  const save = async () => {
    const how = await ringFile(r).then((b) => giveFile(b, `${r.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.${r.mime === "image/png" ? "png" : "webp"}`)).catch(() => null);
    setNote(how === null ? "That didn't come through whole, so I didn't hand it over. Try again." : how === "saved" ? "Saved, exactly as Brent made it." : "");
  };
  const act = async (body: object, line: string) => { const a = await onRing({ id: r.id, ...body }); if (a.ok) await onChange(line); else setNote("That didn't take. Try again in a moment."); };
  return (
    <dialog className="lore ring1" ref={box} aria-labelledby="rt" onClose={onClose} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>
      <img className="big" src={full || ringThumb(r)} alt="" />
      <h2 id="rt">{r.name}</h2>
      {r.about && <p>{r.about}</p>}
      <p className="fine">{r.side} by {r.side}, {size(r.bytes)}. You get the original file, untouched.</p>
      {note && <p className="fine" role="status">{note}</p>}
      <div className="stack">
        {!r.retired && <button className="b pri" onClick={wear}>Put me in it</button>}
        <button className="b sec" onClick={() => void save()}>Save just the ring</button>
        {owner && !edit && <button className="b sec" onClick={() => setEdit(true)}>Edit this ring</button>}
        {!edit && <button className="b sec" onClick={() => box.current?.close()}>Close</button>}
      </div>
      {owner && edit && (
        <form className="rows" onSubmit={(e) => { e.preventDefault(); void act({ do: "edit", ...f }, "Noted, boss."); }}>
          <Words f={f} set={(c) => setF({ ...f, ...c })} />
          <Lever on={!r.retired} flip={(on) => void act({ do: "edit", retired: !on }, on ? "Back on the shelf, boss." : "Put it away, boss. Nobody loses the ones they've made.")}>Members can see it</Lever>
          <button className="b pri">Save changes</button>
          {!r.shipped && <button type="button" className="b sec bad" onClick={() => (sure ? void act({ do: "drop" }, "Gone for good, boss.") : setSure(true))}>{sure ? "Delete it for good?" : "Delete this ring"}</button>}
        </form>
      )}
    </dialog>
  );
}
const Words = ({ f, set }: { f: { name: string; about: string; shelf: string }; set(c: Partial<{ name: string; about: string; shelf: string }>): void }) => (
  <>
    <Box label="Name" value={f.name} onChange={(name) => set({ name })} maxLength={40} required />
    <label className="box"><span>Description</span><div><textarea rows={3} maxLength={400} value={f.about} onChange={(e: { target: { value: string } }) => set({ about: e.target.value })} /></div></label>
    <Box label="Collection" value={f.shelf} onChange={(shelf) => set({ shelf })} maxLength={40} placeholder="Christmas 2026" />
  </>
);

const WRONG: Record<string, string> = {
  type: "Rings need to be a PNG or WebP, boss. JPEG can't have a see-through middle.",
  square: "It has to be square, boss. Same width and height.",
  small: "That one's under 512 pixels wide. It'd look soft. Send me a bigger one.",
  large: "That's over 4096 pixels or 40 MB, boss. Phones choke on that.",
  solid: "I can't find a see-through circle in the middle, boss. Cut the hole out and save it as a PNG.",
};
/** Only Brent sees this. The file goes up in pieces and is checked against its own fingerprint at the other end. */
function AddRing({ onDone }: { onDone(line: string): void }) {
  const pick = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [m, setM] = useState<Exclude<Awaited<ReturnType<typeof measure>>, string> | null>(null);
  const [f, setF] = useState({ name: "", about: "", shelf: "" });
  const [note, setNote] = useState("");
  const [up, setUp] = useState(-1);
  const choose = async (x: File | undefined) => {
    if (!x) return;
    setNote("Measuring it.");
    const r = await measure(x);
    if (typeof r === "string") { setM(null); setFile(null); return setNote(WRONG[r]); }
    setFile(x);
    setM(r);
    setF((o) => ({ ...o, name: o.name || x.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40) }));
    setNote("");
  };
  const send = async () => {
    if (!file || !m || up >= 0) return;
    setUp(0);
    const made = await onRing({ do: "new", thumb: m.thumb.split(",")[1], ring: { ...f, mime: file.type, side: m.side, bytes: file.size, sha: await shaOf(file), open: m.open, reach: m.reach } });
    const n = Math.ceil(file.size / PART);
    let ok = made.ok;
    for (let i = 0; ok && i < n; i += 1) {
      const data = await base64(file.slice(i * PART, (i + 1) * PART));
      for (let go = 0; go < 3; go += 1) {
        const r = await onRing({ do: "part", id: (made as { id?: string }).id, n: i, data });
        ok = r.ok;
        if (ok) break;
      }
      setUp(Math.round(((i + 1) / n) * 100));
    }
    if (ok) ok = (await onRing({ do: "finish", id: (made as { id?: string }).id })).ok;
    setUp(-1);
    if (!ok) return setNote("It didn't arrive whole, so I didn't put it out. Try again, boss.");
    setFile(null);
    setM(null);
    setF({ name: "", about: "", shelf: "" });
    onDone("On the shelf, boss. Every pixel where you left it.");
  };
  return (
    <div className="addring">
      <input ref={pick} type="file" accept="image/png,image/webp" hidden onChange={(e: { target: HTMLInputElement }) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      {!m ? <><button className="b sec" onClick={() => pick.current?.click()}>Add a ring</button><p className="fine">Only you see this. A square PNG or WebP with a see-through middle, up to 4096 pixels. It's stored exactly as you send it.</p></> : (
        <form className="rows" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <div className="proof"><img src={m.img.src} alt="" style={{ width: "100%" }} /><i style={{ width: `${m.open * 2}%` }} /></div>
          <p className="fine">{m.side} by {m.side}, {size(file!.size)}. The dashed circle is where faces go.</p>
          <Words f={f} set={(c) => setF({ ...f, ...c })} />
          <button className="b pri" disabled={up >= 0 || !f.name.trim()}>{up >= 0 ? `Sending, ${num(up)}%` : "Put it on the shelf"}</button>
          <button type="button" className="b sec" disabled={up >= 0} onClick={() => { setM(null); setFile(null); }}>Never mind</button>
        </form>
      )}
      {note && <p className="fine" role="status">{note}</p>}
    </div>
  );
}
const base64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(r.error); r.readAsDataURL(b); });
