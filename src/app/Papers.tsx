import { useEffect, useState, type ReactNode } from "react";
import { answered } from "../lib/make/sums";
import { bodyOf, runs, safeName, said, type Block, type Doc, type DocKind, type Run } from "../lib/make/page";
import { fire, sendMedia } from "./api";
import { Icon, Sheet } from "./bits";
import { giveFile } from "./framing";

/** Documents Tyrone wrote. They're built right here, out of the words in the chat, so there's nothing to download and nothing to run out. */
const KIND: Record<DocKind, { name: string; ext: string; tint: string }> = {
  pdf: { name: "PDF", ext: "pdf", tint: "#e0382e" },
  word: { name: "Word", ext: "docx", tint: "#2f5cff" },
  excel: { name: "Excel", ext: "xlsx", tint: "#1f9a58" },
  text: { name: "Text", ext: "txt", tint: "#6a7090" },
};
const lang = () => document.documentElement.lang || "en";
const FACES = [["body", "nationalpark"], ["bold", "nationalpark-bold"], ["title", "boldonse"]] as const;
/** The file itself. `lost` counts letters the PDF couldn't write. */
export async function build(d: Doc, kind: DocKind): Promise<{ file: File; lost: number }> {
  const name = `${safeName(d.title)}.${KIND[kind].ext}`;
  if (kind === "pdf") {
    const [{ pdf, PDF }, { readFace }] = await Promise.all([import("../lib/make/pdf"), import("../lib/make/face")]);
    const [body, bold, title] = await Promise.all(FACES.map(async ([, f]) => readFace(new Uint8Array(await (await fetch(`/fonts/${f}.woff`)).arrayBuffer()), f)));
    const r = await pdf(d, { body, bold, title }, lang());
    return { file: new File([r.file], name, { type: PDF }), lost: r.lost };
  }
  if (kind === "word") { const { word, WORD } = await import("../lib/make/word"); return { file: new File([word(d)], name, { type: WORD }), lost: 0 }; }
  if (kind === "excel") { const { excel, EXCEL } = await import("../lib/make/excel"); return { file: new File([excel(d)], name, { type: EXCEL }), lost: 0 }; }
  return { file: new File([`${d.title}\n\n${d.body}\n`], name, { type: "text/plain" }), lost: 0 };
}

