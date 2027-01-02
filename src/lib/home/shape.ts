import type { Tie as FriendTie } from "./friends";
import { ALL_NAMES, DOOR_NAMES } from "./doors";
/**
 * What a member's account holds, and the only way anything gets into it.
 * The browser and the server share this file, so a form and the check behind it can't disagree.
 */
import type { Badge } from "./backdrop";
import type { FanShown } from "./fan";
import type { Shown } from "./garden";
import type { Quirk } from "./habits";
import { EMPTY_HOUSE, fitOut, readHouse, type House } from "./house";
import { ROAD } from "./journey";
import { readLines, REACH, type Line } from "./land";
import { CARD_SLOTS, CRITTERS, inSlot, critter, MINI_SLOTS, owns, PAGE_SLOTS, PORCH_SLOTS, type CardSlot, type MiniSlot, type PageSlot, type PorchSlot, type Stats } from "./goods";
import { COUNTRIES, REGIONS } from "./places";
import { readClock, REAL, type Clock } from "./hours";
import { START_SETTINGS, type Settings } from "./settings";
import { chart, NO_BIRTH, readBirth, type Birth, type Chart } from "./stars";

export const SOCIALS = ["tiktok", "snapchat", "instagram", "x", "youtube", "twitch"] as const;
export const GAMES = ["epic", "nintendo", "psn", "xbox", "steam", "roblox"] as const;
export type Social = (typeof SOCIALS)[number];
export type Game = (typeof GAMES)[number];
/** Things a member can choose to show. Everything else is for Brent and Tyrone only. */
export const SHOWABLE = [...SOCIALS, ...GAMES, "region", "city", "birthday", "stars"] as const;
export type Showable = (typeof SHOWABLE)[number];

export type Profile = {
  callName: string;
  adult: boolean;
  rules: boolean;
  /** Empty with `noTiktok` set means they said they aren't on it. */
  tiktok: string;
  noTiktok: boolean;
  snapchat: string;
  instagram: string;
  x: string;
  youtube: string;
  twitch: string;
  games: Partial<Record<Game, string>>;
  country: string;
  region: string;
  city: string;
  /** Only ever shown as a day and a month, or as signs. The year stays with them. */
  birth: Birth;
  show: Showable[];
  /** A light on the world map. Empty until they say. */
  map: "" | "on" | "off";
  /** Their real spot on that map, only if they pinned it themselves. Everybody in the squad can see it. */
  pin: Pin | null;
};
export type Pin = { lat: number; lon: number };
/** A pin is kept to about a kilometre, which is as close as the globe can show. Anything finer is dropped before it's sent and again before it's kept. */
export function tidyPin(v: unknown): Pin | null {
  const c = obj(v);
  const [lat, lon] = [c.lat, c.lon];
  if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 80 || Math.abs(lon) > 540) return null;
  const two = (n: number) => Math.round(n * 100) / 100;
  return { lat: two(lat), lon: two(((((lon + 180) % 360) + 360) % 360) - 180) };
}
export const EMPTY_PROFILE: Profile = { callName: "", adult: false, rules: false, tiktok: "", noTiktok: false, snapchat: "", instagram: "", x: "", youtube: "", twitch: "", games: {}, country: "", region: "", city: "", birth: NO_BIRTH, show: ["tiktok", "region"], map: "", pin: null };

