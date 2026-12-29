import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { GOODS, HOUSE_SLOTS, inSlot, type Stats } from "./goods";
import { describeHouse, EMPTY_HOUSE, fitOf, fitOut, FITS, freeSpot, GROUPS, hasOne, INDOORS, MOST_PIECES, onShow, plans, readHouse, ROOM, takes, treasures, type House, type Piece } from "./house";
import { MEANT } from "./play";
import { dress, EMPTY_LOOK, readLook } from "./shape";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const NEW: Stats = { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, hop: 0, maps: 0, got: [], owner: false };
const BOSS: Stats = { ...NEW, owner: true };
const near = (a: number, b: number) => Math.abs(a - b) < 0.011;

test("everybody has a whole house from the first day, for nothing", () => {
  assert.deepEqual(fitOut(EMPTY_HOUSE, NEW), EMPTY_HOUSE);
  assert.deepEqual(readHouse(undefined), readHouse(EMPTY_HOUSE));
  assert.deepEqual(readHouse(readHouse(EMPTY_HOUSE)), readHouse(EMPTY_HOUSE));
  for (const s of HOUSE_SLOTS) assert.ok(inSlot(s).some((g) => g.need.free), `${s} has nothing free`);
  assert.ok(EMPTY_HOUSE.items.some((p) => p.k === "trunk"));
  assert.deepEqual(readLook({}).home, readHouse(undefined));
});
test("nobody can live in what they haven't got, however they ask for it", () => {
  const cheeky = { ...EMPTY_HOUSE, house: "castle", siding: "ice", floor: "galaxy", items: [{ k: "throne", x: 0, z: 0, r: 0 }, { k: "@arcade", x: 1, z: 1, r: 0 }, { k: "shelf", x: 0, z: 1.1, r: 0, w: "e", on: ["hat:crown", "critter:bull-moose", "keep:moon"] }] };
  const mine = dress(readLook({ ...EMPTY_LOOK, home: cheeky }), NEW).home;
  assert.deepEqual([mine.house, mine.siding, mine.floor], ["cabin", "logs", "pine"]);
  assert.deepEqual(mine.items.map((p) => p.k).sort(), ["shelf", "trunk"], "the chest's always there");
  assert.equal(mine.items.find((p) => p.k === "shelf")!.on, undefined);
  const his = dress(readLook({ ...EMPTY_LOOK, home: cheeky }), BOSS).home;
  assert.equal(his.house, "castle");
  assert.deepEqual(his.items.find((p) => p.k === "shelf")!.on, ["hat:crown", "critter:bull-moose", "keep:moon"]);
  const some = fitOut(readHouse(cheeky), { ...NEW, points: 20000, critters: ["bull-moose"], letters: ["lake"], got: ["house:castle"] });
  assert.equal(some.house, "castle");
  assert.deepEqual(some.items.find((p) => p.k === "shelf")!.on, ["hat:crown", "critter:bull-moose"]);
});
test("whatever a browser sends turns into a real house or into nothing", () => {
  for (const v of [null, 7, "house", [], { items: "all of them" }, { items: [null, 5, { k: "bomb" }, { k: "cot", x: 1e9, z: NaN, r: -40, c: "red" }] }, { house: "__proto__", wallpaint: "url(x)" }]) {
    const h = readHouse(v);
    assert.ok(h.items.length && h.items.every((p) => fitOf(p.k)));
    assert.match(h.wallpaint, /^#[0-9a-f]{6}$/);
    assert.ok(inSlot("house").some((g) => g.id === `house:${h.house}`));
    assert.deepEqual(readHouse(h), h);
  }
  const many = readHouse({ items: Array.from({ length: 500 }, () => ({ k: "stool", x: 0, z: 0, r: 0 })) });
  assert.ok(many.items.length <= MOST_PIECES && many.items.some((p) => p.k === "trunk"));
  assert.equal(readHouse({ items: [{ k: "trunk" }, { k: "trunk" }] }).items.length, 1);
  assert.ok(JSON.stringify(readHouse({ items: Array.from({ length: 500 }, () => ({ k: "cabinet", x: 0, z: 0, r: 0, c: "#aabbcc", on: Array(6).fill("critter:northern-lights-fox") })) })).length < 9000, "it can't be used to fill up the database");
});
test("everything stays inside the four walls, whichever way it's turned", () => {
  for (const k of [...Object.keys(FITS), ...INDOORS.map((i) => `@${i}`)]) for (const r of [0, 45, 90, 200]) for (const [x, z] of [[9, 9], [-9, -9], [0, 9]]) {
    const p = readHouse({ items: [{ k, x, z, r, w: "e" }] }).items.find((q) => q.k === k)!;
    const f = fitOf(k)!;
    if (f.wall) { assert.ok(Math.abs(p.x) + f.w / 2 <= ROOM.x + 0.011 && p.z - f.d / 2 >= 0.19, k); continue; }
    const a = (r * Math.PI) / 180, w = (Math.abs(Math.cos(a)) * f.w + Math.abs(Math.sin(a)) * f.d) / 2, d = (Math.abs(Math.sin(a)) * f.w + Math.abs(Math.cos(a)) * f.d) / 2;
    assert.ok(Math.abs(p.x) + w <= ROOM.x + 0.011 && Math.abs(p.z) + d <= ROOM.z + 0.011, `${k} at ${r}`);
  }
});
test("one of a thing is only ever out in one place, and racks only take what hangs on them", () => {
  const h = readHouse({ items: [{ k: "shelf", x: 0, z: 1.1, r: 0, w: "n", on: ["hat:toque", "hat:toque", "drop table"] }, { k: "hatstand", x: 1, z: 1, r: 0, on: ["back:guitar", "hat:toque", "hat:cowboy"] }, { k: "pegs", x: 0, z: 1.1, r: 0, w: "w", on: ["pack:ranger", "hat:santa"] }] });
  assert.deepEqual(h.items.slice(0, 3).map((p) => p.on), [["hat:toque"], ["", "", "hat:cowboy"], ["pack:ranger"]]);
  assert.deepEqual([...onShow(h)].sort(), ["hat:cowboy", "hat:toque", "pack:ranger"]);
  assert.ok(takes("shelf", "keep:lake") && !takes("hatstand", "keep:lake") && takes("packrack", "back:surf"));
});
test("what can go on show is what they've really got", () => {
  assert.deepEqual(treasures(NEW), []);
  assert.ok(!hasOne("hat:none", BOSS) && !hasOne("finish:gold", BOSS) && !hasOne("prop:swing", BOSS) && !hasOne("nothing", BOSS));
  const s: Stats = { ...NEW, critters: ["porch-cat"], letters: ["lake"], grown: ["rose"], got: ["hat:toque", "prop:radio"] };
  assert.deepEqual(treasures(s).flatMap((g) => g.ids), ["keep:lake", "critter:porch-cat", "hat:toque", "flower:rose", "prop:radio"].sort((a, b) => ["keep", "critter", "hat", "flower", "prop"].indexOf(a.split(":")[0]) - ["keep", "critter", "hat", "flower", "prop"].indexOf(b.split(":")[0])));
  const all = treasures(BOSS).flatMap((g) => g.ids);
  assert.ok(all.length > 100 && new Set(all).size === all.length && all.every((id) => hasOne(id, BOSS)));
});
test("new furniture finds a gap by itself, and never blocks the door", () => {
  let items: Piece[] = [];
  const hits = (a: Piece, b: Piece) => { const s = (p: Piece) => { const f = fitOf(p.k)!; return p.r % 180 === 90 ? [f.d, f.w] : [f.w, f.d]; }; const [p, q] = [s(a), s(b)]; return Math.abs(a.x - b.x) < (p[0] + q[0]) / 2 - 0.02 && Math.abs(a.z - b.z) < (p[1] + q[1]) / 2 - 0.02; };
  for (const k of ["hearth", "logbed", "trunk", "bookcase", "armchair", "crate", "stool", "stove", "fern", "floorlamp"]) { const p = freeSpot(items, k); assert.ok(!items.some((q) => hits(p, q)), k); assert.ok(!(Math.abs(p.x) < 0.5 && p.z > ROOM.z - 0.9), `${k} is in the doorway`); items = [...items, p]; }
  const walls = ["frame", "shelf", "mirror", "cuckoo"].reduce<Piece[]>((all, k) => [...all, freeSpot(all, k)], []);
  assert.equal(new Set(walls.map((p) => `${p.w}${p.x},${p.z}`)).size, 4);
});
test("the shop, the models, the pictures and the rules all agree", () => {
  const furn = read("src/scene/furnish.js"), house = read("src/scene/house.js"), paint = read("src/scene/house-paint.js"), size = read("src/scene/house-size.js");
  for (const [k, f] of Object.entries(FITS)) {
    const i = furn.indexOf(`\n  ${k}: `);
    assert.ok(i > 0, `no model for ${k}`);
    const row = furn.slice(i, furn.indexOf("\n", i + 1));
    const rug = row.match(/rug\('\w+', ([\d.]+), ([\d.]+)/);
    const n = (p: string) => Number(row.match(new RegExp(`\\b${p}: ([\\d.]+)`))?.[1]);
    const [w, d, h] = rug ? [Number(rug[1]), Number(rug[2]), 0] : [n("w"), n("d"), n("h")];
    assert.ok(near(w, f.w), `${k} is ${w} wide in the model and ${f.w} in the rules`);
    if (!f.wall) assert.ok(near(d, f.d), `${k}'s depth`); else assert.ok(near(h, f.d) || ["shelf", "pegs"].includes(k), `${k}'s height`);
    assert.equal((row.match(/spots: \[(\[.*?\])\]/)?.[1].match(/\[/g) ?? []).length, f.spots ?? 0, `${k}'s places`);
    assert.equal(row.match(/wants: '(\w+)'/)?.[1], f.wants, k);
    assert.ok(GOODS.some((g) => g.id === `furn:${k}`), `${k} isn't in the shop`);
    assert.equal(GROUPS.filter((g) => g.ks.includes(k)).length, k === "trunk" ? 0 : 1, `${k}'s shelf`);
  }
  for (const g of GOODS.filter((x) => x.slot === "furn")) assert.ok(FITS[g.id.slice(5)], g.id);
  for (const g of GOODS.filter((x) => x.slot === "furn" || (HOUSE_SLOTS as readonly string[]).includes(x.slot))) assert.ok(existsSync(path.join(ROOT, `public/house/${g.id.replace(":", "-")}.webp`)), `no picture of ${g.id}`);
  const has = (s: string, k: string) => new RegExp(`(^|[{,\\s])${k}(:|\\()`, "m").test(s);
  for (const s of ["siding", "roof", "wallpaper", "floor"] as const) for (const g of inSlot(s)) assert.ok(has(paint, g.id.split(":")[1]), g.id);
  for (const s of ["house", "door", "window"] as const) for (const g of inSlot(s)) assert.ok(has(house, g.id.split(":")[1]), g.id);
  for (const s of ["sill", "stoop", "topper", "glow", "ceiling"] as const) for (const g of inSlot(s)) if (!/:none$/.test(g.id)) assert.ok(house.includes(`'${g.id.split(":")[1]}'`), g.id);
  assert.match(size, new RegExp(`HX = ${(ROOM.x + 0.1).toFixed(1)}, HZ = ${(ROOM.z + 0.1).toFixed(1)}, WH = ${ROOM.y}`));
  assert.deepEqual(Object.keys(plans(EMPTY_HOUSE)).sort(), ["dado", "door", "doorpaint", "drape", "drapepaint", "floor", "floorpaint", "lamps", "light", "many", "paper", "paperpaint", "porch", "roof", "roofpaint", "shape", "siding", "sill", "top", "trim", "wallpaint", "window"]);
});
test("Georgie has something to say about every piece, and Tyrone can describe the place", () => {
  for (const k of Object.keys(FITS)) if (!fitOf(k)!.rug) assert.ok(MEANT[`h:${k}`], `nothing to say about ${k}`);
  const h: House = { ...EMPTY_HOUSE, items: [{ k: "shelf", x: 0, z: 1.1, r: 0, w: "e", on: ["hat:toque", "critter:alley-fox"] }] };
  assert.match(describeHouse(h), /log cabin; walls: logs[\s\S]*on show: Toque, Alley Fox/);
});
