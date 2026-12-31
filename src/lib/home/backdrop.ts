import { ROAD } from "./journey";
import { owns, type Stats } from "./goods";

/** Wallpapers: what's behind the home screen, Tyrone's chat and the campfire. Shared by the page and the server. */
export type Backdrop = {
  /** "moon" is Tyrone's own moon, in 3D. The rest are flat. "place:lake" is somewhere Georgie's delivered to, "season:jan" is the campfire's. */
  k: string;
  /** The two colours it's painted in, for the ones that take them. */
  c?: string;
  c2?: string;
  /** Their own picture, by id. */
  photo?: string;
  /** How far it's turned down, 0 to 80, and how soft it is, 0 to 24. */
  dim?: number;
  blur?: number;
};
/** Flat designs. Every one takes any two colours. */
export const DESIGNS = [["plain", "Plain"], ["fade", "Fade"], ["glow", "Soft glow"], ["ridge", "Ridges"], ["moonrise", "Moonrise"], ["pinewood", "Pinewood"], ["waves", "Waves"], ["orbits", "Orbits"], ["contour", "Contours"], ["dots", "Dots"], ["plaid", "Plaid"], ["stripes", "Old stripes"]] as const;
/** The same, with something quiet moving in them. */
export const MOVING = [["shoot", "Shooting stars"], ["snowfall", "Quiet snow"], ["embers", "Embers"]] as const;
/** From the Store. */
export const BOUGHT = ["stars", "aurora", "lanterns"] as const;
export const TWO_TONE: string[] = [...DESIGNS, ...MOVING].map(([k]) => k);
export const TONES: [name: string, c: string, c2: string][] = [
  ["Midnight", "#0b1033", "#3a55c8"], ["Ember", "#250b14", "#d2562c"], ["Pine", "#07211d", "#2f9a68"], ["Plum", "#1a0d36", "#9a4ad8"], ["Lake", "#06203c", "#2aa6d8"], ["Rose", "#341028", "#ea6f98"],
  ["Slate", "#14181f", "#66758c"], ["Black", "#000000", "#3a3f4a"], ["Sand", "#ead9b8", "#c98f4e"], ["Snow", "#eef3fb", "#9fb6dc"],
];
export const PLACE_BACKS: string[] = ROAD.map((p) => `place:${p}`);

