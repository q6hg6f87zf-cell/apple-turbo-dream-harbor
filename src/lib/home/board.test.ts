import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { hands, thin } from "../../app/hands";
import { join, meet, openSession, saveProfile, whoIs } from "./accounts.server";
import { play, readBag, START_BAG, statsOf, type Bag, type Facts } from "./bag";
import { boardBrief, drawerOf, hasBit, MOST_PINS, picsOn, readBoard, START_BOARD, wordsOf, type Board } from "./board";
import { readWall, saveWall, stickOn, takeDown, unstick } from "./board.server";
import { CRAFTS } from "./crafts";
import { CRITTERS, inSlot } from "./goods";
import { kinOf, LOOKS } from "./growth";
import { allDone, delivered, LETTERS, lettersBrief, nextPart } from "./letters";
import { carries, knows, MANUAL } from "./manual";
import { loadMedia, saveMedia } from "./media.server";
import { EMPTY_LOOK, readLook, withBoard } from "./shape";
import { LETTER_DUST, PLACES } from "./trips";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => { await pg.waitReady; const dir = path(ROOT, "migrations"); for (const f of (await readdir(dir)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(dir, f), "utf8")); await pg.exec(await readFile(path(dir, "0032_boards.sql"), "utf8")); });
beforeEach(() => pg.exec("truncate squad_account cascade"));
after(() => pg.close());
async function rider(username: string, owner = false) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = async () => (await whoIs(sql, token))!;
  const r = await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, noTiktok: true, country: "CA", region: "Alberta", map: "off" });
  assert.ok(r.ok);
  await meet(sql, await me());
  if (owner) await sql.query("update squad_account set is_owner = true where id = $1", [made.id]);
  return { id: made.id, me };
}
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const under = hands(() => [100, 40], 1000, 1000);
const facts = (owner = false): Facts => ({ points: 0, lives: 0, sessions: [], drop: null, owner, seed: "x" });
const bag = (b: Partial<Bag> = {}) => readBag({ ...START_BAG, ...b });
const drawer = (b: Partial<Bag> = {}, owner = false) => drawerOf(bag(b), statsOf(bag(b), { points: 0, lives: 0, owner }));
const note = (id: number, text: string, more: object = {}) => ({ id, k: "note", text, paper: "sticky", c: "#ffd95a", font: "Caveat", ink: "pencil", ic: "#2b2230", x: 500, y: 500, s: 1, r: 0, ...more });