export const SKIES = ["aurora", "ember", "violet", "neon", "frost", "dawn", "deep", "storm"] as const;
export type Sky = (typeof SKIES)[number];
export const INKS = ["ivory", "gold", "mint", "rose", "ice", "lava"] as const;
export type Ink = (typeof INKS)[number];
/** Critters are found, not picked (see goods.ts). One is Georgie's best friend, and six can be out in the playground at a time. */
export const PETS = CRITTERS.map((c) => c.id);
export type Pet = string;
/** Lettering for the name on a playground and a card. All of it stays readable at a glance. */
export const FONTS = ["moon", "pacifico", "dancing", "kaushan", "caveat", "lobster", "playfair", "righteous", "grandstander", "bungee", "elite"] as const;
export type Font = (typeof FONTS)[number];
/** Things everybody has from the first day. */
export const FREE_THINGS = ["lantern", "chest", "barrel", "chair", "stump", "rocks", "flowers", "sapling", "hill"] as const;
/** Things from the shop. They go up like the free ones, once they're yours. */
export const SHOP_PROPS = inSlot("prop").map((g) => g.id.split(":")[1]);
/** One thing standing in a playground. x and z are metres from the middle, r is which way it faces in degrees, s is size. */
export type Thing = { k: string; x: number; z: number; r: number; s: number; /** What it's been painted, or nothing for how it comes. */ c?: string };
/** The pack on his back when he travels: which one, its colours, and the patch sewn on it. */
export type Kit = { pack: string; main: string; flap: string; /** A place he's been, or nothing. */ patch: string; /** Worn around the house too, in place of whatever else is on his back. */ home: boolean; /** How built up the pack is, 1 to 5. Only ever for show, worked out from their bag. */ lv?: number };
export const EMPTY_KIT: Kit = { pack: "satchel", main: "#c8843c", flap: "#6a3a20", patch: "", home: false };
/** Your own mini Tyrone. Colours are always free; the rest is earned (see goods.ts). */
export type Mini = { paint: string; trim: string; metal: string; glow: string } & Record<MiniSlot, string> & { /** What sits on their picture and what their name's written on. Worked out from `flair`, and carried here because a mini goes wherever a name does. */ perch?: string; plate?: string; /** Only there when he's wearing it. */ kit?: Kit; /** Who's riding in it. Only ever set by the page that's drawing him. */ rider?: string; /** How grown they are, 1 to 10. */ grown?: number };
export const EMPTY_MINI: Mini = { paint: "#ff4f7a", trim: "#ffc93a", metal: "#d9a34a", glow: "#5cff9a", finish: "candy", eyes: "dots", top: "ball", hat: "none", back: "none", wheel: "rubber", aura: "none" };
export const TINTS = ["paint", "trim", "metal", "glow"] as const;
export type Card = Record<CardSlot, string>;
export const EMPTY_CARD: Card = { frame: "silver", scene: "moon", foil: "soft", title: "none" };
export type Porch = Record<PorchSlot, string>;
export const EMPTY_PORCH: Porch = { place: "peaks", border: "brass", air: "clear" };
export type Flair = Record<PageSlot, string>;
export const EMPTY_FLAIR: Flair = { panel: "night", fx: "none", plate: "none", perch: "none" };
/** Puts the two that travel on the mini, leaving plain ones off. */
const carry = (mini: Mini, f: Flair, kit: Kit): Mini => { const { perch: _p, plate: _q, kit: _k, rider: _r, grown: _g, ...m } = mini; return { ...m, ...(kit.home && { kit }), ...(f.perch !== "none" && { perch: f.perch }), ...(f.plate !== "none" && { plate: f.plate }) }; };
export type Look = { /** The colour of what they say at the campfire, or "" for the usual gold. */ bubble: string; sky: Sky; ink: Ink; font: Font; pet: Pet | ""; motto: string; about: string; song: string; things: Thing[]; /** Paths, water and lights, drawn on the ground. See land.ts. */ lines: Line[]; /** Critters out to play. Empty means whoever he found last, and "none" means he'd like the place to himself. */ herd: string[]; mini: Mini; card: Card; porch: Porch; /** What time it is in the playground. */ clock: Clock; /** Georgie's house, inside and out. */ home: House; kit: Kit; flair: Flair; /** Which one everybody sees next to your name. */ show: "mini" | "photo" };
/** What's there the first time anybody opens it, so nobody starts in an empty field. */
export const START_THINGS: Thing[] = [{ k: "lantern", x: 1.7, z: 0.4, r: 0, s: 1 }, { k: "stump", x: -1.9, z: -0.6, r: 20, s: 1 }, { k: "sapling", x: 2.9, z: -2.2, r: 0, s: 1.2 }, { k: "flowers", x: -2.7, z: 1.4, r: 0, s: 1 }, { k: "rocks", x: 3.4, z: -0.6, r: 40, s: 1 }];
/** The bulletin board. Everybody has one, it can be moved and turned like anything else, and it can't be thrown away. */
export const BOARD_THING: Thing = { k: "board", x: -3.1, z: -1.3, r: 38, s: 1 };
export const MAX_THINGS = 32;
export const MAX_HERD = 6;
/** Adds it wherever there's room, for anybody who hasn't got one yet. */
export const withBoard = (all: Thing[]): Thing[] => { const things = all.filter((t) => t.k !== "board").slice(0, MAX_THINGS); const one = all.find((t) => t.k === "board"); if (one) return [...things, one]; const spots = [[-3.1, -1.3, 38], [3.2, -1.2, -38], [-3.4, 0.6, 60], [3.4, 0.8, -60], [0, 3.2, 180]]; const [x, z, r] = spots.find(([a, b]) => things.every((t) => Math.hypot(t.x - a, t.z - b) > 1.15)) ?? spots[0]; return [...things, { ...BOARD_THING, x, z, r }]; };
export const EMPTY_LOOK: Look = { bubble: "", sky: "aurora", ink: "ivory", font: "moon", pet: "", motto: "", about: "", song: "", things: withBoard(START_THINGS), lines: [], herd: [], mini: EMPTY_MINI, card: EMPTY_CARD, porch: EMPTY_PORCH, clock: REAL, home: EMPTY_HOUSE, kit: EMPTY_KIT, flair: EMPTY_FLAIR, show: "mini" };
/** Who's actually out there right now: the best friend first, then whoever was picked, or the last few he found. */
export const outside = (look: Look, s: { critters: string[]; owner: boolean }) => (look.herd[0] === "none" ? [] : [...new Set([look.pet, ...(look.herd.length ? look.herd : s.critters.slice(-4))])].filter((k) => k && (s.owner || s.critters.includes(k))).slice(0, MAX_HERD));

