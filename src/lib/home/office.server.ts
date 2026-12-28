import { inflateRawSync } from "node:zlib";

/**
 * Word, Excel and PowerPoint files, down to their words. They're all zips full of XML. Nothing in one is ever run, and one
 * that's been built to blow up when it's opened is turned away.
 */
const MOST_OUT = 30_000_000;
const text = (b: Buffer) => b.toString("utf8");
export function unzip(b: Buffer, want: (name: string) => boolean): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  let end = -1;
  for (let i = b.length - 22; i >= 0 && i > b.length - 66_000; i -= 1) if (b.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error("not a zip");
  const n = b.readUInt16LE(end + 10);
  let at = b.readUInt32LE(end + 16);
  let left = MOST_OUT;
  for (let k = 0; k < n && k < 4000; k += 1) {
    if (at + 46 > b.length || b.readUInt32LE(at) !== 0x02014b50) break;
    const [how, packed, long, more, note, start] = [b.readUInt16LE(at + 10), b.readUInt32LE(at + 20), b.readUInt16LE(at + 28), b.readUInt16LE(at + 30), b.readUInt16LE(at + 32), b.readUInt32LE(at + 42)];
    const name = text(b.subarray(at + 46, at + 46 + long));
    at += 46 + long + more + note;
    if (!want(name) || start + 30 > b.length) continue;
    const from = start + 30 + b.readUInt16LE(start + 26) + b.readUInt16LE(start + 28);
    const body = b.subarray(from, from + packed);
    const raw = how === 0 ? Buffer.from(body) : how === 8 ? inflateRawSync(body, { maxOutputLength: Math.max(1, left) }) : null;
    if (!raw) continue;
    left -= raw.length;
    if (left < 0) throw new Error("too big inside");
    out.set(name, raw);
  }
  return out;
}
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, k: string) => (k[0] === "#" ? String.fromCodePoint(Math.min(0x10ffff, k[1] === "x" || k[1] === "X" ? parseInt(k.slice(2), 16) : Number(k.slice(1))) || 32) : NAMED[k] ?? m));
/** Everything written inside one paragraph, with its tabs and line breaks. */
const words = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}:t(?:\\s[^>]*)?>([^<]*)</${tag}:t>|<${tag}:(tab|br|cr)\\b[^>]*/?>`, "g"))].map((m) => (m[2] ? (m[2] === "tab" ? "\t" : "\n") : plain(m[1]))).join("");

export function docxText(b: Buffer): string {
  const xml = text(unzip(b, (n) => n === "word/document.xml").get("word/document.xml") ?? Buffer.alloc(0));
  const out: string[] = [];
  let row: string[] | null = null;
  let cell: string[] | null = null;
  for (const m of xml.matchAll(/<w:tr\b[^>]*>|<\/w:tr>|<w:tc\b[^>]*>|<\/w:tc>|<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)) {
    const t = m[0];
    if (t.startsWith("<w:tr")) row = [];
    else if (t === "</w:tr>") { if (row?.length) out.push(`| ${row.join(" | ")} |`); row = null; }
    else if (t.startsWith("<w:tc")) cell = [];
    else if (t === "</w:tc>") { row?.push((cell ?? []).join(" ")); cell = null; }
    else {
      const s = words(t, "w").trim();
      if (!s) { if (!cell) out.push(""); continue; }
      if (cell) { cell.push(s.replace(/\s+/g, " ")); continue; }
      const head = /<w:pStyle w:val="(?:Heading|heading|Titre|Ttulo)(\d)"/.exec(t)?.[1] ?? (/<w:pStyle w:val="Title"/.test(t) ? "1" : "");
      out.push(head ? `${"#".repeat(Number(head))} ${s}` : /<w:numPr>/.test(t) ? `- ${s}` : s);
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
export function xlsxText(b: Buffer): string {
  const z = unzip(b, (n) => /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(n));
  const get = (n: string) => text(z.get(n) ?? Buffer.alloc(0));
  const shared = [...get("xl/sharedStrings.xml").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((t) => plain(t[1])).join(""));
  const links = new Map([...get("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map((m) => [/\bId="([^"]+)"/.exec(m[0])?.[1] ?? "", (/\bTarget="([^"]+)"/.exec(m[0])?.[1] ?? "").replace(/^\/?(xl\/)?/, "xl/")]));
  const col = (r: string) => [...(/^[A-Z]+/.exec(r)?.[0] ?? "A")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const quote = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return [...get("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)].slice(0, 30).map((m) => {
    const xml = get(links.get(/\br:id="([^"]+)"/.exec(m[0])?.[1] ?? "") ?? "");
    const rows = [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].slice(0, 20_000).map((r) => {
      const line: string[] = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const i = Math.min(400, col(/\br="([A-Z]+\d+)"/.exec(c[1])?.[1] ?? "A1"));
        const v = /<v>([^<]*)<\/v>/.exec(c[2] ?? "")?.[1] ?? "";
        const said = /\bt="s"/.test(c[1]) ? shared[Number(v)] ?? "" : /\bt="inlineStr"/.test(c[1]) ? [...(c[2] ?? "").matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((t) => plain(t[1])).join("") : plain(v);
        while (line.length < i) line.push("");
        line[i] = quote(said);
      }
      return line.join(",");
    });
    return `## ${plain(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? "Sheet")}\n${rows.join("\n")}`;
  }).join("\n\n").trim();
}
export function pptxText(b: Buffer): string {
  const z = unzip(b, (n) => /^ppt\/(slides|notesSlides)\/[a-zA-Z]+\d+\.xml$/.test(n));
  const num = (n: string) => Number(/(\d+)\.xml$/.exec(n)?.[1] ?? 0);
  const read = (xml: string) => [...xml.matchAll(/<a:p(?:\s[^>]*)?>[\s\S]*?<\/a:p>/g)].map((p) => words(p[0], "a").trim()).filter(Boolean);
  return [...z.keys()].filter((n) => n.startsWith("ppt/slides/")).sort((a, c) => num(a) - num(c)).map((n) => {
    const notes = z.get(`ppt/notesSlides/notesSlide${num(n)}.xml`);
    const said = notes ? read(text(notes)).filter((l) => !/^\d+$/.test(l)) : [];
    return `## Slide ${num(n)}\n${read(text(z.get(n)!)).join("\n")}${said.length ? `\nNotes: ${said.join(" ")}` : ""}`;
  }).join("\n\n").trim();
}
