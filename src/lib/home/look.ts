/**
 * Looking things up: the parts both sides of the site share. When Tyrone goes and checks the web, the places his answer came
 * from ride along on its last line, so they're still there when the conversation's opened again.
 */
export type Kind = "web" | "x";
export const MOST_LINKS = 4;
/** How often each person gets, unless Vercel says otherwise: see look.server.ts. */
export const LOOKS_A_DAY = 10;
export const X_A_DAY = 2;
/** A link fit to show: plain https, no name and password hidden in it, and without the bits that only follow people around. */
export function readLink(v: unknown): string {
  if (typeof v !== "string" || v.length > 600) return "";
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_\w+|fbclid|gclid|igshid|ref_src|ref_url)$/i.test(k)) u.searchParams.delete(k);
    u.hash = "";
    const s = u.toString().replace(/::/g, "%3A%3A");
    return /[\s<>"]/.test(s) || s.length > 400 ? "" : s;
  } catch { return ""; }
}
export const links = (l: unknown[]) => [...new Set(l.map(readLink).filter(Boolean))].slice(0, MOST_LINKS);
const LINE = /\s*(?:^|\n)::looked ([^\n]*?)::\s*$/;
export const lookedLine = (l: string[]) => (l.length ? `\n::looked ${l.join(" ")}::` : "");
export function pullLooked(text: string): { said: string; from: string[] } {
  const m = LINE.exec(text);
  return m ? { said: text.slice(0, m.index).trimEnd(), from: links(m[1].split(" ")) } : { said: text, from: [] };
}
/** What to call a place: the site's name, or whose post it was. */
export function placeName(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m|en|mobile)\./, "");
    const who = /^(?:x|twitter)\.com$/.test(host) ? /^\/(\w{1,15})(?:\/|$)/.exec(u.pathname)?.[1] : "";
    return who && who !== "i" ? `@${who}` : host;
  } catch { return ""; }
}

// ---- when it's worth it ----
/** They've said it outright: look it up, search, check online. English, Spanish and French. */
const ASKED = /\b(look(?:ed|ing)? (?:it|this|that|them|him|her)? ?up|look up|search(?: (?:for|up|the web|online|x|twitter))?|google|check (?:online|the web|the internet|x|twitter)|on the (?:web|internet)|find out|b[uú]sca(?:me|lo|la|r)?|investiga|averigua|en (?:internet|la web)|(?:re)?cherche[rz]?|regarde sur|sur (?:internet|le web)|v[eé]rifie)(?![\p{L}\p{N}])/iu;
/** The answer's likely changed since he learned it. */
const FRESH = /\b(latest|newest|news|today'?s|tonight|yesterday|this (?:week|month|year)|right now|current(?:ly)?|recent(?:ly)?|just (?:came out|announced|released|happened)|weather|forecast|price|cost|how much (?:is|are|does|do)|score|who won|who'?s winning|standings|playoffs?|schedule|release(?:d| date)?|coming out|open(?:ing)? hours|stock|bitcoin|exchange rate|update on|trending|viral|noticias?|hoy|ayer|esta semana|ahora mismo|clima|pron[oó]stico|precio|cu[aá]nto (?:cuesta|vale)|qui[eé]n gan[oó]|estreno|actualidad|aujourd'?hui|hier|cette semaine|en ce moment|m[eé]t[eé]o|prix|combien co[uû]te|qui a gagn[eé]|sortie|actualit[eé]s?|nouvelles|202[6-9])(?![\p{L}\p{N}])/iu;
/** What people are saying on X, which costs a good deal more to look at, so it takes naming it. */
const ON_X = /\b(twitter|tweets?|tweeted|tweeting|x\.com|(?:on|from|search|check|over (?:on|at)) x|en x|sur x|trending|what (?:are )?(?:people|folks|everybody|everyone)(?:'re| are)? saying|qu[eé] (?:dice|est[aá] diciendo) la gente|tendencias?|que disent les gens|tendances?)(?![\p{L}\p{N}])/iu;
const QUESTION = /\?|^\s*(?:hey |ok |okay |so |and |tyrone,? )*(?:who|what|when|where|which|how|is|are|was|were|did|does|do|can|has|have|qui[eé]n|qu[eé]|cu[aá]ndo|d[oó]nde|cu[aá]l|c[oó]mo|es|son|qui|quoi|quand|o[uù]|quel(?:le)?s?|comment|est-ce)(?![\p{L}\p{N}])/iu;
/** Things only the squad knows. The web gets them wrong, or finds somebody else with the same name. */
const OURS = /\b(tyrone|georgies?|brent|moon (?:squad|club|points?|dust)|squad|campfire|hollow realm|stardust|critters?|my (?:live|lives|stats?|points|memory|goals?|notes?)|you(?:r|rself)?|t[uú]|usted|tu|toi|vous)(?![\p{L}\p{N}])/iu;
export const askedX = (said: string) => ON_X.test(said);
/** 2: they asked for it. 1: it might need it, so leave it to him. 0: no point even offering, which keeps small talk quick. */
export function worthLooking(said: string): 0 | 1 | 2 {
  const s = said.slice(0, 1200);
  if (ASKED.test(s) || ON_X.test(s)) return 2;
  if (FRESH.test(s) && !/^\W*\w+(?:\W+\w+)?\W*$/.test(s)) return 1;
  return QUESTION.test(s) && s.trim().length > 14 && !OURS.test(s) ? 1 : 0;
}
