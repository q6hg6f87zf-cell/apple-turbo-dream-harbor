import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { inSlot, item, type Stats } from "./goods";
import { fitTune, hum, LINES, long, LONGEST, loops, MAX_LINES, MAX_POINTS, NOTES, readLines, stonesOn, tidyLine } from "./land";
import { carries, knows } from "./manual";
import { nameOf } from "./play";
import { dress, EMPTY_LOOK, FREE_THINGS, MAX_THINGS, readLook, SHOP_PROPS } from "./shape";

const ROOT = join(import.meta.dirname, "../../..");
const poor: Stats = { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, hop: 0, maps: 0, got: [], owner: false };

test("a place saved before any of this opens exactly as it was", () => {
  const old = { sky: "ember", porch: { place: "pines", border: "wood", air: "snow" }, things: [{ k: "lantern", x: 4.71, z: -3.02, r: 210, s: 1.3 }, { k: "stump", x: -5.9, z: 1, r: 0, s: 0.5 }, { k: "board", x: 3, z: 3, r: 10, s: 1 }] };
  const look = readLook(old);
  assert.deepEqual(look.things, old.things);
  assert.deepEqual(look.lines, []);
  assert.deepEqual(readLook(JSON.parse(JSON.stringify(look))), look, "and saving it again changes nothing");
});
test("thirty-two things and the board, in any colour that's really a colour", () => {
  const things = Array.from({ length: 60 }, (_, i) => ({ k: "lantern", x: i / 10, z: 0, r: 0, s: 1, c: i % 2 ? "#FF8800" : "red; background:url(x)" }));
  const look = readLook({ things });
  assert.equal(look.things.length, MAX_THINGS + 1);
  assert.equal(MAX_THINGS, 32);
  assert.deepEqual([look.things[0].c, look.things[1].c], [undefined, "#ff8800"]);
  assert.ok(!("c" in look.things[0]), "nothing's written down for one that hasn't been painted");
});
test("lines: only real ones, never too many, too long or off the map", () => {
  assert.deepEqual(readLines("nope"), []);
  assert.deepEqual(readLines([{ k: "lava", p: [0, 0, 1, 1] }, { k: "stones", p: [0, 0] }, { k: "stones", p: [0, 0, Number.NaN, 1, "2", 2] }, null]), []);
  const [l] = readLines([{ k: "stones", p: [0, 0, 99, 99], c: "#ABCDEF", x: 1 }]);
  assert.deepEqual(l, { k: "stones", p: [0, 0, 7.5, 7.5], c: "#abcdef" });
  assert.equal(readLines(Array.from({ length: 40 }, () => ({ k: "stones", p: [0, 0, 1, 0] }))).length, MAX_LINES);
  const all = readLines(Array.from({ length: 12 }, () => ({ k: "stones", p: [-7, 0, 7, 0] })));
  assert.ok(all.reduce((n, x) => n + long(x.p), 0) <= LONGEST);
  assert.ok(readLines([{ k: "stones", p: Array.from({ length: 900 }, (_, i) => (i % 2 ? 0 : i / 130)) }])[0].p.length <= MAX_POINTS * 2);
});
test("a tune fits its stones, keeps what was written, and plays only notes there are", () => {
  const p = [0, 0, 2.3, 0];
  assert.equal(stonesOn(p), 6);
  assert.equal(readLines([{ k: "chime", p, n: "07x9" }])[0].n?.slice(0, 2), "07");
  assert.equal(readLines([{ k: "chime", p }])[0].n?.length, 6);
  assert.match(hum(64, 3), /^[0-7]{64}$/);
  assert.equal(fitTune("1234567", 4), "1234");
  assert.equal(new Set(NOTES).size, 8);
});
test("what a finger draws comes out smooth, short and joined up when it nearly was", () => {
  const ring: number[] = [], shaky: number[] = [];
  for (let i = 0; i <= 200; i += 1) { const a = (i / 200) * Math.PI * 1.93; ring.push(Math.cos(a) * 3, Math.sin(a) * 3); }
  for (let i = 0; i < 150; i += 1) shaky.push(i * 0.04, Math.sin(i * 0.05) + (i % 2 ? 0.02 : -0.02));
  const [r, s] = [tidyLine(ring), tidyLine(shaky)];
  assert.ok(loops(r), "a circle that nearly closed is closed");
  assert.ok(r.length <= MAX_POINTS * 2 && s.length <= MAX_POINTS * 2 && s.length < shaky.length / 4);
  assert.ok(Math.abs(long(r) - Math.PI * 6) < 1.2 && !loops(s));
  assert.deepEqual(tidyLine([1, 1, 1.01, 1]), []);
  assert.deepEqual(readLines([{ k: "track", p: r }])[0].p, r, "and it's saved as it was built");
});
test("everybody can draw something for nothing, and the rest is only there if it's theirs", () => {
  const look = readLook({ ...EMPTY_LOOK, things: [{ k: "hill", x: 1, z: 1, r: 0, s: 1 }], lines: ["stones", "chime", "creek"].map((k) => ({ k, p: [0, 0, 2, 0] })) });
  assert.deepEqual(dress(look, poor).lines.map((l) => l.k), ["stones", "chime"]);
  assert.deepEqual(dress(look, poor).things.map((t) => t.k), ["hill", "board"]);
  assert.deepEqual(dress(look, { ...poor, got: ["line:creek"] }).lines.map((l) => l.k), ["stones", "chime", "creek"]);
  assert.ok(FREE_THINGS.includes("hill"), "the land's free, and so is the shape of it");
});
test("every path has a picture, a name, something to roll on and a sketch in the Store", () => {
  const scene = readFileSync(join(ROOT, "src/scene/lines.js"), "utf8");
  for (const k of LINES) { assert.ok(existsSync(join(ROOT, `public/things/l-${k}.webp`)), k); assert.ok(item(`line:${k}`)?.name, k); assert.match(scene, new RegExp(`\\b${k}: \\{ w:`), k); }
  const paint = readFileSync(join(ROOT, "src/scene/paintjob.js"), "utf8");
  for (const k of [...SHOP_PROPS, ...FREE_THINGS]) if (k !== "hill") assert.match(paint, new RegExp(`\\b${k}: \\['#`), `${nameOf(k)} can't be painted`);
  assert.ok(inSlot("line").filter((g) => !g.need.free).every((g) => (g.need.dust ?? 0) >= 120), "the good ones cost quite a bit");
});
test("Tyrone knows about all of it", () => {
  const said = knows("how do I drive Georgie and draw a creek?");
  assert.match(said, /thumb down anywhere/);
  assert.match(knows("what paths are there in the store and how much are they, dust?"), /Creek/);
  assert.ok(carries);
});
