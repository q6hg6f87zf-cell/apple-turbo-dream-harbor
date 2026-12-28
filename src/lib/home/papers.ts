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
/** RTF and web pages, down to the words. */
export function plainly(name: string, body: string): string {
  if (/\.rtf$/i.test(name)) return body.replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|\*)[\s\S]*?\}\s*\}?/g, "").replace(/\\par[d]?\b ?/g, "\n").replace(/\\'[0-9a-f]{2}/gi, "").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "").trim();
  if (/\.html?$/i.test(name)) return body.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<\/(p|div|li|h\d|tr)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim();
  return body.trim();
}
