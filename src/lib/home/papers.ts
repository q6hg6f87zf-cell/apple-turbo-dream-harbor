/**
 * A file somebody hands Tyrone in private: notes, a list, a script. It travels inside the message, after a line that says
 * what it's called, so it's kept with the conversation and there's nothing extra to store.
 */
export const MOST_SAID = 8000;
export const MOST_PAPER = 24_000;
/** Kinds that are only words underneath. */
export const PAPERS = [".txt", ".md", ".csv", ".json", ".log", ".srt", ".vtt", ".rtf", ".html", ".xml", ".yml", ".yaml"];
const nameOf = (n: string) => [...n.replace(/[\u0000-\u001f\u007f:\n]+/g, " ").replace(/\s+/g, " ").trim()].slice(-70).join("") || "notes.txt"; // eslint-disable-line no-control-regex
export const fileLine = (name: string, body: string) => `::file ${nameOf(name)}::\n${body}`;
export function pullFile(text: string): { said: string; file: { name: string; body: string } | null } {
  const m = /(?:^|\n)::file ([^\n]{1,80}?)::\n([\s\S]*)$/.exec(text);
  return m ? { said: text.slice(0, m.index).trim(), file: { name: nameOf(m[1]), body: m[2] } } : { said: text, file: null };
}
/** Both halves cut to what fits, the words and the file each on their own. */
export function fitPaper(text: string): string {
  const { said, file } = pullFile(text);
  const cut = (s: string, n: number) => (s.length > n ? [...s].slice(0, n).join("") : s);
  return file ? `${cut(said, MOST_SAID)}\n${fileLine(file.name, cut(file.body, MOST_PAPER))}`.trim() : cut(said, MOST_SAID);
}

// ---- the ones Grok has to open ----
/** PDFs go to xAI as they are. The Office kinds are unpacked to words on the way, because Grok can't open those by himself. */
export const OPENED = [".pdf", ".docx", ".xlsx", ".pptx"];
export const MOST_FILE_MB = 20;
export const PAPERS_AT_ONCE = 3;
export const PAPERS_A_DAY = 10;
/** One piece of a big file on its way up. Vercel won't take more than about 4 MB at a time. */
export const PIECE = 3_000_000;
export type Paper = { id: string; name: string };
const PAPER = /^::paper ([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}) ([^\n]{1,120}?)::$/;
/** How a file sits in a conversation: a line each, after the words. */
export const paperLines = (said: string, l: Paper[]) => [said, ...l.map((p) => `::paper ${p.id} ${nameOf(p.name)}::`)].filter(Boolean).join("\n");
export function pullPapers(text: string): { said: string; papers: Paper[] } {
  const papers: Paper[] = [];
  const said = text.split("\n").filter((l) => { const m = PAPER.exec(l); if (m) papers.push({ id: m[1], name: m[2] }); return !m; }).join("\n").trim();
  return { said, papers };
}
/** The same words for when no file's on the table: he knows what it was called, and that it isn't open. */
export function unopened(text: string): string {
  const { said, papers } = pullPapers(text);
  return papers.length ? [said, ...papers.map((p) => `(They handed you ${p.name} back then. It isn't open in front of you now: if you need it, ask them to send it again.)`)].filter(Boolean).join("\n") : text;
}
export const isOpened = (name: string) => OPENED.some((x) => name.toLowerCase().endsWith(x));
/** RTF and web pages, down to the words. */
export function plainly(name: string, body: string): string {
  if (/\.rtf$/i.test(name)) return body.replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|\*)[\s\S]*?\}\s*\}?/g, "").replace(/\\par[d]?\b ?/g, "\n").replace(/\\'[0-9a-f]{2}/gi, "").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "").trim();
  if (/\.html?$/i.test(name)) return body.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<\/(p|div|li|h\d|tr)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim();
  return body.trim();
}
