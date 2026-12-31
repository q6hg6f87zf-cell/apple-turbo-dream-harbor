import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MOST_PACK, type Media } from "../lib/home/fire";
import { mediaUrl, sendMedia } from "./api";
import { Icon } from "./bits";
import { tr } from "./lang";
import { Clip, FileCard, FILES, MOST_FILE, Pic, shrink, Voice, WHY, BigPic } from "./share";
import { buzz } from "./sound";

/**
 * Pictures and files that go with a message, up to ten at once: picking them, seeing them before they go, sending them up, and how they
 * look once they're there. The same at the campfire, in a group, and between two people.
 */
export type Picked = { key: string; kind: "photo" | "file"; url: string; blob: Blob; name: string; w: number; h: number };
const PICTURE = /\.(jpe?g|png|gif|webp|heic|heif|avif|bmp)$/i;
const isPicture = (f: File) => f.type.startsWith("image/") || (!f.type && PICTURE.test(f.name));
export const letPicked = (l: Picked[]) => { for (const p of l) if (p.url) URL.revokeObjectURL(p.url); };

/** What's been picked and hasn't gone yet. */
export function usePack(note: (line: string) => void) {
  const [pack, setPack] = useState<Picked[]>([]);
  const now = useRef(pack);
  now.current = pack;
  const [busy, setBusy] = useState(0);
  const tell = useRef(note);
  tell.current = note;
  /** Gone to somebody else to look after: it's on its way, so its picture mustn't be let go of. */
  const given = useRef(false);
  useEffect(() => () => { if (!given.current) letPicked(now.current); }, []);
  const add = useCallback(async (files: Iterable<File>) => {
    const all = [...files];
    if (!all.length) return;
    given.current = false;
    let left = MOST_PACK - now.current.length;
    let why = all.length > left ? `${tr("Up to 10 on one message.")} ${tr("The first ones are ready to go.")}` : "";
    if (left < 1) return tell.current("That's 10 already. Send these, then add more.");
    tell.current("");
    for (const f of all) {
      if (left < 1) break;
      if (isPicture(f)) {
        setBusy((n) => n + 1);
        const p = await shrink(f);
        setBusy((n) => n - 1);
        if (typeof p === "string") { why = WHY[p] ?? WHY.file; continue; }
        const one: Picked = { key: crypto.randomUUID(), kind: "photo", url: URL.createObjectURL(p.blob), blob: p.blob, name: "", w: p.w, h: p.h };
        setPack((l) => [...l, one]);
      } else if (!FILES.some((x) => f.name.toLowerCase().endsWith(x))) { why = "That kind of file can't go up here. PDFs, Word, Excel, PowerPoint, text files and MP3s can."; continue; }
      else if (f.size < 40) { why = "There's next to nothing in that file, so it can't go up."; continue; }
      else if (f.size > MOST_FILE) { why = "That one's over 2.9 MB, which is as much as fits. Try a smaller copy."; continue; }
      else setPack((l) => [...l, { key: crypto.randomUUID(), kind: "file", url: "", blob: f, name: f.name, w: 0, h: 0 }]);
      left -= 1;
    }
    buzz(8);
    if (why) tell.current(why);
  }, []);
  const drop = useCallback((key: string) => setPack((l) => { letPicked(l.filter((p) => p.key === key)); return l.filter((p) => p.key !== key); }), []);
  /** Hands them over to be sent. */
  const take = useCallback(() => { const l = now.current; given.current = true; setPack([]); return l; }, []);
  const clear = useCallback(() => { letPicked(now.current); setPack([]); }, []);
  const back = useCallback((l: Picked[]) => { given.current = false; setPack((was) => (was.length ? was : l)); }, []);
  return { pack, busy: busy > 0, add, drop, take, clear, back };
}
export type Pack = ReturnType<typeof usePack>;

/** Dropping files on a chat, or pasting them into it. */
export const pasted = (e: { clipboardData: DataTransfer; preventDefault(): void }, add: (f: Iterable<File>) => void) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); add(f); } };
export function useDrop(add: ((f: Iterable<File>) => void) | null) {
  const [over, setOver] = useState(false);
  const deep = useRef(0);
  const has = (e: { dataTransfer: DataTransfer }) => Boolean(add) && [...e.dataTransfer.types].includes("Files");
  type E = { dataTransfer: DataTransfer; preventDefault(): void };
  return { over, on: {
    onDragEnter: (e: E) => { if (has(e)) { e.preventDefault(); deep.current += 1; setOver(true); } },
    onDragOver: (e: E) => { if (has(e)) e.preventDefault(); },
    onDragLeave: (e: E) => { if (has(e) && (deep.current -= 1) < 1) setOver(false); },
    onDrop: (e: E) => { if (!has(e)) return; e.preventDefault(); deep.current = 0; setOver(false); add!([...e.dataTransfer.files]); },
  } };
}
export const DropHere = () => <div className="pkdrop" aria-hidden="true"><img src="/icons/letters-open.webp" alt="" /><b>Drop them here</b></div>;

