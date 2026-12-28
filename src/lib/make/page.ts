/**
 * Documents Tyrone writes. They live inside what he says, between two marker lines, so they're kept with the conversation
 * and can be saved again any time, as any kind of file. This reads them; the files next to it build them.
 */
export const DOC_KINDS = ["pdf", "word", "excel", "text"] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export type Doc = { kind: DocKind; title: string; body: string; /** False while he's still writing. */ done: boolean };
const OPEN = /^\s*::doc\s+(pdf|word|excel|text)\s+(.{1,120}?)::\s*$/i;
const SHUT = /^\s*::end::\s*$/i;
/** What he said, in order: words, and the documents in among them. */
export function pieces(text: string): (string | Doc)[] {
  const out: (string | Doc)[] = [];
  let words: string[] = [];
  let doc: Doc | null = null;
  const flush = () => { const s = words.join("\n").trim(); if (s) out.push(s); words = []; };
  for (const l of text.split("\n")) {
    if (doc) { if (SHUT.test(l)) { doc.body = doc.body.trim(); doc.done = true; doc = null; } else doc.body += `${l}\n`; continue; }
    const m = OPEN.exec(l);
    if (m) { flush(); doc = { kind: m[1].toLowerCase() as DocKind, title: m[2].trim(), body: "", done: false }; out.push(doc); } else words.push(l);
  }
  // A marker that's still arriving isn't something to show anybody.
  if (/^\s*::[^\n]*$/.test(words[words.length - 1] ?? "") && !/^\s*::\s*(gif|picture|film|paper|file)\b/i.test(words[words.length - 1])) words.pop();
  flush();
  return out;
}
export const hasDoc = (text: string) => text.split("\n").some((l) => OPEN.test(l));

/** A stretch of words that all look the same. */
export type Run = { t: string; b?: boolean; i?: boolean; code?: boolean; href?: string };
export type Block =
  | { k: "h"; n: 1 | 2 | 3; r: Run[] } | { k: "p"; r: Run[] } | { k: "quote"; r: Run[] } | { k: "code"; t: string } | { k: "hr" } | { k: "break" }
  | { k: "li"; depth: number; /** "1." and so on, or nothing for a dot. */ n?: number; /** A box, ticked or not. */ tick?: boolean; r: Run[] }
  | { k: "table"; rows: Run[][][]; align: ("l" | "c" | "r")[] };
