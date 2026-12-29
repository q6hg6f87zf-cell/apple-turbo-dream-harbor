/**
 * Georgie's house: what it's built from, what's in it, and what's on show. It stands in the playground, and it's saved with
 * everything else about how somebody's page looks. The browser and the server share this file, so nobody can put up what isn't theirs.
 */
import { critter, CRITTERS, inSlot, item, owns, type HouseSlot, type Stats } from "./goods";
import { flower, FLOWERS } from "./garden";
import { ROAD } from "./journey";

/** Which wall something's on, looking in from the front door: the back, the front, and either side. */
export const SIDES = ["n", "s", "e", "w"] as const;
export type Side = (typeof SIDES)[number];
/**
 * One thing in the house. On the floor, x and z are metres from the middle of the room and r is which way it faces. On a wall, `w` says
 * which one, x is how far along and z is how high. `c` is its colour if they changed it, and `on` is what's sitting on it, a place at a time.
 */
export type Piece = { k: string; x: number; z: number; r: number; w?: Side; c?: string; on?: string[]; pic?: string };
/** Parts that come in any paint, and what each one's called. */
export const PAINTS = { wallpaint: "Walls", roofpaint: "Roof", doorpaint: "Door", trim: "Trim", paperpaint: "Walls", floorpaint: "Floor", drapepaint: "Curtains" } as const;
export type Paint = keyof typeof PAINTS;
export type House = Record<HouseSlot, string> & Record<Paint, string> & { /** Whether it's up at all. */ on: boolean; /** Two windows down each side, or one. */ many: 1 | 2; items: Piece[] };
/** What each part's called in `scene/house.js`, which doesn't know about shops. */
export const PART: Record<HouseSlot, string> = { house: "shape", siding: "siding", roof: "roof", door: "door", window: "window", sill: "sill", stoop: "porch", topper: "top", glow: "lamps", wallpaper: "paper", dado: "dado", floor: "floor", ceiling: "light", drape: "drape" };
export const HOUSE_PARTS = Object.keys(PART) as HouseSlot[];
/** How big the room is, from the middle to a wall. The same numbers are in scene/house-size.js. */
export const ROOM = { x: 2.2, z: 2.2, y: 1.95 };
export const MOST_PIECES = 36;

