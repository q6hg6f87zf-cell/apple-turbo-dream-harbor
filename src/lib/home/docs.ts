import type { Profile } from "./shape";
import { readFire, type Fire } from "./images";
import { readReel, type Reel } from "./films";
import { countryName } from "./places";
import { chart } from "./stars";

/**
 * memory.md: what Tyrone keeps about one person, in plain sentences under plain headings.
 *
 * The one rule that never bends: a line said in private stays private. "Just between us" is always private, and a line
 * anywhere else that ends in "(just us)" is too. Only what's left may ever be brought up in front of other people.
 */
export const PARTS = [
  { id: "basics", head: "## The basics", name: "The basics", about: "From when you joined. It keeps up with what you change under You." },
  { id: "likes", head: "## Likes and dislikes", name: "Likes and dislikes", about: "What you enjoy, and what you'd rather skip." },
  { id: "lore", head: "## Squad lore", name: "Squad lore", about: "Inside jokes, things you've been through with the squad, what you're building." },
  { id: "fire", head: "## Campfire notes", name: "Campfire notes", about: "Things he can bring up in front of everybody." },
  { id: "us", head: "## Just between us", name: "Just between us", about: "Only ever used when it's you and him." },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export type Memo = { text: string; /** Never said in front of anybody else. */ quiet: boolean };
export type Memory = Record<Part, Memo[]>;
const ONLY_US = /\s*\((?:just|only) (?:between )?us\)\s*$/i;
const MARK = " (just us)";
export const MOST_MEMORY = 12_000;
export const MOST_LINE = 240;
const empty = (): Memory => ({ basics: [], likes: [], lore: [], fire: [], us: [] });
// eslint-disable-next-line no-control-regex
export const readDoc = (v: unknown, most: number) => (typeof v === "string" ? [...v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\n{4,}/g, "\n\n\n").trimEnd()].slice(0, most).join("") : "");
const clean = (s: string) => [...s.replace(/\s+/g, " ").replace(/^\s*(?:[-*•]|#+)\s*/, "").replace(/\[\[|\]\]/g, "").trim()].slice(0, MOST_LINE).join("");
/** One line the way it'll be kept, and whether they ended it with "(just us)" themselves. */
export const tidyLine = (s: string) => ({ text: clean(s.replace(ONLY_US, "")), quiet: ONLY_US.test(s) });
const flat = (s: string) => s.replace(ONLY_US, "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Reads a page however it's been edited. Anything under a heading nobody knows is treated as private. */
export function readMemo(md: string): Memory {
  const m = empty();
  let at: Part = "us";
  for (const raw of md.split("\n")) {
    const l = raw.trim();
    if (!l || /^# /.test(l)) continue;
    if (/^#{2,}/.test(l)) { at = PARTS.find((p) => flat(p.head) === flat(l))?.id ?? (flat(l) === flat("## Fine to mention at the campfire") ? "fire" : "us"); continue; }
    const text = clean(l.replace(ONLY_US, ""));
    if (text) m[at].push({ text, quiet: at === "us" || ONLY_US.test(l) });
  }
  return m;
}
export const writeMemo = (m: Memory) => `# My memory\n${PARTS.map((p) => `\n${p.head}\n${m[p.id].map((x) => `- ${x.text}${x.quiet && p.id !== "us" ? MARK : ""}\n`).join("")}`).join("")}`;
export const BLANK_MEMORY = writeMemo(empty());
export const isBlank = (md: string) => PARTS.every((p) => !readMemo(md)[p.id].length);
/** Only what everybody may hear, under its headings. */
export function openHalf(md: string) {
  const m = readMemo(md);
  return PARTS.flatMap((p) => { const open = p.id === "us" ? [] : m[p.id].filter((x) => !x.quiet); return open.length ? [`${p.head}\n${open.map((x) => `- ${x.text}`).join("\n")}`] : []; }).join("\n");
}

/** One thing he wants written down, changed or let go. */
export type Jot = { do: "add"; part: Part; text: string } | { do: "change"; from: string; to: string } | { do: "forget"; text: string };
/** Finds the line somebody means, whole or in part. Nothing vague: a part has to point at exactly one line. */
function seek(m: Memory, said: string): [Part, number] | null {
  const want = flat(said);
  if (want.length < 3) return null;
  const all = PARTS.flatMap((p) => m[p.id].map((x, i): [Part, number, string] => [p.id, i, flat(x.text)])).filter(([p]) => p !== "basics");
  const same = all.find(([, , t]) => t === want);
  if (same) return [same[0], same[1]];
  const some = all.filter(([, , t]) => t.includes(want) || (t.length > 7 && want.includes(t)));
  return some.length === 1 ? [some[0][0], some[0][1]] : null;
}
/**
 * Puts his notes on the page. `where` is where they were said, and it decides who may ever hear them: in private everything
 * is private, unless this person said in so many words that it's fine to share. Returns null when nothing changed.
 */
export function jotAll(md: string, jots: Jot[], where: "chat" | "fire", share = false): string | null {
  const m = readMemo(md);
  let changed = false;
  for (const j of jots) {
    if (j.do === "add") {
      const text = clean(j.text.replace(ONLY_US, ""));
      const part: Part = j.part === "basics" ? "us" : where === "fire" && j.part === "us" ? "fire" : where === "chat" && j.part === "fire" && !share ? "us" : j.part;
      if (text.length < 4 || PARTS.some((p) => m[p.id].some((x) => { const [a, b] = [flat(x.text), flat(text)]; return a === b || (b.length > 7 && a.includes(b)); }))) continue;
      if (writeMemo(m).length + text.length > MOST_MEMORY - 20) break;
      m[part].push({ text, quiet: part === "us" || (where === "chat" && !share) });
      changed = true;
    } else {
      const hit = seek(m, j.do === "change" ? j.from : j.text);
      if (!hit) continue;
      const [part, i] = hit;
      // What's private can't be read, changed or dropped from the campfire, so nobody learns it's there.
      if (where === "fire" && m[part][i].quiet) continue;
      if (j.do === "forget") m[part].splice(i, 1);
      else { const to = clean(j.to.replace(ONLY_US, "")); if (to.length < 4) continue; m[part][i] = { text: to, quiet: m[part][i].quiet }; }
      changed = true;
    }
  }
  return changed ? writeMemo(m) : null;
}
/** Did they say it's fine to pass on? English, Spanish and French. */
export const mayShare = (said: string) => /\b(tell (everybody|everyone|the squad|them all)|(fine|ok|okay|free) to (share|mention|tell)|at the campfire|not a secret|everybody can know|puedes cont[aá]r\w*|cu[eé]ntales?|a todos|en la fogata|tu peux (le )?(dire|raconter)|dis(-| )le [aà] tous|au feu de camp)\b/i.test(said) && !/\b(don'?t|do not|never|no se lo|no le|ne (le )?(dis|raconte))\b/i.test(said);

const KNOWN = ["Goes by ", "Birthday is ", "Lives in ", "On TikTok as ", "Isn't on TikTok", "Also on ", "Plays on ", "Sun sign is ", "Joined the squad on "];
/** Written from what they told him when they joined. It's rewritten when that changes, so it's changed there and not here. */
export const fromDoor = (text: string) => KNOWN.some((k) => text.startsWith(k));
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const NAMES = { snapchat: "Snapchat", instagram: "Instagram", x: "X", youtube: "YouTube", twitch: "Twitch" } as const;
const PLAYS: Record<string, string> = { epic: "Epic", nintendo: "Nintendo", psn: "PlayStation", xbox: "Xbox", steam: "Steam", roblox: "Roblox" };
/** What somebody told Tyrone at the door, as he'd write it down. Anything they don't show on their page is marked private. */
export function basics(p: Profile, joined = ""): Memo[] {
  const shows = (k: string) => (p.show as string[]).includes(k);
  const out: Memo[] = [];
  const say = (text: string, open: boolean) => out.push({ text: clean(text), quiet: !open });
  if (p.callName) say(`Goes by ${p.callName}`, true);
  if (p.birth.month && p.birth.day) say(`Birthday is ${MONTHS[p.birth.month - 1]} ${p.birth.day}`, shows("birthday"));
  if (p.country) say(`Lives in ${[p.region, countryName(p.country)].filter(Boolean).join(", ")}`, shows("region"));
  if (p.city) say(`Lives in or near ${p.city}`, shows("city"));
  if (p.tiktok) say(`On TikTok as @${p.tiktok}`, shows("tiktok")); else if (p.noTiktok) say("Isn't on TikTok", false);
  for (const k of ["snapchat", "instagram", "x", "youtube", "twitch"] as const) if (p[k]) say(`Also on ${NAMES[k]} as ${p[k]}`, shows(k));
  for (const [k, v] of Object.entries(p.games)) if (v) say(`Plays on ${PLAYS[k] ?? k} as ${v}`, shows(k));
  const sun = p.birth.month ? chart(p.birth)?.sun : "";
  if (sun) say(`Sun sign is ${sun}`, shows("stars"));
  if (joined) say(`Joined the squad on ${joined}`, true);
  return out;
}
/** Keeps the basics in step with what they've changed, and leaves everything they added themselves alone. */
export function withBasics(md: string, p: Profile, joined = ""): string {
  const m = readMemo(md);
  const was = m.basics.find((x) => x.text.startsWith("Joined the squad on "));
  const mine = m.basics.filter((x) => !fromDoor(x.text));
  const fresh = basics(p, joined);
  m.basics = [...fresh, ...(was && !joined ? [was] : []), ...mine];
  return writeMemo(m);
}

const KINDS: Record<string, Part> = { remember: "us", us: "us", private: "us", likes: "likes", like: "likes", dislikes: "likes", lore: "lore", campfire: "fire" };
/** His notes to himself come at the end of what he says, and never reach the screen. */
export function splitNotes(all: string): { said: string; notes: Jot[]; /** Goals and notes he's writing down for them. */ acts: { kind: string; text: string }[]; /** Something he wants to draw. */ fire: Fire | null; /** A video he wants to make. */ reel: Reel | null } {
  let fire: Fire | null = null;
  let reel: Reel | null = null;
  const notes: Jot[] = [];
  const acts: { kind: string; text: string }[] = [];
  // Grok sometimes puts the heading's own name on a note instead of the short one.
  const tidied = all.replace(/\[\[\s*(?:(likes (?:and|&) dislikes|dislikes)|(shared lore|squad lore|inside joke)|(basics|memory|just us|just between us|personal|note to self))\s*:/gi, (_, l, o) => (l ? "[[likes:" : o ? "[[lore:" : "[[us:"));
  const said = tidied.replace(/\[\[\s*(remember|us|private|likes?|dislikes|lore|campfire|change|forget|goal|note|done|library|picture|repaint|film|refilm|react)\s*:\s*([^\]]{2,3200})\]\]/gi, (_, k: string, n: string) => {
    const kind = k.toLowerCase();
    const text = n.trim();
    if (kind === "picture" || kind === "repaint") { fire ??= readFire(kind === "picture" ? "new" : "change", text); return ""; }
    if (kind === "film" || kind === "refilm") { const r = readReel(text); if (r) reel ??= { kind: kind === "film" ? "new" : "change", ...r }; return ""; }
    if (text.length > 600) return "";
    if (kind in KINDS) notes.push({ do: "add", part: KINDS[kind], text });
    else if (kind === "forget") notes.push({ do: "forget", text });
    else if (kind === "change") { const [from, to] = text.split(/\s*(?:->|=>|→)\s*/); if (from && to) notes.push({ do: "change", from, to }); }
    else acts.push({ kind, text });
    return "";
  }).replace(/\[\[[^\]]*$/, "").trimEnd();
  return { said, notes: notes.slice(0, 5), acts: acts.slice(0, 3), fire, reel };
}
/** How much of what's arrived so far is safe to show: everything up to where a note might be starting. */
export function safeLength(all: string) {
  const open = all.lastIndexOf("[[");
  const at = open >= 0 && !all.slice(open).includes("]]") ? open : all.endsWith("[") ? all.length - 1 : all.search(/(?:\s*\[\[[^\]]*\]\])+\s*$/);
  return at < 0 ? all.length : all.slice(0, at).trimEnd().length;
}