const SAFE = /^(https?:\/\/|mailto:)[^\s<>"]+$/i;
export function runs(s: string): Run[] {
  const out: Run[] = [];
  const put = (t: string, x: Omit<Run, "t"> = {}) => { if (!t) return; const last = out[out.length - 1]; if (last && last.b === x.b && last.i === x.i && last.code === x.code && last.href === x.href) last.t += t; else out.push({ t, ...x }); };
  const walk = (t: string, x: Omit<Run, "t">) => {
    const re = /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*\*([^*]+)\*\*\*|\*\*([\s\S]+?)\*\*|__([^_]+)__|(?<![\w*])\*([^*\s](?:[^*]*[^*\s])?)\*(?![\w*])|(?<![\w_])_([^_\s](?:[^_]*[^_\s])?)_(?![\w_])/g;
    let at = 0;
    for (const m of t.matchAll(re)) {
      put(t.slice(at, m.index), x);
      at = m.index + m[0].length;
      if (m[1]) put(m[1], { ...x, code: true });
      else if (m[2]) { if (SAFE.test(m[3])) walk(m[2], { ...x, href: m[3] }); else walk(m[2], x); }
      else if (m[4]) walk(m[4], { ...x, b: true, i: true });
      else if (m[5] || m[6]) walk(m[5] || m[6], { ...x, b: true });
      else walk(m[7] || m[8], { ...x, i: true });
    }
    put(t.slice(at), x);
  };
  walk(s.replace(/<br\s*\/?>/gi, "\n").replace(/\\([*_`#|[\]])/g, "$1"), {});
  return out;
}
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim());
export function blocks(md: string): Block[] {
  const out: Block[] = [];
  const L = md.replace(/\r\n?/g, "\n").split("\n");
  let para: string[] = [];
  const flush = () => { if (para.length) out.push({ k: "p", r: runs(para.join("\n")) }); para = []; };
  for (let i = 0; i < L.length; i += 1) {
    const l = L[i];
    const t = l.trim();
    if (/^```/.test(t)) { flush(); const from = i + 1; while (i + 1 < L.length && !/^\s*```/.test(L[i + 1])) i += 1; out.push({ k: "code", t: L.slice(from, i + 1).join("\n") }); i += 1; continue; }
    if (!t) { flush(); continue; }
    const h = /^(#{1,6})\s+(.+?)\s*#*$/.exec(t);
    if (h) { flush(); out.push({ k: "h", n: Math.min(3, h[1].length) as 1 | 2 | 3, r: runs(h[2]) }); continue; }
    if (/^(\\pagebreak|<!--\s*pagebreak\s*-->|={5,}|\[page break\])$/i.test(t)) { flush(); out.push({ k: "break" }); continue; }
    if (/^([-*_])(\s*\1){2,}$/.test(t)) { flush(); out.push({ k: "hr" }); continue; }
    if (/\|/.test(t) && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[i + 1] ?? "")) {
      flush();
      const head = cells(t);
      const align = cells(L[i + 1]).map((c) => (/^:-+:$/.test(c) ? "c" : /-:$/.test(c) ? "r" : "l") as "l" | "c" | "r");
      const rows = [head];
      i += 1;
      while (i + 1 < L.length && /\|/.test(L[i + 1]) && L[i + 1].trim()) { i += 1; rows.push(cells(L[i])); }
      out.push({ k: "table", align: head.map((_, c) => align[c] ?? "l"), rows: rows.map((r) => head.map((_, c) => runs((r[c] ?? "").replace(/\\\|/g, "|")))) });
      continue;
    }
    if (/^>/.test(t)) { flush(); const q = [t.replace(/^>\s?/, "")]; while (/^\s*>/.test(L[i + 1] ?? "")) { i += 1; q.push(L[i].trim().replace(/^>\s?/, "")); } out.push({ k: "quote", r: runs(q.join("\n")) }); continue; }
    const li = /^(\s*)(?:([-*•+])|(\d{1,3})[.)])\s+(?:\[([ xX])\]\s+)?(.+)$/.exec(l);
    if (li) { flush(); out.push({ k: "li", depth: Math.min(3, Math.floor(li[1].replace(/\t/g, "  ").length / 2)), ...(li[3] && { n: Number(li[3]) }), ...(li[4] !== undefined && { tick: li[4] !== " " }), r: runs(li[5]) }); continue; }
    if (/^[☐☑☒]\s+/.test(t)) { flush(); out.push({ k: "li", depth: 0, tick: t[0] !== "☐", r: runs(t.replace(/^.\s+/, "")) }); continue; }
    // A line straight after a list item belongs to it.
    const last = out[out.length - 1];
    if (!para.length && last?.k === "li" && /^\s{2,}/.test(l)) { last.r = [...last.r, { t: "\n" }, ...runs(t)]; continue; }
    para.push(t);
  }
  flush();
  return out;
}
/** Leaves off a first heading that only says the title over again. */
export function bodyOf(d: Pick<Doc, "title" | "body">): Block[] {
  const all = blocks(d.body);
  const same = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return all[0]?.k === "h" && same(all[0].r.map((r) => r.t).join("")) === same(d.title) ? all.slice(1) : all;
}
export const said = (r: Run[]) => r.map((x) => x.t).join("");
/** A name any phone or computer will take. */
export const safeName = (title: string) => title.normalize("NFC").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 70) || "From Tyrone";
/** The words with the markers taken out, for copying and for titles. */
export const unmarkedDocs = (text: string) => pieces(text).map((p) => (typeof p === "string" ? p : `${p.title}\n\n${p.body}`)).join("\n\n");
/** An older document, down to its opening, so a long chat doesn't carry every one of them whole. */
export const shortDocs = (text: string, most = 900) => (hasDoc(text) ? pieces(text).map((p) => (typeof p === "string" ? p : `::doc ${p.kind} ${p.title}::\n${p.body.length > most ? `${p.body.slice(0, most)}\n(the rest is further up)` : p.body}\n::end::`)).join("\n") : text);
/** For his ears. */
export const DOC_NOTE = `DOCUMENTS. You can make files they can save: a PDF, a Word file, an Excel spreadsheet or plain text. When they ask for a document, a file, or something to print, hand in, sign, send or keep, say one short line first, then write the whole thing between two marker lines, each on its own line, like this:
::doc pdf Winter Truck Checklist::
## Before you leave
- [ ] Tires at 35 psi
::end::
- The kind is pdf, word, excel or text. If they don't say: pdf for something to read or print, word for something they'll keep changing, excel for numbers, lists and schedules. The words after it are the title, and the file's name.
- Inside, write plain markdown: "## " headings, "- " lists, "1. " steps, "- [ ] " boxes to tick, **bold**, "> " quotes, [words](https://link), tables with | and a |---| row under the top one, and ===== alone on a line to start a new page. The title's put at the top for you, so don't repeat it.
- An excel file is tables, each under a "## " heading that names its sheet, with the column names in the first row. Leave numbers bare (1250.50, $40, 12%), write dates like 2026-12-28, and use real formulas with cell addresses, counting the column names as row 1: =SUM(B2:B9). Formulas can't reach other sheets.
- Write the finished thing, every section, ready to use as it is. No "add your details here" unless it's a form. It's their document, so keep your cowboy voice out of it unless they want it in there.
- Up to about 6,000 words, and one document for each thing they ask for. To change one, write the whole of it again with the change made. It can't hold pictures.
- It shows up as a card they can read, save as PDF, Word, Excel or text, or share at the campfire. Never paste the same thing outside the markers, and say no more than a line after ::end::. Never use the markers for an ordinary answer.`;