/** What's ready to go, above where they write. */
export function PackTray({ p, more }: { p: Pack; more(): void }) {
  const end = useRef<HTMLUListElement>(null);
  const n = p.pack.length;
  const was = useRef(n);
  useEffect(() => { if (n > was.current && end.current) end.current.scrollTo({ left: end.current.scrollWidth, behavior: "smooth" }); was.current = n; }, [n]);
  if (!n && !p.busy) return null;
  return (
    <div className="pktray">
      <ul ref={end}>
        {p.pack.map((x) => <li key={x.key} className={x.kind}>{x.kind === "photo" ? <img src={x.url} alt="Photo ready to send" /> : <span><FileMark name={x.name} /><small translate="no">{x.name}</small></span>}<button type="button" aria-label="Take it off" onClick={() => p.drop(x.key)}><i><Icon d="M6 6l12 12M18 6L6 18" /></i></button></li>)}
        {p.busy && <li className="pksoon" role="status" aria-label="Opening your photo." />}
        {n > 0 && n < MOST_PACK && <li className="pkmore"><button type="button" aria-label="Add another" onClick={more}><Icon d="M12 5v14M5 12h14" /></button></li>}
      </ul>
      {n > 1 && <small className="pkcount" translate="no">{n}/{MOST_PACK}</small>}
    </div>
  );
}
const TINT: Record<string, string> = { pdf: "#e0382e", docx: "#2f5cff", xlsx: "#1f9a58", pptx: "#e8641c", mp3: "#a04bff", csv: "#1f9a58" };
const FileMark = ({ name }: { name: string }) => { const ext = /\.(\w+)$/.exec(name)?.[1].toLowerCase() ?? "file"; return <i className="pkfile" style={{ background: TINT[ext] ?? "#6a7090" }} translate="no">{ext}</i>; };

/**
 * Sends them all up, a few at a time. What's already gone is remembered by key, so trying again only sends what's missing. Gives back every
 * id in the order they were picked, or why it stopped.
 */
export async function sendPack(pack: Picked[], done: Map<string, string>, hush: boolean, tick: (n: number) => void): Promise<string[] | { bad: string }> {
  const left = pack.filter((p) => !done.has(p.key));
  let bad = "";
  const one = async () => {
    for (let p = left.shift(); p && !bad; p = left.shift()) {
      const up = await sendMedia(p.blob, { ...(p.kind === "photo" ? { w: p.w, h: p.h } : { name: p.name }), ...(hush && { hush }) });
      if (up.ok) { done.set(p.key, up.id); tick(done.size); } else bad ||= up.error === "file" && p.kind === "file" ? "That file isn't what its name says it is, so it can't go up." : WHY[up.error] ?? WHY.unavailable;
    }
  };
  await Promise.all([one(), one(), one()]);
  return bad ? { bad } : pack.map((p) => done.get(p.key)!);
}
/** The same tiles while they're on their way, from the pictures on this phone. */
export const Going = ({ pack, n }: { pack: Picked[]; n: number }) => {
  const pics = pack.filter((p) => p.kind === "photo");
  return <>
    {pics.length > 0 && <Tiles n={pics.length} soft>{pics.slice(0, SHOWN).map((p, i) => <span key={p.key} className="pktile"><img src={p.url} alt="" />{i === SHOWN - 1 && pics.length > SHOWN && <b translate="no">+{pics.length - SHOWN + 1}</b>}</span>)}</Tiles>}
    {pack.filter((p) => p.kind === "file").map((p) => <span key={p.key} className="filecard"><FileMark name={p.name} /><span><b translate="no">{p.name}</b></span></span>)}
    {pack.length > 1 && <span className="pkbar" aria-hidden="true"><i style={{ width: `${(n / pack.length) * 100}%` }} /></span>}
  </>;
};
const SHOWN = 6;
const Tiles = ({ n, soft, children }: { n: number; soft?: boolean; children: ReactNode }) => <span className={`pkgrid${soft ? " pksoft" : ""}`} data-n={Math.min(n, SHOWN)} style={{ "--n": n } as CSSProperties}>{children}</span>;
/** Everything on one message. */
export function Things({ list, name, seed }: { list: Media[]; name: string; seed: number }) {
  const [at, setAt] = useState(-1);
  const pics = list.filter((m) => m.kind === "photo");
  return (
    <>
      {pics.length === 1 && <Pic m={pics[0]} name={name} />}
      {pics.length > 1 && <Tiles n={pics.length}>{pics.slice(0, SHOWN).map((m, i) => <button type="button" key={m.id} className="pktile" aria-label={`${tr("Picture")} ${i + 1} ${tr("of")} ${pics.length}`} onClick={() => setAt(i)}><img src={mediaUrl(m.id, true)} alt="" loading="lazy" />{i === SHOWN - 1 && pics.length > SHOWN && <b translate="no">+{pics.length - SHOWN + 1}</b>}</button>)}</Tiles>}
      {list.filter((m) => m.kind === "video").map((m) => <Clip key={m.id} m={m} name={name} />)}
      {list.filter((m) => m.kind === "file").map((m) => <FileCard key={m.id} m={m} />)}
      {list.filter((m) => m.kind === "voice").map((m) => <Voice key={m.id} url={mediaUrl(m.id)} seconds={m.seconds} seed={seed} />)}
      {at >= 0 && pics[at] && <BigPic m={pics[at]} name={name} close={() => setAt(-1)} turn={pics.length > 1 ? { at, of: pics.length, go: setAt } : undefined} />}
    </>
  );
}