test("a board only ever comes out with things they own on it, inside the lines", () => {
  const b = readBoard({ base: "sky", edge: "gilt", hold: "wax", lights: "lanterns", all: [
    note(1, "hi", { paper: "moon", ink: "neon", x: 99999, y: -400, s: 900, r: 1 }), note(1, "same number"), note(2, "see https://bad.example.com/x and evil.ru now", { font: "Comic Sans" }),
    { id: 3, k: "bit", g: "critter:little-moon", x: 1, y: 1, s: 1, r: 0 }, { id: 4, k: "bit", g: "critter:porch-cat", x: 1, y: 1, s: 1, r: 0 }, { id: 5, k: "bit", g: "made:7", x: 1, y: 1, s: 1, r: 0 }, { id: 6, k: "bit", g: "keep:lake", x: 1, y: 1, s: 1, r: 0 },
    { id: 7, k: "line", ink: "gold", c: "red", w: 999, p: [1.4, 2.6, "x", 5, 9] }, { id: 8, k: "pic", m: "../../etc", w: 1, h: 1 }, { id: 9, k: "bit", g: "me", x: 5, y: 5, s: 1, r: 0 }, null, 7, { id: 10, k: "script" },
  ] }, drawer({ critters: { "porch-cat": 1 } }));
  assert.deepEqual([b.base, b.edge, b.hold, b.lights], ["cork", "pine", "tacks", "none"]);
  assert.deepEqual(b.all.map((u) => u.id), [1, 2, 4, 7, 9]);
  const [one, two] = b.all;
  assert.ok(one.k === "note" && one.paper === "sticky" && one.ink === "pencil" && one.x === 1000 && one.y === 0 && one.s === 8);
  assert.ok(two.k === "note" && two.font === "Caveat" && !/http|\.ru|example/.test(two.text));
  assert.deepEqual(b.all[3], { id: 7, k: "line", ink: "pencil", c: "#2b2230", w: 90, p: [1, 3, 0, 5] });
  assert.equal(readBoard({ base: "sky", edge: "gilt", hold: "wax", lights: "lanterns", all: [] }, drawer({}, true)).base, "sky");
  assert.deepEqual(readBoard(null, drawer()), START_BOARD);
  assert.deepEqual(readBoard(START_BOARD, drawer()), START_BOARD);
  assert.deepEqual(readBoard(b, drawer({ critters: { "porch-cat": 1 } })), b);
});
test("a board can't be filled past what a phone can hold", () => {
  const lots = readBoard({ all: [...Array.from({ length: 300 }, (_, i) => note(i + 1, "x")), ...Array.from({ length: 300 }, (_, i) => ({ id: 1000 + i, k: "line", ink: "pencil", c: "#000000", w: 5, p: Array.from({ length: 1600 }, () => 5) }))] }, drawer());
  assert.equal(lots.all.filter((u) => u.k !== "line").length, MOST_PINS);
  assert.ok(lots.all.reduce((n, u) => n + (u.k === "line" ? u.p.length / 2 : 0), 0) <= 9000);
  assert.ok(JSON.stringify(lots).length < 250_000);
  assert.equal([...wordsOf("🌕".repeat(500), 240)].length, 240);
});
test("their things: keepsakes after three trips, patches after two, counters always", () => {
  const d = drawer({ been: { lake: 3, peaks: 2 }, cards: { "lake-1": "" }, made: [{ id: 4, k: "flake", seed: 9, at: 0, e: "" }] });
  assert.deepEqual(["keep:lake", "keep:peaks", "patch:peaks", "patch:farm", "card:lake-1", "card:lake-2", "made:4", "made:5", "live:critters", "live:money", "me"].map((g) => hasBit(g, d)), [true, false, true, false, true, false, true, false, true, false, true]);
});
test("Georgie makes one thing at a time, it costs what it says, and it's his when it's done", () => {
  const t0 = Date.UTC(2026, 11, 28, 18);
  const b0 = bag({ dust: 20 });
  const go = play(b0, { do: "make", k: "medal", of: "" }, facts(), t0, 0.42);
  assert.ok(go.ok && go.bag.dust === 12 && go.bag.making?.k === "medal");
  const b1 = readBag(JSON.parse(JSON.stringify(go.bag)));
  assert.deepEqual(b1.making, go.bag.making);
  assert.deepEqual(play(b1, { do: "make", k: "flake", of: "" }, facts(), t0, 0.1), { ok: false, error: "already" });
  assert.deepEqual(play(b1, { do: "made" }, facts(), t0 + 60_000, 0.1), { ok: false, error: "nothing" });
  const done = play(b1, { do: "made" }, facts(), t0 + 31 * 60_000, 0.1);
  assert.ok(done.ok && done.bag.making === null && done.bag.made.length === 1 && done.gave.made?.id === 1 && done.bag.xp > b1.xp);
  assert.deepEqual(readBag(JSON.parse(JSON.stringify(done.bag))).made, done.bag.made);
  assert.deepEqual(play(b0, { do: "make", k: "portrait", of: "porch-cat" }, facts(), t0, 0.1), { ok: false, error: "locked" });
  assert.deepEqual(play(b0, { do: "make", k: "map", of: "" }, facts(), t0, 0.1), { ok: false, error: "locked" });
  assert.deepEqual(play(bag({ dust: 1 }), { do: "make", k: "strings", of: "" }, facts(), t0, 0.1), { ok: false, error: "dust" });
  const p = play(bag({ dust: 50, critters: { "porch-cat": 1 } }), { do: "make", k: "portrait", of: "porch-cat" }, facts(), t0, 0.1);
  assert.ok(p.ok && p.bag.making?.e === "porch-cat");
  const toss = play(done.bag, { do: "toss", id: 1 }, facts(), t0, 0.1);
  assert.ok(toss.ok && !toss.bag.made.length);
  assert.equal(new Set(CRAFTS.map((c) => c.id)).size, 12);
});
test("every place has a letter, told in three trips, and it's only delivered once", () => {
  assert.deepEqual(LETTERS.map((l) => l.place).sort(), PLACES.map((p) => p.id).sort());
  for (const l of LETTERS) { assert.equal(l.chapters.length, 3); for (const c of l.chapters) assert.ok(c.why.length > 40 && c.end.length > 60 && c.title); assert.ok(l.letter && l.after && l.keep.name && l.keep.about); assert.ok(!/—/.test(JSON.stringify(l)), l.place); }
  let b = bag({ dust: 0, trips: 1, been: { pines: 3 } });
  const t0 = Date.UTC(2026, 11, 28, 18);
  const parts: (number | undefined)[] = [];
  const dust: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const at = t0 + i * 86_400_000;
    const go = play(b, { do: "trip", to: "lake", pal: "", h: 1, pack: "satchel" }, facts(), at, 0.5);
    assert.ok(go.ok);
    const home = play(go.bag, { do: "home" }, facts(), at + 3_700_000, 0.5);
    assert.ok(home.ok);
    parts.push(home.gave.part); dust.push(home.gave.dust!); b = home.bag;
  }
  assert.deepEqual(parts, [1, 2, 3, undefined]);
  assert.equal(dust[2] - dust[3], LETTER_DUST);
  assert.deepEqual([nextPart({}, "lake"), nextPart({ lake: 2 }, "lake"), nextPart(b.been, "lake")], [0, 2, null]);
  assert.equal(delivered(b.been).length, 2);
  assert.equal(allDone(Object.fromEntries(PLACES.map((p) => [p.id, 3]))), true);
});
test("Tyrone knows how the letters are going, and never gives away what they haven't got to", () => {
  const otto = LETTERS.find((l) => l.place === "lake")!;
  const some = lettersBrief({ lake: 1 }, "lake");
  assert.ok(some.includes(otto.chapters[0].end) && some.includes(otto.chapters[1].why) && !some.includes(otto.chapters[1].end) && !some.includes(otto.letter) && !some.includes("thirteenth, which"));
  assert.ok(lettersBrief({ lake: 3 }).includes(otto.letter));
  assert.ok(!lettersBrief({}).includes("Otto"));
  const all = lettersBrief(Object.fromEntries(PLACES.map((p) => [p.id, 3])));
  assert.ok(all.includes("Look after him"));
  const mine = carries(bag({ been: { lake: 1 }, making: { k: "flake", at: 0, back: Date.now() + 5e5, seed: 1, e: "" } }), statsOf(bag(), { points: 0, lives: 0, owner: false }), "");
  assert.ok(/paper snowflake/.test(mine) && mine.includes("GEORGIE'S LETTERS"));
});
test("he can explain boards, letters, crafts and growing critters, in any of the three languages", () => {
  for (const q of ["how does my bulletin board work", "cómo uso el tablón", "comment marche le babillard"]) assert.ok(knows(q).includes("Rub out only takes off"), q);
  assert.ok(/keepsakes people gave him/.test(knows("who are the letters for")));
  for (const q of ["why is chapter 3 locked", "cómo mejoro la mochila", "comment améliorer son sac", "what are sun glass and pearls for"]) assert.ok(/There are five levels/.test(knows(q)) && knows(q).includes("Star iron".toLowerCase()), q);
  const at = carries(bag({ been: { pines: 3, lake: 3, village: 3, peaks: 3, farm: 1 }, finds: { amber: 9 }, gear: { "pack:satchel": 3, "keep:lake": 2 } }), statsOf(bag(), { points: 0, lives: 0, owner: false }), "");
  assert.ok(/chapters done 1\. Next stop is The farm, in chapter 2, The Low Country/.test(at) && at.includes("9 amber") && at.includes("Canvas satchel level 3") && at.includes("Half a song level 2"), at);
  assert.ok(LOOKS.length === 10 && knows("what do critters look like at level 8").includes(LOOKS[7].toLowerCase()));
  assert.ok(knows("what can georgie make").includes("paper cranes"));
  assert.ok(knows("make me a picture of a moose").includes("Nightkiln"));
  assert.ok(MANUAL.some((m) => m.id === "play.wall") && MANUAL.some((m) => m.id === "play.wallkit"));
  assert.equal(kinOf(0).level, 1);
});
test("everybody has exactly one board in their playground, and it can't be thrown away", () => {
  const n = (l: unknown) => readLook(l).things.filter((t) => t.k === "board").length;
  assert.equal(EMPTY_LOOK.things.filter((t) => t.k === "board").length, 1);
  assert.equal(n({}), 1); assert.equal(n({ things: [] }), 1);
  assert.equal(n({ things: [{ k: "board", x: 1, z: 1, r: 5, s: 1 }, { k: "board", x: 2, z: 1, r: 5, s: 1 }] }), 1);
  const moved = readLook({ things: [{ k: "board", x: 2, z: 1, r: 90, s: 1.2 }] }).things[0];
  assert.deepEqual(moved, { k: "board", x: 2, z: 1, r: 90, s: 1.2 });
  assert.equal(readLook({ things: Array.from({ length: 40 }, () => ({ k: "rocks", x: 0, z: 0, r: 0, s: 1 })) }).things.length <= 26, true);
  assert.notDeepEqual(withBoard([{ k: "rocks", x: -1.5, z: -2.7, r: 0, s: 1 }]).at(-1), withBoard([]).at(-1));
});
test("every surface, keepsake and craft has what it needs to be drawn", async () => {
  const src = await readFile(path(ROOT, "src/app/wallpaint.ts"), "utf8");
  const part = (from: string, to: string) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
  const has = (block: string, id: string) => new RegExp(`(^|[\\s{,])"?${id}"?(\\(|:)`, "m").test(block);
  for (const g of inSlot("base")) assert.ok(has(part("const BASE", "type Look3"), g.id.split(":")[1]), g.id);
  for (const g of inSlot("edge")) assert.ok(has(part("const EDGE", "// ---- the lights"), g.id.split(":")[1]), g.id);
  for (const g of inSlot("paper")) assert.ok(has(part("const PAPER", "export const paperHasColour"), g.id.split(":")[1]), g.id);
  for (const g of [...inSlot("lights"), ...inSlot("hold")].filter((x) => !["lights:none", "hold:tacks"].includes(x.id))) assert.ok(src.includes(`kind === "${g.id.split(":")[1]}"`), g.id);
  for (const c of CRAFTS) assert.ok(has(part("const MAKE", "export const madeSize"), c.id), c.id);
  for (const l of LETTERS) await access(path(ROOT, `public/keeps/${l.place}.webp`));
  assert.ok(CRITTERS.length > 0);
});
test("saving: two phones can't write over each other, and only your own pictures go up", async () => {
  const [a, b] = [await rider("anna"), await rider("bob")];
  const pic = await saveMedia(sql, await a.me(), { data: PNG, w: 1, h: 1 });
  const his = await saveMedia(sql, await b.me(), { data: PNG, w: 1, h: 1 });
  assert.ok(pic && his && pic !== "slow down");
  const w = (m: string | null, id = 1) => ({ id, k: "pic", m, w: 400, h: 300, look: "print", cap: "us", x: 300, y: 300, s: 1, r: 0 });
  const first = (await readWall(sql, await a.me()))!;
  assert.ok(first.me && first.fresh && first.rev === 0 && first.board.all.length === START_BOARD.all.length);
  // Nobody else can open it until it's up.
  assert.equal(await loadMedia(sql, pic, b.id), null);
  const r1 = await saveWall(sql, await a.me(), { ...START_BOARD, all: [w(pic), w(his, 2), w("not-a-real-id-at-all", 3), note(4, "ours")] }, 0);
  assert.ok(r1.ok && r1.rev === 1);
  assert.deepEqual(r1.board.all.map((u) => u.id), [1, 4]);
  assert.ok(await loadMedia(sql, pic, b.id));
  assert.equal(await loadMedia(sql, his!, a.id), null);
  assert.deepEqual(await saveWall(sql, await a.me(), START_BOARD, 0), { ok: false, error: "old" });
  const both = await Promise.all([1, 2].map(async (i) => saveWall(sql, await a.me(), { ...START_BOARD, all: [note(i, `phone ${i}`)] }, 1)));
  assert.equal(both.filter((x) => x.ok).length, 1);
  // It came down, so it's private again.
  assert.equal(await loadMedia(sql, pic, b.id), null);
  const seen = (await readWall(sql, await b.me(), "anna"))!;
  assert.ok(!seen.me && seen.board.all.length === 1 && seen.name === "anna");
  assert.equal(await readWall(sql, await b.me(), "nobody-here"), null);
});
test("visitors see what's up and not what's in the drawer, and a banned board can't be opened", async () => {
  const [a, b] = [await rider("anna"), await rider("bob")];
  await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb)", [a.id, JSON.stringify(bag({ made: [{ id: 1, k: "flake", seed: 5, at: 0, e: "" }, { id: 2, k: "medal", seed: 6, at: 0, e: "" }] }))]);
  const r = await saveWall(sql, await a.me(), { ...START_BOARD, all: [{ id: 1, k: "bit", g: "made:2", x: 5, y: 5, s: 1, r: 0 }] }, 0);
  assert.ok(r.ok && r.board.all.length === 1);
  assert.equal((await readWall(sql, await a.me()))!.made.length, 2);
  assert.deepEqual((await readWall(sql, await b.me(), "anna"))!.made.map((m) => m.id), [2]);
  await sql.query("update squad_account set banned = true where id = $1", [a.id]);
  assert.equal(await readWall(sql, await b.me(), "anna"), null);
});
test("stickers: one each, swapped or taken back, and never on your own", async () => {
  const [a, b, c] = [await rider("anna"), await rider("bob"), await rider("cyd")];
  assert.equal(await stickOn(sql, await a.me(), "anna", "heart"), "nobody");
  assert.equal(await stickOn(sql, await b.me(), "anna", "skull"), "nothing");
  assert.equal(await stickOn(sql, await b.me(), "anna", "heart"), "ok");
  assert.equal(await stickOn(sql, await b.me(), "anna", "wow"), "ok");
  assert.equal(await stickOn(sql, await c.me(), "anna", "boot"), "ok");
  const w = (await readWall(sql, await b.me(), "anna"))!;
  assert.deepEqual([w.stuck.length, w.mine], [2, "wow"]);
  assert.equal(await unstick(sql, await b.me(), "cyd"), false);
  assert.equal(await unstick(sql, await a.me(), "cyd"), true);
  assert.equal(await stickOn(sql, await b.me(), "anna", ""), "ok");
  assert.equal((await readWall(sql, await a.me()))!.stuck.length, 0);
});
test("only Brent can take something down off somebody else's board, and its picture goes private with it", async () => {
  const [a, b, boss] = [await rider("anna"), await rider("bob"), await rider("brent", true)];
  const pic = await saveMedia(sql, await a.me(), { data: PNG, w: 1, h: 1 });
  await saveWall(sql, await a.me(), { ...START_BOARD, all: [{ id: 1, k: "pic", m: pic, w: 400, h: 300, look: "plain", cap: "", x: 300, y: 300, s: 1, r: 0 }, note(2, "stays")] }, 0);
  assert.equal(await takeDown(sql, await b.me(), "anna", 1), false);
  assert.ok(await loadMedia(sql, pic!, b.id));
  assert.equal(await takeDown(sql, await boss.me(), "anna", 9), false);
  assert.equal(await takeDown(sql, await boss.me(), "anna", 1), true);
  assert.deepEqual((await readWall(sql, await b.me(), "anna"))!.board.all.map((u) => u.id), [2]);
  assert.equal(await loadMedia(sql, pic!, b.id), null);
  assert.equal(await takeDown(sql, await boss.me(), "anna", 2), true);
  assert.deepEqual((await readWall(sql, await b.me(), "anna"))!.board.all, []);
  // Leaving takes the board and its stickers with it.
  await sql.query("delete from squad_account where id = $1", [a.id]);
  assert.equal((await sql.query("select 1 from squad_wall")).length, 0);
});
test("what Tyrone's told about a board", () => {
  const b: Board = { ...START_BOARD, all: [...START_BOARD.all, note(9, "Dentist Thursday") as Board["all"][number]] };
  const s = boardBrief(b, { made: [] }, [{ u: "bo", name: "Bo", k: "wow", at: 0 }]);
  assert.ok(s.includes('"Dentist Thursday"') && s.includes("cork") && s.includes("Bo"));
  assert.deepEqual(picsOn(b), []);
});
test("a long pen stroke comes down to the points that matter", () => {
  const straight = Array.from({ length: 200 }, (_, i) => [i * 4, 100]).flat();
  assert.deepEqual(thin(straight), [0, 100, 796, 100]);
  const wave = Array.from({ length: 300 }, (_, i) => [i * 3, 400 + Math.sin(i / 14) * 90]).flat();
  const t = thin(wave);
  assert.ok(t.length < wave.length / 3 && t.length > 20 && t.every(Number.isInteger));
  assert.deepEqual([under.on({ x: 100, y: 100, s: 1, r: 0 }, [120, 110], 0), under.on({ x: 100, y: 100, s: 1, r: Math.PI / 2 }, [100, 145], 0), under.on({ x: 100, y: 100, s: 1, r: 0 }, [100, 145], 0)], [true, true, false]);
});