export type Standing = { points: number; lives: number; rank: number | null; squadRank: number; week: { points: number; rank: number } | null };
export type Home =
  | { state: "guest"; practice?: boolean; /** Which ways in are switched on. */ discord?: boolean; mail?: boolean }
  | { state: "new"; username: string; profile: Profile; /** An address waiting for its code. */ mail?: string }
  | {
      state: "in";
      username: string;
      owner: boolean;
      profile: Profile;
      look: Look;
      hidden: boolean;
      discord: boolean;
      face?: string;
      /** Typed in a LIVE, this proves the TikTok is theirs. Empty once it has. */
      claim: string;
      /** The TikTok they proved, or nothing yet. */
      proven: string;
      starKey: string | null;
      standing: Standing | null;
      memories: { id: string; claim: string }[];
      settings: Settings;
      /** People they've blocked. What they say at the campfire is folded away. */
      shut?: string[];
      /** Roughly where they are, for the sky overhead. Never shown to anybody else. */
      spot: { lat: number; lon: number; name: string } | null;
      roles: Badge[];
      /** Their address, whether it's proved, and whether the site can send mail at all. */
      mail: { to: string; ok: boolean; on: boolean };
      /** Discord people have no password until they set one. */
      password: boolean;
      stars: Chart | null;
    };
