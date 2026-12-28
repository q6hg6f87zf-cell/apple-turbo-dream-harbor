/** memory.md: what Tyrone keeps about one person. Two halves, so what's said in private never turns up at the campfire. */
export const OPEN = "## Fine to mention at the campfire";
export const QUIET = "## Just between us";
export const BLANK_MEMORY = `# My memory\n\n${OPEN}\n\n${QUIET}\n`;
export const MOST_MEMORY = 12_000;
// eslint-disable-next-line no-control-regex
export const readDoc = (v: unknown, most: number) => (typeof v === "string" ? [...v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\n{4,}/g, "\n\n\n").trimEnd()].slice(0, most).join("") : "");
/** Only the half everybody may hear. Anything outside a heading they'd recognise is treated as private. */
export function openHalf(md: string) {
  const a = md.indexOf(OPEN);
  if (a < 0) return "";
  const rest = md.slice(a + OPEN.length);
  const b = rest.search(/^#{1,2} /m);
  return (b < 0 ? rest : rest.slice(0, b)).trim();
}
/** Adds a line under one heading, unless it's already in there. Returns null if there's nothing new to add. */
export function jot(md: string, line: string, where: "open" | "quiet"): string | null {
  const said = line.replace(/\s+/g, " ").replace(/^[-*]\s*/, "").trim().slice(0, 240);
  const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (said.length < 4 || flat(md).includes(flat(said)) || md.length + said.length > MOST_MEMORY - 10) return null;
  const head = where === "open" ? OPEN : QUIET;
  const base = md.includes(head) ? md : `${md.trimEnd()}\n\n${head}\n`;
  const at = base.indexOf(head) + head.length;
  const tail = base.slice(at);
  const next = tail.search(/^#{1,2} /m);
  const [mine, after] = next < 0 ? [tail, ""] : [tail.slice(0, next), tail.slice(next)];
  return `${base.slice(0, at)}\n${mine.trim() ? `${mine.trim()}\n` : ""}- ${said}\n${after ? `\n${after}` : ""}`;
}
/** His notes to himself come at the end of what he says, and never reach the screen. */
export function splitNotes(all: string): { said: string; notes: string[]; /** Goals and notes he's writing down for them. */ acts: { kind: string; text: string }[] } {
  const notes: string[] = [];
  const acts: { kind: string; text: string }[] = [];
  const said = all.replace(/\[\[\s*(remember|goal|note|done)\s*:\s*([^\]]{2,600})\]\]/gi, (_, k: string, n: string) => { const kind = k.toLowerCase(); if (kind === "remember") notes.push(n.trim()); else acts.push({ kind, text: n.trim() }); return ""; }).replace(/\[\[[^\]]*$/, "").trimEnd();
  return { said, notes: notes.slice(0, 3), acts: acts.slice(0, 3) };
}
/** How much of what's arrived so far is safe to show: everything up to where a note might be starting. */
export function safeLength(all: string) {
  const open = all.lastIndexOf("[[");
  const at = open >= 0 && !all.slice(open).includes("]]") ? open : all.endsWith("[") ? all.length - 1 : all.search(/\s*\[\[[^\]]*\]\]\s*$/);
  return at < 0 ? all.length : all.slice(0, at).trimEnd().length;
}
