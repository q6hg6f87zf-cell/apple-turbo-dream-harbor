/**
 * The GIF drawer. The squad's own ones ship with the site (`public/gifs`, a moving one and a still), so they're free, instant
 * and can't be switched off by anybody. If Brent adds a KLIPY key, a search of theirs opens up underneath.
 */
export type Gif = { own: string } | { src: string; w: number; h: number; title: string };
/** One to pick from. The picker plays the light copy, and shows the still until it does. Neither is kept with a message. */
export type Pickable = Gif & { light?: string; still?: string };
export const isKlipy = (v: unknown): v is string => typeof v === "string" && v.length <= 500 && FROM.test(v);
/** id, name, and what people type when they want it, in the site's three languages. */
export const GIFS: [id: string, name: string, words: string][] = [
  ["hi", "Howdy", "hi hello hey howdy hola bonjour salut welcome"],
  ["yes", "Yes, boss", "yes yep yeah ok okay sure deal si sí oui vale dale agreed"],
  ["nope", "Nope", "no nope nah never non nunca jamais"],
  ["haha", "Dying over here", "haha hahaha lol lmao funny jaja jajaja mdr laugh"],
  ["love", "Love you all", "love heart ily amor te amo te quiero je t'aime amour miss you thank you thanks gracias merci"],
  ["party", "Party", "party happy birthday congrats congratulations fiesta felicidades fête bravo félicitations celebrate"],
  ["woohoo", "Woohoo", "woohoo yay lets go let's go vamos allez win won ganamos gagné"],
  ["yay", "Otterly happy", "yay happy feliz contenta contento heureux content otter"],
  ["wow", "Whoa", "wow whoa omg what no way increíble incroyable surprise shocked"],
  ["huh", "Huh?", "huh what why confused qué que quoi pourquoi question idk"],
  ["morning", "Morning", "good morning gm morning buenos días buenos dias bonjour matin sun"],
  ["goodnight", "Good night", "good night gn night buenas noches bonne nuit sleep tired bed"],
  ["moon", "Moon's up", "moon moon squad luna lune night"],
  ["bye", "Ride out", "bye goodbye later see you adiós adios chao au revoir à plus gotta go"],
  ["sad", "Rainy day", "sad cry crying sorry triste llorar désolé pleurer miss"],
  ["zoom", "Zoomies", "zoom zoomies fast hurry rápido vite run brb on my way coming"],
  ["boing", "Boing", "boing jump hop bounce frog saltar sauter rana grenouille"],
  ["dizzy", "Room's spinning", "dizzy spin tired drunk mareado étourdi"],
  ["peek", "Peekaboo", "peek hiding lurking shy hide escondido caché here"],
  ["coins", "Raining coins", "money rich coins gift gifts dinero monedas argent pièces regalo cadeau"],
  ["brr", "Brr", "brr cold winter snow frío froid nieve neige alberta freezing"],
  ["fire", "On fire", "fire lit hot on fire fuego feu king queen boss"],
  ["groove", "Good song", "music song dance vibes música canción musique chanson bailar danser"],
  ["headbang", "Rock on", "rock metal headbang goat cabra chèvre music"],
  ["cat", "Judging you", "cat judging gato chat really stare"],
  ["owl", "Excuse me?", "owl excuse me who búho hibou what did you say"],
  ["sneaky", "Sneaking off", "fox sneaky zorro renard sneaking snack"],
  ["howl", "Howl", "wolf howl lobo loup awoo"],
  ["moose", "Big moose energy", "moose alce orignal agree canada"],
  ["busy", "Busy bee", "bee busy work abeja abeille trabajo travail working"],
  ["chill", "Just floating", "chill relax jelly calm tranquilo tranquille medusa méduse"],
  ["creepy", "Creepy crawly", "spider creepy araña araignée ew spooky halloween"],
];
const KNOWN = new Map(GIFS.map((g) => [g[0], g]));
export const gifName = (id: string) => KNOWN.get(id)?.[1] ?? "GIF";
const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}' ]/gu, " ").replace(/\s+/g, " ").trim();
/** The ones that fit what they typed. `named` is the name in the reader's own language. */
export function findGifs(q: string, named: (name: string) => string = (n) => n): string[] {
  const want = flat(q).split(" ").filter(Boolean);
  return GIFS.filter(([, name, words]) => { const all = flat(`${name} ${named(name)} ${words}`); return want.every((w) => ` ${all}`.includes(` ${w}`)); }).map((g) => g[0]);
}
/** What they've typed so far, if it's short and sounds like one of ours: "good night", "haha". Never more than three. */
export function fits(text: string): string[] {
  const t = flat(text).replace(/\b(tyrone|everybody|everyone|all|yall|squad)\b/g, "").replace(/(ha){3,}/, "haha").replace(/\s+/g, " ").trim();
  if (t.length < 2 || t.length > 22) return [];
  return GIFS.filter(([, , words]) => ` ${flat(words)} `.includes(` ${t} `) && (t.length > 2 || ["hi", "gn", "gm", "no", "ok", "si"].includes(t))).slice(0, 3).map((g) => g[0]);
}
const FROM = /^https:\/\/(?:[a-z0-9-]+\.)*klipy\.com\/[\w\-./%~]+$/i;
/** Whatever came in, as a GIF we'd actually show, or null. Pictures only ever come from us or from KLIPY. */
export function readGif(v: unknown): Gif | null {
  if (typeof v !== "object" || !v) return null;
  const g = v as Record<string, unknown>;
  if (typeof g.own === "string") return KNOWN.has(g.own) ? { own: g.own } : null;
  const size = (x: unknown) => (typeof x === "number" && x >= 16 && x <= 4000 ? Math.round(x) : 0);
  if (typeof g.src !== "string" || g.src.length > 500 || !FROM.test(g.src) || !size(g.w) || !size(g.h)) return null;
  return { src: g.src, w: size(g.w), h: size(g.h), title: typeof g.title === "string" ? [...g.title.replace(/[\p{C}<>\[\]{}"]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, 80).join("") : "" };
}
export const gifTitle = (g: Gif) => ("own" in g ? gifName(g.own) : g.title || "GIF");
/** How Tyrone sends one, and how one sits in a private chat: a line of its own. */
export const gifLine = (id: string) => `::gif ${id}::`;
const LINE = /::\s*gif\s+([a-z]+)\s*::/gi;
/** Takes the GIF out of what he said. The last one he means, if there's more than one. */
export function pullGif(text: string): { text: string; gif: Gif | null } {
  let gif: Gif | null = null;
  const rest = text.replace(LINE, (_, id: string) => { gif = readGif({ own: id.toLowerCase() }) ?? gif; return ""; }).replace(/::\s*gif[^:]*$/i, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text: rest, gif };
}
/** For his ears: what he's got in the drawer, and when to reach for it. */
export const GIF_NOTE = `GIFS. People can send you one: a line like "::gif party::" means they sent that GIF. You can send one too, by ending with one of these on its own line, exactly like that. ${GIFS.map(([id, name]) => `${id} (${name})`).join(", ")}. Now and then, when it says it better than words would, and never when somebody's upset, serious or asking something real. Most answers have none, and never two.`;
