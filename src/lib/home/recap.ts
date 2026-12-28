/** Telling the story of a LIVE afterwards: what somebody's asking for, and which one they mean. Shared by the page and the server. */
const w = (words: string) => new RegExp(`\\b(?:${words})(?![\\p{L}\\p{N}])`, "iu");
const LINE = /\n?::live (tt_\d{3,30})::/g;
/** The Recap button on a receipt says exactly which LIVE it means. */
export const liveLine = (said: string, id: string) => `${said}\n::live ${id}::`;
export function pullLive(text: string): { said: string; live: string } {
  const live = [...text.matchAll(LINE)].at(-1)?.[1] ?? "";
  return { said: live ? text.replace(LINE, "").trim() : text, live };
}
const LIVE = w("lives?|livestreams?|streams?|directos?|en vivo|tiktok");
const TELL = w("recap\\w*|sum(?:mary|mari[sz]e|med)? ?(?:up)?|highlights?|best (?:bits?|parts?|moments?)|what (?:happened|went on|went down)|who (?:came|was (?:there|in|on)|showed(?: up)?|turned up|sent|gifted|talked|commented)|how (?:did|was|were)|resumen|res[uú]me\\w*|qu[eé] pas[oó]|qui[eé]n(?:es)? (?:vino|vinieron|estuvo|estaba)|c[oó]mo (?:fue|estuvo|sali[oó])|mejores momentos|r[eé]sum[eé]\\w*|(?:que |qu'est-ce qui )?s'est(?:-il)? pass[eé]|qui (?:est venu|[eé]tait l[aà])|meilleurs moments|comment (?:[eé]tait|s'est)");
const MISSED = w("what(?:'d| did| have)? (?:i|we) miss(?:ed)?|catch (?:me|us) up|fill me in|qu[eé] me perd[ií]|ponme al d[ií]a|qu'est-ce que j'ai (?:manqu[eé]|rat[eé]|loup[eé])");
/** English, Spanish and French. "Sum up this file" isn't one: it has to be about a LIVE, or about something they missed. */
export const wantsRecap = (said: string) => /::live tt_\d+::/.test(said) || MISSED.test(said) || (LIVE.test(said) && TELL.test(said));
/** Their own, rather than Brent's. */
export const meansMine = (said: string) => /\bmy (?:\w+ ){0,2}(?:lives?|livestream|stream)\b|\bmis? (?:\p{L}+ ){0,2}(?:lives?|directos?)\b|\b(?:mon|mes) (?:\p{L}+ ){0,2}(?:lives?|directs?)\b/iu.test(said);

const LAST = w("last|latest|newest|most recent|[uú]ltim[oa]|derni[eè]re?|plus r[eé]cent");
const DAY = 864e5;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const WEEK = [["sunday", "domingo", "dimanche"], ["monday", "lunes", "lundi"], ["tuesday", "martes", "mardi"], ["wednesday", "miercoles", "mercredi"], ["thursday", "jueves", "jeudi"], ["friday", "viernes", "vendredi"], ["saturday", "sabado", "samedi"]];
const MONTHS = ["jan(?:uary)?|enero|janvier", "feb(?:ruary)?|febrero|fevrier", "mar(?:ch)?|marzo|mars", "apr(?:il)?|abril|avril", "may|mayo|mai", "june?|junio|juin", "july?|julio|juillet", "aug(?:ust)?|agosto|aout", "sept?(?:ember)?|septiembre|septembre", "oct(?:ober)?|octubre|octobre", "nov(?:ember)?|noviembre|novembre", "dec(?:ember)?|diciembre|decembre"];
/** The day somebody means, looking back from today. "Saturday" is the last one there was, and no day at all comes back empty. */
export function dayMeant(said: string, today: string): string {
  const s = flat(said);
  const now = Date.parse(`${today}T00:00:00Z`);
  const plain = /\b20\d\d-\d\d-\d\d\b/.exec(s)?.[0];
  if (plain && !Number.isNaN(Date.parse(plain))) return plain;
  if (/\b(yesterday|last night|ayer|anoche|hier)\b/.test(s)) return iso(now - DAY);
  if (/\b(today|tonight|this (?:morning|afternoon|evening)|hoy|esta noche|aujourd'?hui|ce soir)\b/.test(s)) return today;
  for (const [i, m] of MONTHS.entries()) {
    const d = new RegExp(`\\b(?:${m})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b|\\b(\\d{1,2})(?:er|st|nd|rd|th)?(?: de| of)? (?:${m})\\b`).exec(s);
    const n = Number(d?.[1] ?? d?.[2]);
    if (!n || n > 31) continue;
    const at = Date.UTC(Number(today.slice(0, 4)), i, n);
    return iso(at > now ? Date.UTC(Number(today.slice(0, 4)) - 1, i, n) : at);
  }
  const k = WEEK.findIndex((l) => l.some((x) => new RegExp(`\\b${x}(?:'?s)?\\b`).test(s)));
  return k < 0 ? "" : iso(now - ((new Date(now).getUTCDay() - k + 7) % 7) * DAY);
}
/** Goes by the newest thing said that names a day or a LIVE, so "and Friday's?" moves on from the one before. */
export function which(said: string, today: string): { live: string; day: string } {
  for (const l of said.split("\n").reverse()) {
    const live = pullLive(`\n${l}`).live;
    if (live) return { live, day: "" };
    const day = dayMeant(l, today);
    if (day) return { live: "", day };
    if (LIVE.test(l) && LAST.test(l)) break;
  }
  return { live: "", day: "" };
}
