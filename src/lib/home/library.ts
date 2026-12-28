/**
 * library.md: the squad's own book. Brent writes it at his desk, in plain sections under plain headings, and Tyrone looks
 * things up in it when somebody asks. Nothing's in here to begin with but what's already true and public on the site.
 */
export const MOST_LIBRARY = 60_000;
export const LIBRARY_MD = `# The squad library

## House rules
- Be good to people. Roasting's fine when they're laughing too.
- No hate, threats, stalking, scams or creeps. No second warning for those.
- Be yourself. Don't ride under somebody else's name.
- Only share pictures, words and music that are yours to share. Nothing sexual, and nobody under 18.
- What people share here stays here.
- Moon Squad is for people 18 and over.

## Where to find Brent
- On TikTok he's @fancybannock_. That's where he goes LIVE.
- If something's wrong on the site, or somebody's being bothered, open Help. It goes straight to him.

## LIVE rules

## People and who does what

## Squad history and lore

## Inside jokes

## Words we use
`;
export type Shelf = { head: string; body: string };
const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Every section with something written in it. An empty heading's a reminder for Brent, not news for anybody. */
export function shelves(md: string): Shelf[] {
  return md.replace(/\r/g, "").split(/^## +/m).slice(1).map((s) => { const at = s.indexOf("\n"); return { head: (at < 0 ? s : s.slice(0, at)).trim().slice(0, 100), body: at < 0 ? "" : s.slice(at).trim() }; }).filter((s) => s.head && s.body);
}
const SMALL = new Set("the and for with that this what when where who why how are was were did does you your about from have has had can could would should tell know them they their there here its his her him our out any some all not but one get got just like more than then into over that's what's who's tyrone partner hey please squad moon que los las por para con una uno del como esta este son mas pero les des une est pas pour dans sur avec qui quoi".split(" "));
const words = (s: string) => [...new Set(flat(s).match(/[\p{L}\p{N}]{3,}/gu) ?? [])].filter((x) => !SMALL.has(x));
/** Close enough: "rules" finds "rule", "jokes" finds "joke". */
const stem = (x: string) => (x.length > 4 ? x.replace(/(?:ing|ies|es|s|ed)$/, "") : x);
const RULES = /\b(rules?|allowed|ban(?:ned)?|reglas?|normas?|permit\w*|r[eè]gles?|r[eè]glement|interdit)\b/i;
/** The sections that bear on what's being said, best first. The rules come up in any language, whatever their heading's called. */
export function pull(md: string, said: string, most: number): Shelf[] {
  const ask = words(said).map(stem).filter((x) => x.length > 2);
  if (!ask.length) return [];
  const all = shelves(md).map((s) => {
    const head = words(s.head).map(stem);
    const body = new Set(words(s.body).map(stem));
    return { s, n: ask.reduce((n, a) => n + (head.includes(a) ? 4 : 0) + (body.has(a) ? 1 + Math.min(1, a.length / 12) : 0), 0) + (RULES.test(said) && /\brules?\b/i.test(s.head) ? 6 : 0) };
  }).filter((x) => x.n >= 1).sort((a, b) => b.n - a.n);
  const out: Shelf[] = [];
  let room = most;
  for (const { s } of all) {
    if (room < 200 || out.length === 5) break;
    const body = s.body.length > room ? `${s.body.slice(0, room).replace(/\s+\S*$/, "")} ...` : s.body;
    out.push({ head: s.head, body });
    room -= body.length;
  }
  return out;
}
/** What he's handed. A small library he simply has with him in private; a big one he opens at the right page. */
export function libraryBrief(md: string, said: string, where: "chat" | "fire"): string {
  const all = shelves(md);
  if (!all.length) return "";
  const size = all.reduce((n, s) => n + s.body.length, 0);
  const whole = where === "chat" && size <= 3000;
  const open = whole ? all : pull(md, said, where === "chat" ? 7000 : 2000);
  if (!open.length) return where === "chat" ? `THE SQUAD LIBRARY. Brent keeps a book about the squad. Its pages: ${all.map((s) => s.head).join("; ")}. None of them seem to be about this. If they ask about one, say what page it is and ask them to ask you by its name.` : "";
  return `THE SQUAD LIBRARY, kept by Brent. It's the last word on the squad: its rules, its people, its history and its jokes. If it isn't in here, say you don't have it written down, and never make up lore.\n${open.map((s) => `### ${s.head}\n${s.body}`).join("\n\n")}${whole || open.length === all.length ? "" : `\n\nOther pages: ${all.filter((s) => !open.some((o) => o.head === s.head)).map((s) => s.head).slice(0, 40).join("; ")}.`}`;
}
/** Brent told him to write something down: "Inside jokes | The hot tub is never mentioned to Kat". Goes under that heading, or a new one. */
export function shelve(md: string, said: string): string | null {
  const m = /^\s*([^|\n]{2,80}?)\s*\|\s*([\s\S]{4,560})$/.exec(said);
  if (!m) return null;
  const head = m[1].replace(/^#+\s*/, "").trim();
  const line = `- ${m[2].replace(/\s+/g, " ").replace(/^[-*]\s*/, "").trim()}`;
  const want = flat(line);
  if (flat(md).includes(want)) return null;
  const rows = md.trimEnd().split("\n");
  const at = rows.findIndex((r) => /^## +/.test(r) && flat(r.replace(/^## +/, "").trim()) === flat(head));
  if (at < 0) rows.push("", `## ${head}`, line);
  else {
    let end = rows.findIndex((r, i) => i > at && /^## +/.test(r));
    if (end < 0) end = rows.length;
    while (end > at + 1 && !rows[end - 1].trim()) end -= 1;
    rows.splice(end, 0, line);
  }
  const out = `${rows.join("\n")}\n`;
  return out.length > MOST_LIBRARY ? null : out;
}
export const LIBRARY_NOTE = `THE LIBRARY'S PEN. This is Brent, so he can have you write in the squad library. Only when he asks you to add or remember something for the squad, for everybody, or in the library, finish with a line like this, which nobody sees:
[[library: Inside jokes | The hot tub is never mentioned to Kat]]
The heading, a line, then one plain fact as he told it. Use a heading that's there if one fits. Then say you've written it in. To change or take something out, he does it himself on his desk, in library.md.`;
