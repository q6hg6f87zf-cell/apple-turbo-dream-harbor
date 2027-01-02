/**
 * Ways to point somebody at an app or a person by typing @. "@draws" at the campfire turns into a button that opens Draws.
 * The first name is the one that's offered. The rest are what people type anyway, in any of the three languages.
 */
export type Door = { id: string; names: string[]; line: string };
const d = (id: string, names: string, line: string): Door => ({ id, names: names.split(" "), line });
export const DOORS: Door[] = [
  d("draws", "draws draw loveaway loveaways sorteo sorteos tirage tirages", "Loveaways, spun where everybody can see"),
  d("battles", "battles battle batallas batalla batailles bataille", "Who's battling, and how the last ones went"),
  d("live", "live lives receipts endirecto endirect", "Who's on, and what happened last time"),
  d("store", "store shop tienda boutique", "Everything Moon Dust can buy"),
  d("play", "playground play yard patio terrain", "Where everybody's Georgie lives"),
  d("garden", "garden jardin", "Plant something and watch it grow"),
  d("arcade", "arcade games juegos jeux", "Quick games, and the squad's best scores"),
  d("club", "moonclub club critters eggs bichos bestioles", "Eggs, critters and Moon Dust"),
  d("board", "standings standing leaderboard points clasificacion classement", "Moon Points, and who's on top"),
  d("mini", "georgie mini trips viajes voyages", "Dress him up and send him travelling"),
  d("stories", "stories story historias histoires", "Films and episodes from the squad"),
  d("calendar", "calendar events calendario calendrier", "What's coming up"),
  d("folks", "folks people members gente gens", "Everybody in the squad"),
  d("letters", "messages message dms inbox mensajes mensaje messagerie", "The campfire, your groups and private messages"),
  d("world", "world map mundo monde", "Where we all are"),
  d("rings", "rings ring anillos anneaux", "Rings to go round your picture"),
  d("cards", "cards card cartas cartes", "Your squad card, and how to do it up"),
  d("stars", "stars horoscope estrellas etoiles", "Your birth chart, and today's stars"),
  d("memory", "memory memoria memoire", "What Tyrone knows about you"),
  d("settings", "settings ajustes reglages", "Language, alerts and the rest"),
  d("help", "help ayuda aide", "Ask, or tell Brent something's wrong"),
  d("you", "profile perfil profil", "Your page and your picture"),
];
const BY = new Map(DOORS.flatMap((x) => x.names.map((n) => [n, x] as const)));
export const doorAt = (name: string): Door | null => BY.get(name.replace(/^@/, "").toLowerCase()) ?? null;
/** Nobody new can take one of these as their name, or typing it would mean two things. */
export const DOOR_NAMES = [...BY.keys()].filter((n) => n.length > 2);
/** Everybody at once. Only Brent's rings any phones. */
export const ALL_NAMES = ["everybody", "everyone", "todos", "tous"];
const AT = /(^|[^\p{L}\p{N}@._-])@([a-z0-9_]{3,20})(?![\p{L}\p{N}_])/giu;
/** Every @ in a message, in order, once each, in small letters. */
export const atsIn = (s: string): string[] => [...new Set([...s.matchAll(AT)].map((m) => m[2].toLowerCase()))];
/** The apps a message points at. Three's plenty for one message. */
export const doorsIn = (s: string): Door[] => [...new Set(atsIn(s).map(doorAt).filter((x): x is Door => Boolean(x)))].slice(0, 3);
/** People in it: anything that isn't an app, everybody, or Tyrone. */
export const peopleIn = (s: string): string[] => atsIn(s).filter((n) => !doorAt(n) && !ALL_NAMES.includes(n) && !/^tyrone(bot)?$/.test(n)).slice(0, 12);
/** What to offer for what's been typed so far. With nothing after the @ it's the ones people point at most. */
export function offers(half: string, most = 5): Door[] {
  const h = half.toLowerCase();
  if (!h) return DOORS.slice(0, most);
  const rank = (x: Door) => { const i = x.names.findIndex((n) => n.startsWith(h)); return i < 0 ? 99 : i; };
  return DOORS.filter((x) => rank(x) < 99).sort((a, b) => Number(rank(a) > 0) - Number(rank(b) > 0)).slice(0, most);
}
const LINES = {
  en: { one: "mentioned you at the campfire", all: "is calling everybody to the campfire", re: "answered you at the campfire" },
  es: { one: "te mencionó en la fogata", all: "llama a todo el mundo a la fogata", re: "te respondió en la fogata" },
  fr: { one: "a parlé de toi au feu de camp", all: "appelle tout le monde au feu de camp", re: "t'a répondu au feu de camp" },
};
/** What a phone says. The words are theirs, cut short. */
export const callWords = (name: string, body: string, lang: string, how: "one" | "all" | "re") => ({ title: `${name} ${(LINES[lang as keyof typeof LINES] ?? LINES.en)[how]}`, body: [...body.replace(/\s+/g, " ").trim()].slice(0, 140).join("") });
