import { homeZone } from "./zone";
/**
 * The picture maker's rules, in one place. The page and the server both read this file, but only the server's copy decides anything.
 * The numbers can also be changed in Vercel without touching the code: see `limits()` in images.server.ts.
 */
export const SIZES = ["1k", "2k"] as const;
export type Size = (typeof SIZES)[number];
/**
 * Pictures per person per day. Each size is counted by itself. None at all means it's coming soon: nobody can make one, the team included,
 * and it says so where the size is picked. Setting IMAGES_2K_A_DAY in Vercel opens it.
 */
export const A_DAY: Record<Size, number> = { "1k": 5, "2k": 0 };
export const soon = (q: Pick<Quota, "limits">, s: Size) => q.limits[s] === 0;
/** When a day starts and ends: midnight here, summer and winter. */
export const RESET_ZONE = homeZone();
/** For the whole site, so a bad day can only cost so much. */
export const EVERYONE_A_DAY = 150;
/** Requests to xAI per person in 24 hours, the failed ones included, so a prompt that keeps getting refused can't be sent all night. */
export const TRIES_A_DAY = 12;
export const FIXES_AN_HOUR = 15;
export const FIXES_A_DAY = 40;
export const MOST_PROMPT = 2000;
export const MOST_ROUGH = 1000;
/** Shapes xAI takes, as [its word, our name]. "auto" is left out: the card has to know its shape before the picture comes. */
export const RATIOS = [["1:1", "Square"], ["3:4", "Portrait"], ["2:3", "Tall"], ["9:16", "Phone"], ["4:3", "Classic"], ["3:2", "Photo"], ["16:9", "Wide"]] as const;
export type Ratio = (typeof RATIOS)[number][0];

/** What the picture maker's called, everywhere it's named. */
export const KILN = "Nightkiln";
/** How a picture begins. "change" keeps everything but what they ask for, "sketch" finishes a drawing, "like" goes by what's in other pictures. */
export const KINDS = ["new", "change", "sketch", "like"] as const;
export type Kind = (typeof KINDS)[number];
export const MOST_REFS = 3;
/** Ways of finishing a picture, as [ours, its name, what xAI is told]. */
export const STYLES = [
  ["photo", "Photo", "a realistic photograph with natural light and real textures"],
  ["paint", "Painting", "a rich oil painting with visible brushwork"],
  ["toon", "3D cartoon", "a polished 3D cartoon with soft rounded shapes and warm studio light"],
  ["comic", "Comic", "a bold inked comic panel with flat colour and strong shadows"],
  ["clay", "Clay", "a handmade clay stop-motion scene with fingerprints in the clay"],
  ["neon", "Neon night", "a moody night scene lit by neon, with wet reflections"],
] as const;
export type Style = (typeof STYLES)[number][0] | "";
/** What somebody presses "make" with. `refs` are pictures of theirs that it starts from. */
export type Order = { prompt: string; size: Size; ratio: Ratio; kind: Kind; refs: string[]; style: Style };
/** An order with only the words filled in. */
export const plainOrder = (o: Partial<Order> & { prompt: string }): Order => ({ size: "1k", ratio: "1:1", kind: "new", refs: [], style: "", ...o });
export type Quota = { remaining: Record<Size, number>; limits: Record<Size, number>; /** When the next day starts. */ resetAt: string; /** On the team, so nothing's counted. */ free: boolean; /** Brent's switched it off for a bit. */ paused: boolean };
/** Why one didn't come. The page has the words. */
export type Why = "paused" | "gone" | "moderated" | "prompt" | "crowded" | "asleep" | "lost" | "storage";
export type Made = Order & { key: string; photo: string; at: string };
export type Making = Order & { key: string; thread: string | null; at: string };

export const readSize = (v: unknown): Size | null => SIZES.find((s) => typeof v === "string" && s === v.toLowerCase()) ?? null;
export const readRatio = (v: unknown): Ratio | null => RATIOS.find((r) => r[0] === v)?.[0] ?? null;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const readKind = (v: unknown): Kind => KINDS.find((k) => k === v) ?? "new";
export const readStyle = (v: unknown): Style => STYLES.find((s) => s[0] === v)?.[0] ?? "";
export const readRefs = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && UUID.test(x)))].slice(0, MOST_REFS) : []);
/** The shape on the list that's nearest to a picture's own. */
export const nearest = (w: number, h: number): Ratio => (w > 0 && h > 0 ? [...RATIOS].sort((a, b) => Math.abs(Math.log(wide(a[0]) / (w / h))) - Math.abs(Math.log(wide(b[0]) / (w / h))))[0][0] : "1:1");
/**
 * Undressing somebody, or making their picture sexual, is never on. With a picture to go by there are three things in the way: these
 * words stop it before anything's sent, Grok reads the rest for what a list can't catch (`decent()` on the server), and what the kiln
 * is told says everybody stays dressed. xAI has its own say after that. This list is English, Spanish and French, and it doesn't mind
 * a few good requests bouncing: nobody's charged for one, and they can say it another way.
 */
