import type { Bag } from "./bag";
import { patchesOf } from "./bag";
import type { Made } from "./crafts";
import { CRITTERS, inSlot, owns, type Slot, type Stats } from "./goods";
import { levelOf } from "./growth";
import { delivered, LETTERS } from "./letters";
import { CARDS, PLACES } from "./trips";

/**
 * Everybody's bulletin board. It stands in their playground, and it's one page: what it's made of, and everything on it in the
 * order it went up. The same list is painted on the board in the playground, on the big one people open, and in the picture they
 * can save, so there's only ever one board.
 */
export const BW = 1000;
export const BH = 1250;
export const BOARD_SLOTS = ["base", "edge", "hold", "lights"] as const;
export type BoardSlot = (typeof BOARD_SLOTS)[number];
type Put = { id: number; /** Where its middle is, how big, and how far it's turned. */ x: number; y: number; s: number; r: number };
export type Ink = "pencil" | "crayon" | "marker" | "chalk" | "paint" | "glitter" | "gold" | "neon";
export const INKS = inSlot("ink").map((g) => g.id.split(":")[1]) as Ink[];
export type Stroke = { id: number; k: "line"; ink: Ink; c: string; w: number; /** x, y, x, y. Whole numbers. */ p: number[]; rub?: true };
export type Note = Put & { k: "note"; text: string; paper: string; /** The paper's colour, where it has a choice. */ c: string; font: string; ink: Ink; /** What it's written in. */ ic: string };
export type Photo = Put & { k: "pic"; m: string; w: number; h: number; look: "print" | "plain" | "round" | "stamp"; cap: string };
/** Something of theirs: `made:3`, `keep:lake`, `card:lake-1`, `patch:lake`, `critter:porch-cat`, `live:critters` or `me`. */
export type Bit = Put & { k: "bit"; g: string };
export type Pin = Note | Photo | Bit;
export type Up = Stroke | Pin;
export type Board = Record<BoardSlot, string> & { all: Up[] };
export const PIC_LOOKS = ["print", "plain", "round", "stamp"] as const;
export const NOTE_FONTS = ["Caveat", "National Park", "Boldonse", "Pacifico", "Bungee", "Righteous", "Special Elite", "Kaushan Script", "Grandstander", "Playfair Display"];
/** Counters that keep themselves up to date. */
export const LIVE_BITS: Record<string, string> = { critters: "Critters found", letters: "Letters delivered", lives: "LIVEs joined", streak: "Days in a row", level: "Georgie's level", trips: "Trips taken" };
export type Live = Record<string, number>;
export const liveOf = (b: Bag, lives: number): Live => ({ critters: Object.keys(b.critters).length, letters: delivered(b.been).length, lives, streak: b.streak, level: levelOf(b.xp).level, trips: b.trips });
export const LIVE_MOST: Live = { critters: CRITTERS.length, letters: LETTERS.length };
export const MOST_PINS = 70;
export const MOST_STROKES = 260;
export const MOST_DOTS = 9000;
export const MOST_WORDS = 240;