type Fit = { w: number; d: number; /** How many of their own things it holds. */ spots?: number; wall?: true; rug?: true; /** What part of it changes colour. */ tint?: string; /** What it's for, if it's fussy. */ wants?: "hat" | "back"; pic?: true };
/** How much room everything takes, and what it holds. The models are in scene/furnish.js and a test makes sure the two agree. */
export const FITS: Record<string, Fit> = {
  cot: { w: 0.9, d: 1.45, tint: "Blanket" }, logbed: { w: 1.12, d: 1.6, tint: "Quilt" }, canopy: { w: 1.2, d: 1.62, tint: "Curtains" }, moonbed: { w: 1.5, d: 1.1, tint: "Blanket" }, rocketbed: { w: 1.1, d: 1.9, tint: "Paint" }, cloudbed: { w: 1.3, d: 1.6, tint: "Blanket" }, bunk: { w: 1.05, d: 1.55, tint: "Blanket" },
  stool: { w: 0.46, d: 0.46 }, armchair: { w: 0.92, d: 0.86, tint: "Cloth" }, couch: { w: 1.7, d: 0.86, tint: "Cloth" }, beanbag: { w: 0.8, d: 0.8, tint: "Cloth" }, throne: { w: 0.86, d: 0.8, tint: "Cloth" }, bench: { w: 1.3, d: 0.5, tint: "Cushion" },
  crate: { w: 0.52, d: 0.46, spots: 1 }, roundtable: { w: 0.9, d: 0.9, tint: "Tablecloth", spots: 2 }, desk: { w: 1.1, d: 0.56, tint: "Paint", spots: 2 }, slabtable: { w: 1.2, d: 0.62, spots: 3 }, workbench: { w: 1.4, d: 0.6, spots: 3 },
  plinth: { w: 0.56, d: 0.56, spots: 1 }, bookcase: { w: 1, d: 0.34, tint: "Paint", spots: 5 }, cabinet: { w: 0.92, d: 0.36, tint: "Paint", spots: 6 }, hatstand: { w: 0.7, d: 0.7, spots: 5, wants: "hat" }, packrack: { w: 1.3, d: 0.4, spots: 3, wants: "back" }, trunk: { w: 0.92, d: 0.58, tint: "Paint" },
  floorlamp: { w: 0.44, d: 0.44, tint: "Shade" }, lavalamp: { w: 0.3, d: 0.3, tint: "Lava" }, starlamp: { w: 0.4, d: 0.4 }, candles: { w: 0.4, d: 0.36 }, treelamp: { w: 0.7, d: 0.7 },
  hearth: { w: 1.5, d: 0.52, spots: 3 }, stove: { w: 0.56, d: 0.56 },
  fern: { w: 0.5, d: 0.5 }, monstera: { w: 0.7, d: 0.7 }, pottree: { w: 0.72, d: 0.72 },
  gramophone: { w: 0.56, d: 0.5, tint: "Paint" }, piano: { w: 1.36, d: 0.6, tint: "Paint", spots: 2 }, fishtank: { w: 0.86, d: 0.44 }, easel: { w: 0.66, d: 0.6 }, cattower: { w: 0.72, d: 0.62, tint: "Cloth" }, kitchen: { w: 1.5, d: 0.6, tint: "Paint", spots: 1 }, fridge: { w: 0.62, d: 0.58, tint: "Paint" },
  braided: { w: 1.7, d: 1.7, rug: true, tint: "Wool" }, plaidrug: { w: 2, d: 1.3, rug: true, tint: "Wool" }, moonrug: { w: 1.6, d: 1.6, rug: true }, persian: { w: 2.1, d: 1.4, rug: true }, starrug: { w: 1.6, d: 1.6, rug: true, tint: "Wool" }, shaggy: { w: 1.5, d: 1.1, rug: true, tint: "Wool" },
  shelf: { w: 1, d: 0.2, wall: true, tint: "Paint", spots: 3 }, moonshelf: { w: 0.96, d: 0.96, wall: true, spots: 3 }, pegs: { w: 1.1, d: 0.3, wall: true, tint: "Paint", spots: 3, wants: "back" }, shadowbox: { w: 0.5, d: 0.5, wall: true, tint: "Paint", spots: 1 }, frame: { w: 0.74, d: 0.56, wall: true, tint: "Frame", pic: true }, mirror: { w: 0.6, d: 0.84, wall: true, tint: "Frame" }, cuckoo: { w: 0.5, d: 0.9, wall: true }, antlers: { w: 1, d: 0.66, wall: true, spots: 2, wants: "hat" }, garland: { w: 1.7, d: 0.36, wall: true }, snowshoes: { w: 0.8, d: 0.9, wall: true }, bigmap: { w: 1.24, d: 0.84, wall: true }, neonsign: { w: 0.84, d: 0.7, wall: true, tint: "Tube" }, ivy: { w: 0.8, d: 1.1, wall: true },
};
/** Everybody has these from the first day. */
export const FREE_PIECES = inSlot("furn").filter((g) => g.need.free).map((g) => g.id.slice(5));
/** Things from the yard that are just as happy indoors. They go in as "@radio". */
export const INDOORS = ["rocker", "chair", "radio", "guitar", "telescope", "arcade", "disco", "coffee", "trophy", "globe", "moonlamp", "xmastree", "pumpkin", "cactus", "barrel", "lantern", "birdhouse", "wagonwheel"];
const YARD: Fit = { w: 0.7, d: 0.7 };
export const fitOf = (k: string): Fit | undefined => (k.startsWith("@") ? (INDOORS.includes(k.slice(1)) ? YARD : undefined) : FITS[k]);
/** How the furniture's sorted when they're picking some. */
export const GROUPS: { name: string; ks: string[] }[] = [
  { name: "Beds", ks: ["cot", "logbed", "bunk", "canopy", "cloudbed", "rocketbed", "moonbed"] },
  { name: "Seats", ks: ["stool", "bench", "beanbag", "armchair", "couch", "throne"] },
  { name: "Tables", ks: ["crate", "slabtable", "roundtable", "desk", "workbench"] },
  { name: "For showing off", ks: ["shelf", "bookcase", "hatstand", "pegs", "packrack", "shadowbox", "cabinet", "moonshelf", "plinth"] },
  { name: "Lamps and fires", ks: ["candles", "floorlamp", "lavalamp", "starlamp", "treelamp", "neonsign", "stove", "hearth"] },
  { name: "Rugs", ks: ["braided", "plaidrug", "starrug", "shaggy", "moonrug", "persian"] },
  { name: "On the walls", ks: ["frame", "garland", "mirror", "snowshoes", "bigmap", "ivy", "cuckoo", "antlers"] },
  { name: "Plants", ks: ["fern", "monstera", "pottree"] },
  { name: "Something to do", ks: ["easel", "gramophone", "cattower", "kitchen", "fridge", "fishtank", "piano"] },
];