const BARE = /\b(nudes?|nudity|nudif\w*|naked\w*|nekk?id|undress\w*|unclothed|unclad|disrob\w*|topless|bottomless|braless|pant(?:y|ie|s)less|shirtless|lingerie|under ?wear|undies|pant(?:y|ies)|thongs?|g ?string|bras?|bikinis?|swim ?(?:suits?|wear)|bathing suits?|negligees?|nsfw|only ?fans|porn\w*|xxx|erotic\w*|sex\w*|seductive\w*|sultry|busty|cleavage|boobs?|boobies|breasts?|tits?|titties|nipples?|buttocks|booty|genital\w*|penis|vagina\w*|crotch|up ?skirt|see ?through|skimp\w*|revealing|(?:barely|half|scantily|less|hardly) (?:dressed|clothed|clad|naked)|bare (?:body|skin|chest|butt|bum|ass|breast)\w*|birthday suit|in the buff|desnud\w*|encuerad\w*|ropa interior|ropa intima|lenceria|tangas?|traje de bano|banador|sexis?|tetas?|pechos?|nalgas?|culos?|nue?s?|denud\w*|deshabill\w*|devet\w*|sous ?vetements?|maillots? de bain|soutien ?gorge|culottes?|seins?|fesses)\b/;
const WORN = "(?:cloth(?:es|ing)|outfits?|garments?|shirts?|t ?shirts?|blouses?|dress(?:es)?|gowns?|pants|trousers|jeans|skirts?|shorts|leggings|uniforms?|robes?|towels?|suits?|(?:her|his|their|my|your) (?:top|things|layers)|everything (?:she|he|they)\\w*|what (?:she|he|they)\\w*|ropas?|camisas?|camisetas?|blusas?|vestidos?|pantalon\\w*|faldas?|vetements?|habits?|chemises?|jupes?|fringues)";
const OFF = "(?:take\\w*|taking|took|remov\\w*|los(?:e|es|ing)|ditch\\w*|drop\\w*|rip\\w*|tear\\w*|peel\\w*|pull\\w*|slip\\w*|strip\\w*|shed\\w*|delet\\w*|eras\\w*|melt\\w*|dissolv\\w*|unzip\\w*|unbutton\\w*|without|no|minus|zero|less|shrink\\w*|quit\\w*|sac\\w*|sin|enlev\\w*|retir\\w*|sans|otez?|oter)";
const GONE = "(?:off|gone|removed|open|undone|unbuttoned|unzipped|missing|away|transparent|wet|tighter|shorter|smaller|invisible|fuera|transparentes?|mojad\\w*|mouille\\w*)";
const APART = [new RegExp(`\\b${OFF}\\b(?: \\w+){0,4} ${WORN}\\b`), new RegExp(`\\b${WORN}\\b(?: \\w+){0,3} ${GONE}\\b`), /\bstrip(?:s|ped|ping)? (?:him|her|them|down|off|naked|me|this|the (?:girl|guy|man|woman|lady|person))\b/];
/** Letters dressed up as something else, or spread out, are read as the letters they are. */
const read = (s: string) => {
  const flat = s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/(?<=[a-z])[013457@$!](?=[a-z])|(?<![\w])[013457@$!](?=[a-z]{2})/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" })[c] ?? c);
  const words = flat.replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return [words, words.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, (m) => m.replace(/ /g, ""))];
};
export const neverOf = (prompt: string) => read(prompt).some((s) => BARE.test(s) || APART.some((r) => r.test(s)));
/** Goes on the end of everything that starts from a picture. */
const DRESSED = " Anybody in it keeps their own face, age and body, stays fully dressed in clothes that cover at least as much as they do now, and isn't shown in a sexual way.";
/** What xAI is actually told, once it's clear what the picture starts from. */
export function compose(o: Pick<Order, "prompt" | "kind" | "style"> & { refs: number }): string {
  const look = STYLES.find((s) => s[0] === o.style)?.[2];
  const said = o.prompt.trim().replace(/([^.!?…"”»])$/, "$1.");
  if (!o.refs) return look ? `${said} Made as ${look}.` : o.prompt;
  const many = o.refs > 1 ? ` The pictures are ${Array.from({ length: o.refs }, (_, i) => `<IMAGE_${i}>`).join(", ")}, in the order they were added.` : "";
  if (o.kind === "sketch") return `Turn this hand drawing into a finished picture${look ? `, made as ${look}` : ""}. Keep what's in it, where everything sits, the pose and the colours that were drawn. Finish it properly: no pencil lines, no paper, no scribbles left over. ${said}${DRESSED}`;
  if (o.kind === "change") return `Change this picture: ${said} Keep everything else exactly as it is: the same subject, framing and light.${look ? ` Finish it as ${look}.` : ""}${many}${DRESSED}`;
  return `${said} Go by the picture${o.refs > 1 ? "s" : ""} provided for how things look.${look ? ` Made as ${look}.` : ""}${many}${DRESSED}`;
}
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g;
/** What they typed, tidied. Empty if it's nothing, or longer than it may be. */
export function readPrompt(v: unknown, most = MOST_PROMPT): string {
  if (typeof v !== "string") return "";
  const s = v.replace(/\r\n?/g, "\n").replace(HIDDEN, " ").replace(/::/g, ":").replace(/\n{3,}/g, "\n\n").trim();
  return s.length > most ? "" : s;
}
export const wide = (r: string) => { const [w, h] = r.split(":").map(Number); return w > 0 && h > 0 ? w / h : 1; };

const inZone = (zone: string, now: number) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(now).map((p) => [p.type, p.value])) as Record<string, string>;
/** Which day it is on the site's clock. */
export const dayIn = (zone: string, now: number) => { const p = inZone(zone, now); return `${p.year}-${p.month}-${p.day}`; };
/** The moment the next one starts. Right on the nights the clocks change, too. */
export function resetAfter(zone: string, now: number): number {
  const p = inZone(zone, now);
  const next = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day) + 1);
  // How far this place's clock is from UTC, around then. Asked twice, because the answer can change overnight.
  const off = (t: number) => { const q = inZone(zone, t); return Date.UTC(Number(q.year), Number(q.month) - 1, Number(q.day), Number(q.hour), Number(q.minute), Number(q.second)) - Math.floor(t / 1000) * 1000; };
  const guess = next - off(next);
  return next - off(guess);
}