// ---- the campfire's year ----
export type Season = { id: string; name: string; when: string; /** What drifts over it. */ air: "flurry" | "hearts" | "gold" | "petals" | "confetti"; /** Where the fire is in the picture, tall and wide, from 0 to 1. */ fire: [tall: number, wide: number] };
export const SEASONS: Season[] = [
  { id: "jan", name: "The big freeze", when: "January", air: "flurry", fire: [0.748, 0.769] },
  { id: "feb", name: "The Valentine tree", when: "February", air: "hearts", fire: [0.748, 0.769] },
  { id: "mar", name: "End of the rainbow", when: "March, for St. Patrick's Day", air: "gold", fire: [0.748, 0.769] },
  { id: "apr", name: "Easter morning", when: "Easter and April", air: "petals", fire: [0.748, 0.769] },
  { id: "master", name: "Master Brent", when: "April 10", air: "confetti", fire: [0.754, 0.779] },
];
export const season = (k: string) => SEASONS.find((s) => k === `season:${s.id}`);
/** Easter Sunday, as "2027-03-28". */
export function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const l = (32 + 2 * e + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${y}-0${Math.floor(n / 31)}-${String((n % 31) + 1).padStart(2, "0")}`;
}
const back = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
/** Which one's up on a given day ("2027-04-10"), or "" when the fire's just the fire. Easter comes in a week ahead when it falls in March, but never on top of St. Patrick's Day. */
export function seasonOn(day: string): string {
  const y = Number(day.slice(0, 4)), md = day.slice(5);
  if (md === "04-10") return "master";
  if (md < "02") return "jan";
  if (md < "03") return "feb";
  const from = [back(easter(y), 7), `${y}-04-01`].sort()[0];
  const start = from < `${y}-03-18` ? `${y}-03-18` : from;
  if (md < "05") return day >= start ? "apr" : "mar";
  return "";
}
/** The next few turns of the calendar, for the desk: what comes up, and the day it does. */
export function comingUp(day: string, n = 5): { id: string; from: string }[] {
  const out: { id: string; from: string }[] = [];
  let was = seasonOn(day);
  for (let i = 1; i < 500 && out.length < n; i += 1) { const d = back(day, -i); const s = seasonOn(d); if (s !== was) { if (s) out.push({ id: s, from: d }); was = s; } }
  return out;
}

// ---- reading what comes in ----
const HEX = /^#[0-9a-f]{6}$/i;
const UUID = /^[\w-]{1,60}$/;
const between = (v: unknown, most: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(most, Math.max(0, v))) : d);
export function readBackdrop(v: unknown): Backdrop | null {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const k = String(b.k ?? "");
  const shade = () => { const dim = between(b.dim, 80, 0), blur = between(b.blur, 24, 0); return { ...(dim && { dim }), ...(blur && { blur }) }; };
  if (k === "moon") return { k };
  if (TWO_TONE.includes(k)) return typeof b.c === "string" && HEX.test(b.c) && typeof b.c2 === "string" && HEX.test(b.c2) ? { k, c: b.c.toLowerCase(), c2: b.c2.toLowerCase() } : { k, c: TONES[0][1], c2: TONES[0][2] };
  if (k === "photo") return typeof b.photo === "string" && UUID.test(b.photo) ? { k, photo: b.photo, ...shade() } : null;
  if ((BOUGHT as readonly string[]).includes(k) || PLACE_BACKS.includes(k) || season(k)) return { k, ...shade() };
  return null;
}
/** What a chat can have behind it for everybody in it. The Store's and the places are only ever for whoever's earned them. */
export const forBoth = (b: Backdrop | null) => b === null || b.k === "moon" || b.k === "photo" || TWO_TONE.includes(b.k);
/** Is it theirs to hang? Places come with their letter, the Store's with the dust. A season's only ever the campfire's, and Brent puts those up. */
export function mayHang(b: Backdrop, s: Pick<Stats, "owner"> & Stats): boolean {
  if (s.owner) return true;
  if ((BOUGHT as readonly string[]).includes(b.k)) return owns(`backdrop:${b.k}`, s);
  if (b.k.startsWith("place:")) return Boolean(s.letters?.includes(b.k.slice(6)));
  return !b.k.startsWith("season:");
}

// ---- colours you can read on ----
const lin = (n: number) => { const v = n / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** 0 is black, 1 is white. */
export const bright = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
/** Dark or light words on this colour, whichever is easier to read. */
export const inkOn = (hex: string) => (bright(hex) > 0.18 ? "#1a0f16" : "#fff6e2");
/** True when a wallpaper's pale enough that white names would vanish. */
export const isPale = (b: Backdrop | null) => Boolean(b?.c && TWO_TONE.includes(b.k) && bright(b.c) > 0.36);
export const isHex = (v: unknown): v is string => typeof v === "string" && HEX.test(v);

// ---- app icons ----
export const ICON_STYLES = [["now", "Moon Squad"], ["glass", "Glass"], ["tint", "Tinted"], ["flat", "Flat"]] as const;
export type IconStyle = (typeof ICON_STYLES)[number][0];
export const TINT_PICKS = ["#ffd98a", "#ff8a5a", "#ff7aa8", "#c08aff", "#7aa8ff", "#5ae0e8", "#5cffb0", "#e8eefc"];
/** What Brent offers for a message at the campfire. Any other colour works too. */
export const BUBBLE_PICKS = ["#ffb845", "#ff7a4a", "#ff5a7a", "#e07aff", "#8a7aff", "#4a9aff", "#2ac8d8", "#3ad08a", "#b8d84a", "#e8eefc", "#8a96ac", "#1f2433"];

// ---- roles ----
export type Role = { id: number; name: string; color: string };
export type Badge = { n: string; c: string };
export const MOST_ROLES = 16;
export const MOST_WORN = 4;
export const ROLE_IDEAS: [string, string][] = [["Moderator", "#4a9aff"], ["Regular", "#3ad08a"], ["Artist", "#e07aff"], ["Night Owl", "#8a7aff"], ["Egg Hunter", "#ffb845"]];