export const EMPTY_HOUSE: House = {
  on: true, house: "cabin", siding: "logs", roof: "shingle", door: "plank", window: "square", sill: "flowers", stoop: "step", topper: "chimney", glow: "porch",
  wallpaper: "board", dado: "none", floor: "pine", ceiling: "lantern", drape: "linen",
  wallpaint: "#c98a52", roofpaint: "#6a4a3a", doorpaint: "#b8402e", trim: "#f4e8d4", paperpaint: "#efdcb8", floorpaint: "#e8e0d4", drapepaint: "#c84a4a", many: 2,
  items: [
    { k: "braided", x: 0.1, z: 0.3, r: 0 }, { k: "cot", x: -1.7, z: -1.35, r: 0 }, { k: "trunk", x: 0.1, z: -1.85, r: 0 }, { k: "crate", x: -0.85, z: -1.9, r: 0 }, { k: "stool", x: 1.0, z: 0.55, r: 0 }, { k: "fern", x: 1.85, z: -1.85, r: 0 },
    { k: "shelf", x: 0, z: 1.12, r: 0, w: "e" }, { k: "frame", x: 0, z: 1.12, r: 0, w: "w", pic: "peaks" },
  ],
};

/** What can go on a shelf, and where its picture is. Everything here is something they've already got. */
export type Kind = "hat" | "top" | "back" | "wheel" | "pack" | "critter" | "keep" | "flower" | "prop";
/** Small enough to stand on a shelf. */
const SMALL = ["radio", "guitar", "trophy", "globe", "pumpkin", "cactus", "coffee", "moonlamp", "telescope", "ufo", "snowman", "mushrooms", "birdhouse", "flamingo", "arcade", "canoe"];
const SHOWN: Kind[] = ["hat", "top", "back", "wheel", "pack", "prop"];
/** Whether somebody's got this to put out. */
export function hasOne(id: string, s: Stats): boolean {
  const [kind, k] = id.split(":");
  if (kind === "critter") return Boolean(critter(k)) && (s.owner || s.critters.includes(k));
  if (kind === "keep") return ROAD.includes(k) && (s.owner || Boolean(s.letters?.includes(k)));
  if (kind === "flower") return Boolean(flower(k)) && (s.owner || Boolean(s.grown?.includes(k)));
  if (kind === "prop" && !SMALL.includes(k)) return false;
  return SHOWN.includes(kind as Kind) && k !== "none" && item(id) !== undefined && !item(id)!.need.free && owns(id, s);
}
/** Everything somebody could put on a shelf, a kind at a time. */
export function treasures(s: Stats): { name: string; ids: string[] }[] {
  const shop = (slot: "hat" | "top" | "back" | "wheel" | "pack" | "prop") => inSlot(slot).map((g) => g.id).filter((id) => hasOne(id, s));
  return [
    { name: "From his trips", ids: ROAD.map((p) => `keep:${p}`).filter((id) => hasOne(id, s)) },
    { name: "Critters", ids: (s.owner ? CRITTERS.map((c) => c.id) : s.critters).map((c) => `critter:${c}`).filter((id) => hasOne(id, s)) },
    { name: "Hats", ids: shop("hat") }, { name: "On his back", ids: shop("back") }, { name: "Packs", ids: shop("pack") }, { name: "Wheels", ids: shop("wheel") }, { name: "Antennas", ids: shop("top") },
    { name: "Flowers", ids: FLOWERS.map((f) => `flower:${f.id}`).filter((id) => hasOne(id, s)) },
    { name: "Little things", ids: shop("prop") },
  ].filter((g) => g.ids.length);
}
/** Whether it fits on this. A hat stand wants hats, and a rack wants something with straps. */
export const takes = (k: string, id: string) => { const w = fitOf(k)?.wants; const kind = id.split(":")[0]; return !w || (w === "hat" ? kind === "hat" : kind === "back" || kind === "pack"); };
/** Everything that's out on show anywhere in the house. */
export const onShow = (h: House) => new Set(h.items.flatMap((p) => p.on ?? []).filter(Boolean));

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100 : d);
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
/** Keeps something inside the room, whichever way it's turned. */
export function tuck(p: Piece): Piece {
  const f = fitOf(p.k)!;
  if (f.wall) return { ...p, x: num(p.x, -ROOM.x + f.w / 2, ROOM.x - f.w / 2, 0), z: num(p.z, 0.2 + f.d / 2, ROOM.y + 0.9, 1.1) };
  const a = (p.r * Math.PI) / 180, w = (Math.abs(Math.cos(a)) * f.w + Math.abs(Math.sin(a)) * f.d) / 2, d = (Math.abs(Math.sin(a)) * f.w + Math.abs(Math.cos(a)) * f.d) / 2;
  return { ...p, x: num(p.x, -ROOM.x + w, ROOM.x - w, 0), z: num(p.z, -ROOM.z + d, ROOM.z - d, 0) };
}
/** Takes whatever the browser sent and keeps only what could really be a house. */
export function readHouse(v: unknown): House {
  const c = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const h = { ...EMPTY_HOUSE, on: c.on !== false, many: c.many === 1 ? 1 : 2 } as House;
  for (const s of HOUSE_PARTS) if (inSlot(s).some((g) => g.id === `${s}:${c[s]}`)) h[s] = String(c[s]);
  for (const p of Object.keys(PAINTS) as Paint[]) h[p] = hex(c[p], EMPTY_HOUSE[p]);
  const seen = new Set<string>();
  const items = (Array.isArray(c.items) ? c.items : EMPTY_HOUSE.items).slice(0, MOST_PIECES + 1).flatMap((raw): Piece[] => {
    const q = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const k = String(q.k ?? "");
    const f = fitOf(k);
    if (!f || (k === "trunk" && seen.has("trunk"))) return [];
    if (k === "trunk") seen.add("trunk");
    const on = f.spots ? (Array.isArray(q.on) ? q.on : []).slice(0, f.spots).map((id) => { const s = typeof id === "string" && id.length < 40 && /^[a-z]+:[a-z0-9-]+$/.test(id) && takes(k, id) && !seen.has(id) ? id : ""; if (s) seen.add(s); return s; }) : [];
    while (on.length && !on[on.length - 1]) on.pop();
    const p: Piece = { k, x: num(q.x, -9, 9, 0), z: num(q.z, -9, 9, f.wall ? 1.1 : 0), r: f.wall ? 0 : num(q.r, 0, 360, 0) % 360 };
    if (f.wall) p.w = SIDES.find((s) => s === q.w) ?? "n";
    if (f.tint && hex(q.c, "")) p.c = hex(q.c, "");
    if (on.length) p.on = on;
    if (f.pic) p.pic = ROAD.includes(String(q.pic)) ? String(q.pic) : "peaks";
    return [tuck(p)];
  });
  h.items = withTrunk(items);
  return h;
}
/** The chest never leaves the house: everything he owns that isn't out is in it. */
export const withTrunk = (items: Piece[]): Piece[] => (items.some((p) => p.k === "trunk") ? items.slice(0, MOST_PIECES) : [...items.slice(0, MOST_PIECES - 1), tuck({ k: "trunk", x: 0.1, z: -1.85, r: 0 })]);
/** Takes down anything they haven't earned. The server runs this on every save. */
export function fitOut(h: House, s: Stats): House {
  const out = { ...h };
  for (const p of HOUSE_PARTS) if (!owns(`${p}:${h[p]}`, s)) out[p] = EMPTY_HOUSE[p];
  out.items = h.items.filter((p) => (p.k.startsWith("@") ? ["lantern", "barrel", "chair"].includes(p.k.slice(1)) || owns(`prop:${p.k.slice(1)}`, s) : owns(`furn:${p.k}`, s))).map((p) => { if (!p.on) return p; const on = p.on.map((id) => (id && hasOne(id, s) ? id : "")); while (on.length && !on[on.length - 1]) on.pop(); const { on: _, ...rest } = p; return on.length ? { ...rest, on } : rest; });
  return out;
}
/** The house in the words scene/house.js uses. */
export const plans = (h: House): Record<string, string | number> => ({ ...Object.fromEntries(HOUSE_PARTS.map((p) => [PART[p], h[p]])), ...Object.fromEntries(Object.keys(PAINTS).map((p) => [p, h[p as Paint]])), many: h.many });
/** How somebody'd describe it, for Tyrone. */
export function describeHouse(h: House): string {
  const n = (s: HouseSlot) => item(`${s}:${h[s]}`)?.name.toLowerCase() ?? "";
  const out = [...onShow(h)];
  if (!h.on) return "they've taken it down for now";
  return `${n("house")}; walls: ${n("siding")}; roof: ${n("roof")}; door: ${n("door")}; windows: ${n("window")}. Inside, walls: ${n("wallpaper")}; floor: ${n("floor")}; overhead: ${n("ceiling")}; furniture (${[...new Set(h.items.map((p) => (p.k.startsWith("@") ? item(`prop:${p.k.slice(1)}`) : item(`furn:${p.k}`))?.name.toLowerCase()))].join(", ")})${out.length ? `, and on show: ${out.slice(0, 14).map((id) => { const [k, v] = id.split(":"); return k === "critter" ? critter(v)?.name : k === "keep" ? `the keepsake from ${v}` : k === "flower" ? flower(v)?.name : item(id)?.name; }).join(", ")}` : ", nothing on show yet"}`;
}
/** Where a new piece goes: against a wall if there's a gap, in the open if there isn't, and never on top of something. */
export function freeSpot(items: Piece[], k: string): Piece {
  const f = fitOf(k)!;
  if (f.wall) {
    const busy = (w: Side, x: number, z: number) => items.some((p) => { const q = fitOf(p.k)!; return p.w === w && Math.abs(p.x - x) < (q.w + f.w) / 2 && Math.abs(p.z - z) < (q.d + f.d) / 2; });
    const z = Math.max(1.12, 0.25 + f.d / 2);
    for (const [w, x] of [["n", -1.45], ["n", 1.45], ["w", 0], ["e", 0], ["n", 0], ["s", -1.5], ["s", 1.5]] as [Side, number][]) for (const y of [z, z + 0.75]) if (!busy(w, x, y)) return tuck({ k, x, z: y, r: 0, w });
    return tuck({ k, x: 0, z, r: 0, w: "n" });
  }
  if (f.rug) return tuck({ k, x: 0, z: 0.3, r: 0 });
  const size = (q: Fit, r: number) => (r % 180 === 90 ? [q.d, q.w] : [q.w, q.d]);
  const busy = (x: number, z: number, r: number) => { const [w, d] = size(f, r); return items.some((p) => { const q = fitOf(p.k)!; if (q.wall || q.rug) return false; const [a, b] = size(q, Math.round(p.r / 90) * 90); return Math.abs(p.x - x) < (a + w) / 2 + 0.06 && Math.abs(p.z - z) < (b + d) / 2 + 0.06; }) || (Math.abs(x) < 0.5 + w / 2 && z + d / 2 > ROOM.z - 0.75); };
  const along = (half: number, lim: number) => Array.from({ length: 23 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.2).filter((v) => Math.abs(v) + half <= lim);
  for (const x of along(f.w / 2, ROOM.x)) if (!busy(x, -ROOM.z + f.d / 2, 0)) return tuck({ k, x, z: -ROOM.z + f.d / 2, r: 0 });
  for (const z of along(f.w / 2, ROOM.z)) { if (!busy(-ROOM.x + f.d / 2, z, 90)) return tuck({ k, x: -ROOM.x + f.d / 2, z, r: 90 }); if (!busy(ROOM.x - f.d / 2, z, 270)) return tuck({ k, x: ROOM.x - f.d / 2, z, r: 270 }); }
  for (const z of along(f.d / 2, ROOM.z)) for (const x of along(f.w / 2, ROOM.x)) if (!busy(x, z, 0)) return tuck({ k, x, z, r: 0 });
  return tuck({ k, x: 0, z: 0.8, r: 0 });
}