/** How a request for a picture sits in a conversation: a line about the shape, the size and what it started from, then their words. */
export const pictureLine = (o: Order) => `::picture ${o.size} ${o.ratio}${o.kind === "new" ? "" : ` ${o.kind}${o.refs.map((r) => ` ${r}`).join("")}`}::\n${o.prompt}`;
const LINE = /^::picture (1k|2k) (\d+:\d+)(?: (change|sketch|like)((?: [\w-]{6,40}){0,3}))?::\n?/;
export function pullPicture(text: string): Order | null {
  const m = LINE.exec(text);
  const ratio = m && readRatio(m[2]);
  return m && ratio ? { size: m[1] as Size, ratio, kind: readKind(m[3]), refs: readRefs((m[4] ?? "").trim().split(" ")), style: "", prompt: text.slice(m[0].length) } : null;
}
/** What he's decided to make, before the site works out what it starts from. */
export type Fire = { kind: "new" | "change"; ratio: Ratio | null; size: Size; prompt: string };
/** Reads "3:4 | 2k | a moose on a porch". The shape and the size can be left out, in any order. */
export function readFire(kind: "new" | "change", said: string): Fire | null {
  const bits = said.split("|").map((s) => s.trim());
  const ratio = bits.map(readRatio).find(Boolean) ?? null;
  const size = bits.map(readSize).find(Boolean) ?? "1k";
  const prompt = readPrompt(bits.filter((b) => b && !readRatio(b) && !readSize(b)).join(" | "));
  return prompt.length > 2 ? { kind, ratio, size, prompt } : null;
}
/** For his ears. */
export const PICTURE_NOTE = `PICTURES. You can make pictures here, in the ${KILN}, the squad's own creative engine. It's under the plus in this chat too (Create an image), for anybody who'd rather do it themselves.
- When they ask you in so many words for a picture, a drawing, a painting, a logo, a wallpaper or anything else to look at, make it. Say one short line, then finish with one line on its own, exactly like [[picture: 3:4 | 1k | A bull moose asleep on a porch swing at night, heavy snow coming down, one brass lamp glowing, seen from the steps, warm light against deep blue, film grain]]
- The shape is one of 1:1, 3:4, 2:3, 9:16, 4:3, 3:2, 16:9. Pick what suits it: 9:16 for a phone wallpaper, 16:9 for a banner. The size is 1k unless they ask for 2k, or the sharpest.
- Write the prompt yourself, 30 to 100 words, in full: who and what, where, the light, the framing, the style. Keep everything they asked for, and don't add people, brands or writing they didn't ask for.
- If they want the last picture different ("make it red", "add a hat", "now at sunset"), or they've just sent a photo and want something done to it, use [[repaint: Make the truck red]] instead, saying only what changes.
- One picture for each thing they ask, never one they didn't ask for. If they're only talking about pictures, just talk. They never see these lines: the picture turns up by itself underneath, so don't describe it as if you've seen it, and never say it's done.
- A line like "::picture 2k 3:4::" from them means they used the maker themselves, and the words after it are what they asked for. "Here's your picture." is one turning up. Never write a "::picture" line yourself.
- It makes still pictures only, never video.`;
/** What he knows about how many are left, so he never promises one that can't come. */
export const leftNote = (q: Quota) => (q.paused ? `The ${KILN} is closed for upgrades just now, so you can't make a picture. Say so, and that it'll be back.` : (soon(q, "2k") ? "2K pictures are coming soon and can't be made yet, by anybody. If they ask for one, say so and make it at 1k. " : "") + (q.free ? "This person has no limit on pictures." : `Pictures this person has left today: ${q.remaining["1k"]} at 1K${soon(q, "2k") ? "" : ` and ${q.remaining["2k"]} at 2K`}. More at midnight in Alberta. If there are none, say so and don't write the line.`));