/** What's up when nobody's touched it yet. Georgie got there first. */
export const START_BOARD: Board = {
  base: "cork", edge: "pine", hold: "tacks", lights: "none",
  all: [
    { id: 1, k: "bit", g: "me", x: 690, y: 470, s: 1.25, r: 0.06 },
    { id: 2, k: "note", text: "This is our wall. He put himself up first and he'd like it to stay that way.", paper: "sticky", c: "#ffd95a", font: "Caveat", ink: "pencil", ic: "#2b2230", x: 270, y: 330, s: 1.15, r: -0.07 },
    { id: 3, k: "bit", g: "live:critters", x: 290, y: 780, s: 1, r: 0.04 },
    { id: 4, k: "note", text: "Pin up anything you like", paper: "torn", c: "#fff6e4", font: "Caveat", ink: "pencil", ic: "#2b2230", x: 690, y: 960, s: 1, r: 0.05 },
  ],
};
/** What a board may be made with, from who's asking. */
export type Drawer = { stats: Stats; made: Made[]; been: Record<string, number>; cards: Record<string, string>; patches: string[] };
export const drawerOf = (b: Bag, stats: Stats): Drawer => ({ stats, made: b.made, been: b.been, cards: b.cards, patches: patchesOf(b) });
/** Whether something's theirs to put up. */
export function hasBit(g: string, d: Drawer): boolean {
  const [kind, id] = g.split(":");
  if (g === "me") return true;
  if (kind === "live") return id in LIVE_BITS;
  if (kind === "made") return d.made.some((m) => String(m.id) === id);
  if (kind === "keep") return PLACES.some((p) => p.id === id) && (d.stats.owner || (d.been[id] ?? 0) >= 3);
  if (kind === "card") return CARDS.some((c) => c.id === id) && (d.stats.owner || id in d.cards);
  if (kind === "patch") return PLACES.some((p) => p.id === id) && (d.stats.owner || d.patches.includes(id));
  return kind === "critter" && CRITTERS.some((c) => c.id === id) && (d.stats.owner || d.stats.critters.includes(id));
}
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;
const LINK = /\b(?:https?:\/\/|www\.)\S*|\b[\w-]+\.(?:com|net|org|gg|io|xyz|ru|link|me|co)\b\S*/gi;
/** Boards are for looking at, so nothing on one is a link. */
export const wordsOf = (v: unknown, most: number) => (typeof v === "string" ? [...v.replace(/\r\n?/g, "\n").replace(HIDDEN, "").replace(LINK, "").replace(/\n{4,}/g, "\n\n\n")].slice(0, most).join("") : "");
const num = (v: unknown, a: number, b: number, d: number, k = 100) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(b, Math.max(a, v)) * k) / k : d);
const colour = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
/** Whatever arrives, only a proper board comes out, with nothing on it they don't have. */
export function readBoard(v: unknown, d: Drawer): Board {
  if (!v || typeof v !== "object") return START_BOARD;
  const b = v as Record<string, unknown>;
  const has = (slot: Slot, k: unknown) => { const list = inSlot(slot); const id = `${slot}:${String(k)}`; return list.some((g) => g.id === id) && owns(id, d.stats) ? String(k) : list[0].id.split(":")[1]; };
  let pins = 0;
  let strokes = 0;
  let dots = 0;
  const seen = new Set<number>();
  const all = (Array.isArray(b.all) ? b.all : []).slice(0, MOST_PINS + MOST_STROKES + 40).flatMap((raw): Up[] => {
    const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const id = num(s.id, 1, 1e9, 0, 1);
    if (!id || seen.has(id)) return [];
    seen.add(id);
    if (s.k === "line") {
      const p = (Array.isArray(s.p) ? s.p : []).slice(0, 1600).map((n) => num(n, -80, 1400, 0, 1));
      if (p.length % 2) p.pop();
      if (p.length < 2 || (strokes += 1) > MOST_STROKES || (dots += p.length / 2) > MOST_DOTS) return [];
      return [{ id, k: "line", ink: has("ink", s.ink) as Ink, c: colour(s.c, "#2b2230"), w: num(s.w, 2, 90, 10, 10), p, ...(s.rub === true && { rub: true as const }) }];
    }
    const at = { id, x: num(s.x, 0, BW, BW / 2, 10), y: num(s.y, 0, BH, BH / 2, 10), s: num(s.s, 0.12, 8, 1, 1000), r: num(s.r, -20, 20, 0, 1000) };
    const pin = ((): Pin | null => {
      if (s.k === "note") return { ...at, k: "note", text: wordsOf(s.text, MOST_WORDS), paper: has("paper", s.paper), c: colour(s.c, "#ffd95a"), font: NOTE_FONTS.includes(String(s.font)) ? String(s.font) : NOTE_FONTS[0], ink: has("ink", s.ink) as Ink, ic: colour(s.ic, "#2b2230") };
      if (s.k === "pic") return /^[\w-]{6,40}$/.test(String(s.m)) ? { ...at, k: "pic", m: String(s.m), w: num(s.w, 40, 1600, 400, 1), h: num(s.h, 40, 1600, 400, 1), look: PIC_LOOKS.find((l) => l === s.look) ?? "print", cap: wordsOf(s.cap, 60).replace(/\n/g, " ") } : null;
      return s.k === "bit" && typeof s.g === "string" && hasBit(s.g, d) ? { ...at, k: "bit", g: s.g } : null;
    })();
    return pin && (pins += 1) <= MOST_PINS ? [pin] : [];
  });
  return { base: has("base", b.base), edge: has("edge", b.edge), hold: has("hold", b.hold), lights: has("lights", b.lights), all };
}
export const picsOn = (b: Board) => [...new Set(b.all.flatMap((u) => (u.k === "pic" ? [u.m] : [])))];

// ---- the ones visitors leave ----
export const STAMPS = ["heart", "star", "moon", "paw", "wow", "fire", "maple", "boot"] as const;
export type Stamp = (typeof STAMPS)[number];
export type Stuck = { u: string; name: string; k: Stamp; at: number };
export const isStamp = (v: unknown): v is Stamp => STAMPS.includes(v as Stamp);

/** What's up there, for Tyrone, when it's their own and it's just the two of them. */
export function boardBrief(b: Board, d: Pick<Drawer, "made">, stuck: Stuck[]): string {
  const n = (k: Up["k"]) => b.all.filter((u) => u.k === k).length;
  const said = b.all.flatMap((u) => (u.k === "note" && u.text.trim() ? [`"${u.text.replace(/\s+/g, " ").trim()}"`] : u.k === "pic" && u.cap ? [`a picture called "${u.cap}"`] : []));
  const name = (slot: BoardSlot) => inSlot(slot).find((g) => g.id === `${slot}:${b[slot]}`)?.name.toLowerCase();
  return `THEIR BULLETIN BOARD, in the playground. It's ${name("base")} with a frame of ${name("edge")}. On it: ${n("note")} notes, ${n("pic")} pictures, ${n("bit")} keepsakes and things Georgie made, ${n("line")} pen strokes.${said.length ? ` The words on it: ${said.join(", ").slice(0, 900)}.` : ""} Georgie's made ${d.made.length} things for it so far.${stuck.length ? ` Stickers left by ${stuck.slice(0, 6).map((s) => s.name).join(", ")}.` : ""}`;
}