export type { Birth, Chart };
export type Note = { id: string; from: string; name: string; mini: Mini; face?: string; body: string; at: string; mine: boolean };
/** Somebody's page, with only what they chose to show. */
export type PageNote = { day: string; text: string };
export type Page = {
  /** Tyrone's digest and recap, only ever sent to the person whose page it is. */
  digest?: PageNote;
  recap?: PageNote;
  /** How grown each critter out there is. */
  kin?: Record<string, number>;
  /** What they've called the ones that are out there. */
  named?: Record<string, string>;
  username: string;
  /** How the two of you stand. Left out on your own. */
  tie?: FriendTie;
  /** Georgies stopping by today, and where yours is: here, at somebody else's, or not out. */
  guests: { u: string; name: string; mini: Mini; habits?: Quirk[] }[];
  out: "" | "here" | "away";
  /** Where their Georgie's gone, if he's on a trip. */
  trip: string;
  /** What their Georgie's in the habit of doing. Never where he got it. */
  habits?: Quirk[];
  /** What's growing, for anybody dropping by. Nothing if there's no garden. */
  garden?: Shown | null;
  name: string;
  owner: boolean;
  /** What Brent's given them, the one that counts first. */
  roles: Badge[];
  me: boolean;
  face?: string;
  look: Look;
  from: { country: string; region: string; city: string };
  links: Partial<Record<Social | Game, string>>;
  standing: Standing | null;
  /** Their level in Brent's Fan Club. Nothing if it's switched off, or they'd rather not be on the boards. */
  fan?: FanShown;
  starKey: string | null;
  birthday: { month: number; day: number } | null;
  stars: Chart | null;
  fives: number;
  fived: boolean;
  notes: Note[];
  since: string;
};
/** Someone's light on the map. `me` marks yours. */
export type Dot = { u: string; name: string; lat: number; lon: number; where: string; /** The state or country, for counting who's where. */ area: string; /** They put it there themselves. The rest are a random spot in the area. */ pinned: boolean; ink: Ink; mini: Mini; face?: string; owner: boolean; me: boolean };
export type World = { dots: Dot[]; /** Pairs by place in `dots`, and how strong (0 to 1). */ ties: [number, number, number][]; /** Members who'd rather not be on it. */ off: number };
/** Everything counted between two people. Nothing here is a guess about how they feel. */
export type Between = { lives: number; last: string | null; mentions: number; gifts: number; notes: number; fives: number };
export type Tie = {
  you: Between | null;
  brent: Between | null;
  /** Things you both told Tyrone and both chose to show. */
  same: string[];
  /** Only between two pins. Anything else would be a number about two random spots. */
  km: number | null;
  /** Members you've both crossed paths with. */
  both: { u: string; name: string; face?: string; mini: Mini }[];
  /** True until each of you has proved a TikTok, so LIVEs can't be compared yet. */
  unlinked: "you" | "them" | null;
};
export type Turn = { who: "me" | "tyrone"; text: string; /** Something the site tells him just before this, that nobody typed. */ news?: string; /** A photo they sent, by id. */ photo?: string | null; /** The same photo, on its way to him. */ image?: string; /** Several, from the campfire. */ images?: string[] };
export type Thread = { id: string; title: string; at: string };
export type Folk = { username: string; face?: string; name: string; country: string; mini: Mini; sky: Sky; ink: Ink; owner: boolean; roles?: Badge[] };

// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g;
export const tidy = (v: unknown, max: number) => (typeof v === "string" ? [...v.replace(HIDDEN, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("") : "");
/** Takes "@name", "name" or a pasted profile link. Returns "" if it can't be a handle. */
export function handle(v: unknown, kind: Social) {
  const s = tidy(v, 200).replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^.*\//, "").replace(/^@+/, "");
  const ok = { tiktok: /^[\w.]{2,24}$/, snapchat: /^[A-Za-z][\w.-]{2,14}$/, instagram: /^[\w.]{1,30}$/, x: /^\w{1,15}$/, youtube: /^[\w.-]{3,30}$/, twitch: /^\w{4,25}$/ }[kind];
  return ok.test(s) ? s : "";
}
export const LINKS: Record<Social, (h: string) => string> = {
  tiktok: (h) => `https://www.tiktok.com/@${encodeURIComponent(h)}`,
  snapchat: (h) => `https://www.snapchat.com/add/${encodeURIComponent(h)}`,
  instagram: (h) => `https://www.instagram.com/${encodeURIComponent(h)}/`,
  x: (h) => `https://x.com/${encodeURIComponent(h)}`,
  youtube: (h) => `https://www.youtube.com/@${encodeURIComponent(h)}`,
  twitch: (h) => `https://www.twitch.tv/${encodeURIComponent(h)}`,
};

/** Where a gamertag can be looked up. The rest have no public pages, so tapping them copies the name. */
export const GAME_LINKS: Partial<Record<Game, (h: string) => string>> = {
  xbox: (h) => `https://www.xbox.com/play/user/${encodeURIComponent(h)}`,
  steam: (h) => `https://steamcommunity.com/search/users/#text=${encodeURIComponent(h)}`,
  roblox: (h) => `https://www.roblox.com/search/users?keyword=${encodeURIComponent(h)}`,
};
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const oneOf = <T extends string>(v: unknown, all: readonly T[]) => all.find((a) => a === v);

/** Lays `change` over `was`. Unknown keys are dropped. A bad handle becomes a problem, not a silent blank. */
export function editProfile(was: Profile, change: unknown): { ok: true; value: Profile } | { ok: false; field: string } {
  const c = obj(change);
  const p: Profile = { ...was, games: { ...was.games }, show: [...was.show] };
  if ("callName" in c) {
    p.callName = tidy(c.callName, 24);
    if (!p.callName) return { ok: false, field: "callName" };
  }
  if ("adult" in c) p.adult = c.adult === true;
  if ("rules" in c) p.rules = c.rules === true;
  for (const k of SOCIALS)
    if (k in c) {
      p[k] = handle(c[k], k);
      if (!p[k] && tidy(c[k], 200)) return { ok: false, field: k };
    }
  if ("noTiktok" in c) p.noTiktok = c.noTiktok === true;
  if (p.tiktok) p.noTiktok = false;
  if ("games" in c) {
    const g = obj(c.games);
    p.games = {};
    for (const k of GAMES) {
      const v = tidy(g[k], 40);
      if (v) p.games[k] = v;
    }
  }
  if ("country" in c) {
    const code = oneOf(c.country, COUNTRIES);
    if (!code) return { ok: false, field: "country" };
    if (code !== p.country) p.region = "";
    p.country = code;
  }
  if ("region" in c) {
    const r = tidy(c.region, 60);
    if (REGIONS[p.country] && !REGIONS[p.country].includes(r)) return { ok: false, field: "region" };
    p.region = r;
  }
  if ("city" in c) p.city = tidy(c.city, 60);
  if ("birth" in c) p.birth = readBirth(c.birth);
  if ("map" in c) p.map = c.map === "on" || c.map === "off" ? c.map : "";
  if ("pin" in c) p.pin = tidyPin(c.pin);
  // A pin from before they moved isn't where they are any more, and off the map means it's gone, not hidden.
  const stayed = p.pin && was.pin && p.pin.lat === was.pin.lat && p.pin.lon === was.pin.lon;
  if (p.map !== "on" || (stayed && was.country && (p.country !== was.country || p.region !== was.region))) p.pin = null;
  if ("show" in c) p.show = Array.isArray(c.show) ? SHOWABLE.filter((s) => (c.show as unknown[]).includes(s)) : [];
  return { ok: true, value: p };
}
/** Only what they chose to show. */
export const shownBirth = (p: Profile) => ({ birthday: p.show.includes("birthday") && p.birth.month ? { month: p.birth.month, day: p.birth.day } : null, stars: p.show.includes("stars") ? chart(p.birth) : null });
export const START = START_SETTINGS;
/** Everything Tyrone has to know before the gate opens. */
export function missing(p: Profile): string | null {
  if (!p.adult) return "adult";
  if (!p.callName) return "callName";
  if (!p.tiktok && !p.noTiktok) return "tiktok";
  if (!p.birth.month || !p.birth.day) return "birth";
  if (!p.country) return "country";
  if (REGIONS[p.country] && !p.region) return "region";
  if (!p.map) return "map";
  if (!p.rules) return "rules";
  return null;
}
export const readProfile = (v: unknown): Profile => {
  const r = editProfile(EMPTY_PROFILE, { ...EMPTY_PROFILE, ...obj(v) });
  if (r.ok) return r.value;
  // Half-finished answers: take them one at a time and keep the good ones. Country goes first, regions depend on it.
  const from = obj(v);
  return ["country", ...Object.keys(EMPTY_PROFILE)].reduce((p, k) => {
    const one = k in from ? editProfile(p, { [k]: from[k] }) : null;
    return one?.ok ? one.value : p;
  }, EMPTY_PROFILE);
};

const near = (v: unknown, lo: number, hi: number, d: number, fine = 10) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * fine) / fine : d);
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
export function readMini(v: unknown): Mini {
  const c = obj(v);
  const m = { ...EMPTY_MINI };
  for (const k of TINTS) m[k] = hex(c[k], EMPTY_MINI[k]);
  for (const k of MINI_SLOTS) m[k] = inSlot(k).some((g) => g.id === `${k}:${c[k]}`) ? String(c[k]) : EMPTY_MINI[k];
  return m;
}
/** Takes off anything they haven't earned. The server runs this on every save. */
export function dress(look: Look, s: Stats): Look {
  const mini = { ...look.mini };
  const card = { ...look.card };
  const porch = { ...look.porch };
  for (const k of PORCH_SLOTS) if (!owns(`${k}:${porch[k]}`, s)) porch[k] = EMPTY_PORCH[k];
  for (const k of MINI_SLOTS) if (!owns(`${k}:${mini[k]}`, s)) mini[k] = EMPTY_MINI[k];
  for (const k of CARD_SLOTS) if (!owns(`${k}:${card[k]}`, s)) card[k] = EMPTY_CARD[k];
  const flair = { ...look.flair };
  for (const k of PAGE_SLOTS) if (!owns(`${k}:${flair[k]}`, s)) flair[k] = EMPTY_FLAIR[k];
  const found = (id: string) => s.owner || s.critters.includes(id);
  const pack = owns(`pack:${look.kit.pack}`, s) ? look.kit.pack : EMPTY_KIT.pack;
  const lv = s.gear?.[`pack:${pack}`] ?? 1;
  const { lv: _lv, ...worn } = look.kit;
  const kit: Kit = { ...worn, pack, patch: s.owner || s.patches?.includes(look.kit.patch) ? look.kit.patch : "", ...(lv > 1 && { lv }) };
  return { ...look, home: fitOut(look.home, s), mini: carry(mini, flair, kit), kit, card, porch, flair, pet: look.pet && found(look.pet) ? look.pet : "", herd: look.herd.filter((k) => k === "none" || found(k)), things: look.things.filter((x) => x.k === "board" || (FREE_THINGS as readonly string[]).includes(x.k) || owns(`prop:${x.k}`, s)), lines: (look.lines ?? []).filter((x) => owns(`line:${x.k}`, s)) };
}
export function readLook(v: unknown): Look {
  const c = obj(v);
  const card = obj(c.card);
  const all: string[] = ["board", ...FREE_THINGS, ...SHOP_PROPS];
  const porch = obj(c.porch);
  const wear = obj(c.flair);
  const flair = Object.fromEntries(PAGE_SLOTS.map((k) => [k, inSlot(k).some((g) => g.id === `${k}:${wear[k]}`) || (k === "perch" && typeof wear[k] === "string" && wear[k].startsWith("c-") && critter(wear[k].slice(2))) ? wear[k] : EMPTY_FLAIR[k]])) as Flair;
  const pack = obj(c.kit);
  const kit: Kit = { pack: inSlot("pack").some((g) => g.id === `pack:${pack.pack}`) ? String(pack.pack) : EMPTY_KIT.pack, main: hex(pack.main, EMPTY_KIT.main), flap: hex(pack.flap, EMPTY_KIT.flap), patch: ROAD.includes(String(pack.patch)) ? String(pack.patch) : "", home: pack.home === true, ...(typeof pack.lv === "number" && pack.lv > 1 && { lv: Math.min(5, Math.trunc(pack.lv)) }) };
  return {
    bubble: hex(c.bubble, ""),
    sky: oneOf(c.sky, SKIES) ?? EMPTY_LOOK.sky,
    ink: oneOf(c.ink, INKS) ?? EMPTY_LOOK.ink,
    font: oneOf(c.font, FONTS) ?? "moon",
    pet: oneOf(c.pet, PETS) ?? "",
    motto: tidy(c.motto, 60),
    about: tidy(c.about, 280),
    song: tidy(c.song, 80),
    mini: carry(readMini(c.mini), flair, kit),
    flair,
    kit,
    card: Object.fromEntries(CARD_SLOTS.map((k) => [k, inSlot(k).some((g) => g.id === `${k}:${card[k]}`) ? card[k] : EMPTY_CARD[k]])) as Card,
    porch: Object.fromEntries(PORCH_SLOTS.map((k) => [k, inSlot(k).some((g) => g.id === `${k}:${porch[k]}`) ? porch[k] : EMPTY_PORCH[k]])) as Porch,
    clock: readClock(c.clock),
    home: readHouse(c.home),
    show: c.show === "photo" ? "photo" : "mini",
    herd: (Array.isArray(c.herd) ? c.herd : []).filter((k): k is string => k === "none" || PETS.includes(k as string)).filter((k, i, a) => a.indexOf(k) === i).slice(0, MAX_HERD),
    things: withBoard((Array.isArray(c.things) ? c.things : START_THINGS).slice(0, MAX_THINGS + 1).flatMap((raw): Thing[] => {
      const s = obj(raw);
      const k = oneOf(s.k, all);
      const c = hex(s.c, "");
      return k ? [{ k, x: near(s.x, -REACH, REACH, 0, 100), z: near(s.z, -12, REACH, 0, 100), r: near(s.r, 0, 360, 0, 1), s: near(s.s, 0.5, 1.7, 1, 100), ...(c && { c }) }] : [];
    })),
    lines: readLines(c.lines),
  };
}
/** Notes are for people, not for links. */
export function readNote(v: unknown) {
  const s = tidy(v, 200);
  return s && !/https?:|www\.|\b[\w-]+\.(com|net|org|gg|io|xyz|ru|link|me|co)\b/i.test(s) ? s : "";
}
export function readDoor(v: unknown) {
  const c = obj(v);
  const email = tidy(c.email, 254).toLowerCase();
  const username = tidy(c.username, 40).replace(/^@/, "").toLowerCase();
  const password = typeof c.password === "string" ? c.password.normalize("NFKC") : "";
  return {
    do: String(c.do ?? ""),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : "",
    username: /^[a-z0-9_]{3,20}$/.test(username) ? username : "",
    password: password.length >= 8 && password.length <= 200 ? password : "",
    /** "Keep me signed in". Off means this visit only. */
    keep: c.keep !== false,
    code: tidy(c.code, 12).replace(/\D/g, ""),
    key: tidy(c.key, 60).toUpperCase().replace(/[^A-Z0-9]/g, ""),
  };
}
/** Brent's own names. Only somebody with the owner code can sign up as one of these. */
export const BRENTS = ["brent", "masterbrent", "fancybannock", "fancybannock_"];
/** Names that would fool people. */
export const TAKEN = ["tyrone", "tyronebot", ...BRENTS, "admin", "moonsquad", "moon_squad", "owner", "support", "staff", "mod", ...ALL_NAMES, ...DOOR_NAMES];