const Bits = ({ r }: { r: Run[] }) => <>{r.map((x, i) => { let n: ReactNode = x.t.split("\n").map((t, k) => <span key={k}>{k > 0 && <br />}{t}</span>); if (x.code) n = <code>{n}</code>; if (x.i) n = <em>{n}</em>; if (x.b) n = <strong>{n}</strong>; if (x.href) n = <a href={x.href} target="_blank" rel="noopener noreferrer">{n}</a>; return <span key={i}>{n}</span>; })}</>;
function Piece({ b }: { b: Block }) {
  switch (b.k) {
    case "h": return b.n === 1 ? <h3><Bits r={b.r} /></h3> : b.n === 2 ? <h4><Bits r={b.r} /></h4> : <h5><Bits r={b.r} /></h5>;
    case "p": return <p><Bits r={b.r} /></p>;
    case "quote": return <blockquote><Bits r={b.r} /></blockquote>;
    case "code": return <pre>{b.t}</pre>;
    case "hr": return <hr />;
    case "break": return <hr className="pageend" />;
    case "li": return <div className="docli" style={{ "--d": b.depth } as Record<string, number>}><i>{b.tick !== undefined ? <u className={b.tick ? "on" : undefined} /> : b.n !== undefined ? `${b.n}.` : "\u2022"}</i><span><Bits r={b.r} /></span></div>;
    case "table": return <div className="doctable"><table><thead><tr>{b.rows[0].map((c, i) => <th key={i} className="short" style={{ textAlign: ALIGN[b.align[i]] }}><Bits r={c} /></th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, k) => <tr key={k}>{r.map((c, i) => <td key={i} className={said(c).length < 13 ? "short" : undefined} style={{ textAlign: ALIGN[b.align[i]] }}><Bits r={c} /></td>)}</tr>)}</tbody></table></div>;
  }
}
/** A spreadsheet's sums, shown as their answers. */
const summed = (b: Block): Block => { if (b.k !== "table") return b; const was = b.rows.map((r) => r.map(said)); const now = answered(was); return { ...b, rows: b.rows.map((r, y) => r.map((c, x) => (now[y][x] === was[y][x] ? c : runs(now[y][x])))) }; };
const ALIGN = { l: "left", c: "center", r: "right" } as const;
/** The first of it, or the newest while he's writing, with the markings taken off. A spreadsheet's sums are shown worked out. */
function glance(d: Doc, late: boolean): string {
  if (d.kind === "excel" && !late) { const t = bodyOf(d).map(summed).find((b) => b.k === "table"); if (t?.k === "table") return t.rows.slice(0, 5).map((r) => r.map(said).join("  ")).join("\n"); }
  return d.body.slice(late ? -260 : 0).replace(/^\s*[-*•]\s+(\[[ xX]\]\s*)?/gm, "").replace(/[#*|>`]|:?-{3,}:?/g, " ").slice(0, 260);
}
const words = (d: Doc) => d.body.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

export function DocCard({ d, writing, grew }: { d: Doc; /** He's still at it. */ writing: boolean; /** The card got taller. */ grew?(): void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  useEffect(() => { if (more || note) grew?.(); }, [more, note]); // eslint-disable-line react-hooks/exhaustive-deps
  const k = KIND[d.kind];
  const late = !d.done && writing;
  const save = async (kind: DocKind) => {
    setBusy(kind);
    setNote("");
    try {
      const { file, lost } = await build(d, kind);
      await giveFile(file, file.name);
      if (lost) setNote("A few letters in this one aren't in the PDF's typeface. The Word file has them all.");
    } catch (e) { console.error("[doc]", e); setNote("That didn't save. Try again."); }
    setBusy("");
  };
  const share = async () => {
    setBusy("share");
    setNote("");
    const r = await build(d, d.kind).then(async ({ file }) => { const up = await sendMedia(file, { name: file.name }); return up.ok ? fire({ do: "say", text: "", to: null, media: up.id }) : up; }).catch(() => null);
    setNote(r?.ok ? "It's up at the campfire." : "That didn't send. Try again.");
    setBusy("");
  };
  const others = (["pdf", "word", "excel", "text"] as const).filter((x) => x !== d.kind && (x !== "excel" || /\|\s*:?-{2,}/.test(d.body)));
  return (
    <div className="doccard">
      <button className="docface" disabled={late} onClick={() => setOpen(true)}>
        <i style={{ background: k.tint }} translate="no">{k.name}</i>
        <span><b translate="no">{d.title}</b><small role={late ? "status" : undefined}>{late ? <><span>Writing it</span>. <span translate="no">{words(d)}</span> <span>words so far</span></> : <><span translate="no">{words(d)}</span> <span>words</span>. <span>Tap to read</span></>}</small></span>
        <em aria-hidden="true" translate="no">{glance(d, late)}</em>
      </button>
      {!late && (
        <div className="docbar">
          <button className="b pri" disabled={busy !== ""} onClick={() => void save(d.kind)}><Icon d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />{busy === d.kind ? "Making it" : { pdf: "Save PDF", word: "Save Word file", excel: "Save spreadsheet", text: "Save text file" }[d.kind]}</button>
          <button className="b sec" disabled={busy !== ""} aria-expanded={more} onClick={() => setMore(!more)}>More</button>
          {more && <div>{others.map((x) => <button key={x} disabled={busy !== ""} onClick={() => void save(x)}>{busy === x ? "Making it" : { pdf: "Save as PDF", word: "Save as Word", excel: "Save as Excel", text: "Save as text" }[x]}</button>)}<button onClick={() => void navigator.clipboard?.writeText(`${d.title}\n\n${d.body}`).then(() => setNote("Copied"))}>Copy the words</button><button disabled={busy !== ""} onClick={() => void share()}>{busy === "share" ? "Sending" : "Share at the campfire"}</button></div>}
        </div>
      )}
      {!late && !d.done && <p className="fine">It ran long, so the end's missing. Ask me to finish it in a second document.</p>}
      {note && <p className="fine" role="status">{note}</p>}
      {open && <Sheet title={k.name} className="docsheet" close={() => setOpen(false)}><article translate="no" lang=""><h2>{d.title}</h2>{(d.kind === "excel" ? bodyOf(d).map(summed) : bodyOf(d)).map((b, i) => <Piece key={i} b={b} />)}</article><button className="b pri wide-b" disabled={busy !== ""} onClick={() => void save(d.kind)}>{busy ? "Making it" : { pdf: "Save PDF", word: "Save Word file", excel: "Save spreadsheet", text: "Save text file" }[d.kind]}</button></Sheet>}
    </div>
  );
}
