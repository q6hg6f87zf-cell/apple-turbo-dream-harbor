import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { lookFor, moonOver, nightAt, sunHeight, turned, type Heaven } from "../../app/skymap";
import type { Sql } from "../db";
import { join, leaveForGood, makeOwner, meet, openSession, putSetting, readFolks, readHome, readPage, saveLook, saveProfile, saveSettings, whoIs, type Account } from "./accounts.server";
import { bright, BUBBLE_PICKS, comingUp, DESIGNS, easter, inkOn, isPale, mayHang, MOVING, PLACE_BACKS, readBackdrop, SEASONS, seasonOn, TINT_PICKS, TONES } from "./backdrop";
import { dayOf, readBag, START_BAG, statsOf } from "./bag";
import { listen, speak } from "./fire.server";
import { GOODS, owns } from "./goods";
import { loadMedia, saveMedia } from "./media.server";
import { doIt } from "./purse.server";
import { backLine, dropRole, fireBack, firstRole, forgetBack, giveRole, readRoles, saveRole, setFireBack } from "./roles.server";
import { readSettings, START_SETTINGS } from "./settings";
import { readLook } from "./shape";
import { facts } from "./talk.server";
import { homeDay, homeZone } from "./zone";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(async () => { forgetBack(); await pg.exec("truncate squad_account, squad_try, squad_setting, squad_role, squad_say cascade"); });
after(() => pg.close());
async function person(username: string, more: object = {}): Promise<() => Promise<Account>> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off", ...more })).ok);
  await meet(sql, await me());
  return me;
}
const pic = (n = 80) => Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(n, 7)]).toString("base64");
const R = Math.PI / 180;

test("the campfire's year: every date lands on the right picture, Easter included", () => {
  assert.deepEqual([2026, 2027, 2028, 2029, 2030, 2038].map(easter), ["2026-04-05", "2027-03-28", "2028-04-16", "2029-04-01", "2030-04-21", "2038-04-25"]);
  for (const [day, want] of [["2026-12-31", ""], ["2027-01-01", "jan"], ["2027-01-31", "jan"], ["2027-02-01", "feb"], ["2027-02-14", "feb"], ["2027-02-28", "feb"], ["2028-02-29", "feb"], ["2027-03-01", "mar"], ["2027-03-17", "mar"], ["2027-03-20", "mar"], ["2027-03-21", "apr"], ["2027-03-28", "apr"], ["2027-04-09", "apr"], ["2027-04-10", "master"], ["2027-04-11", "apr"], ["2027-04-30", "apr"], ["2027-05-01", ""], ["2027-08-15", ""], ["2028-03-31", "mar"], ["2028-04-01", "apr"], ["2028-04-10", "master"]]) assert.equal(seasonOn(day), want, day);
  // Whatever the year, he gets his birthday and St. Patrick gets his.
  for (let y = 2026; y < 2100; y += 1) { assert.equal(seasonOn(`${y}-04-10`), "master"); assert.equal(seasonOn(`${y}-03-17`), "mar", String(y)); assert.equal(seasonOn(easter(y)), easter(y).endsWith("04-10") ? "master" : "apr", String(y)); }
  assert.deepEqual(comingUp("2026-12-28", 6).map((x) => [x.id, x.from]), [["jan", "2027-01-01"], ["feb", "2027-02-01"], ["mar", "2027-03-01"], ["apr", "2027-03-21"], ["master", "2027-04-10"], ["apr", "2027-04-11"]]);
  for (const s of SEASONS) for (const f of ["", "-w", "-s"]) assert.ok(existsSync(path(ROOT, `public/camp/${s.id}${f}.webp`)), s.id + f);
});

test("Brent's clock: Alberta stopped changing it, whatever the machine thinks", () => {
  const at = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: homeZone(Date.parse(iso)), hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(Date.parse(iso));
  assert.equal(at("2026-07-01T18:00:00Z"), "12:00");
  assert.equal(at("2026-12-28T22:00:00Z"), "16:00");
  assert.equal(at("2027-07-01T18:00:00Z"), "12:00");
  assert.equal(homeDay(Date.parse("2027-04-10T05:59:00Z")), "2027-04-09");
  assert.equal(homeDay(Date.parse("2027-04-10T06:00:00Z")), "2027-04-10");
  assert.equal(dayOf(Date.parse("2027-04-11T05:59:59Z")), "2027-04-10");
});

test("what comes in is checked, and only what's theirs goes up", () => {
  assert.equal(readBackdrop(null), null);
  assert.equal(readBackdrop({ k: "javascript:alert(1)" }), null);
  assert.equal(readBackdrop({ k: "photo" }), null);
  assert.equal(readBackdrop({ k: "photo", photo: "../../etc" }), null);
  assert.deepEqual(readBackdrop({ k: "ridge", c: "red", c2: "url(x)" }), { k: "ridge", c: TONES[0][1], c2: TONES[0][2] });
  assert.deepEqual(readBackdrop({ k: "ridge", c: "#AABBCC", c2: "#001122", photo: "x", nope: 1 }), { k: "ridge", c: "#aabbcc", c2: "#001122" });
  assert.deepEqual(readBackdrop({ k: "place:lake", dim: 900, blur: -4 }), { k: "place:lake", dim: 80 });
  assert.equal(readBackdrop({ k: "place:nowhere" }), null);
  const s = readSettings({ icons: "round", tint: "blue", wallHome: { k: "moon" }, wallFire: { k: "season:nope" } });
  assert.deepEqual([s.icons, s.tint, s.wallHome, s.wallFire], ["now", TINT_PICKS[0], { k: "moon" }, null]);
  assert.deepEqual(readSettings({}), START_SETTINGS);
  const none = statsOf(START_BAG, { points: 0, lives: 0, owner: false });
  for (const [k] of [...DESIGNS, ...MOVING]) assert.ok(mayHang({ k }, none), k);
  for (const k of ["stars", "aurora", "lanterns", ...PLACE_BACKS, "season:jan"]) { assert.ok(!mayHang({ k }, none), k); assert.ok(mayHang({ k }, { ...none, owner: true }), k); }
  const some = statsOf(readBag({ ...START_BAG, got: ["backdrop:stars"], been: { pines: 3, lake: 2 } }), { points: 0, lives: 0, owner: false });
  assert.ok(mayHang({ k: "stars" }, some) && mayHang({ k: "place:pines" }, some));
  assert.ok(!mayHang({ k: "place:lake" }, some) && !mayHang({ k: "aurora" }, some));
  assert.equal(PLACE_BACKS.length, 24);
  for (const k of PLACE_BACKS) for (const f of ["", "s-"]) assert.ok(existsSync(path(ROOT, `public/places/tall/${f}${k.slice(6)}.webp`)), k);
  for (const g of GOODS.filter((x) => x.slot === "backdrop")) assert.ok(existsSync(path(ROOT, `public/camp/w-${g.id.slice(9)}.webp`)), g.id);
});

test("words can be read on any colour anybody picks", () => {
  const ratio = (a: string, b: string) => { const [x, y] = [bright(a), bright(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const c of BUBBLE_PICKS) assert.ok(ratio(c, inkOn(c)) >= 4.5, `${c} ${ratio(c, inkOn(c))}`);
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) { const c = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`; assert.ok(ratio(c, inkOn(c)) >= 4, `${c} ${ratio(c, inkOn(c)).toFixed(2)}`); }
  assert.deepEqual(TONES.filter(([, c, c2]) => isPale({ k: "fade", c, c2 })).map(([n]) => n), ["Sand", "Snow"]);
});

test("the stars over their town are where they really are", async () => {
  // Jean Meeus, Astronomical Algorithms, example 13.b: Venus from Washington, 10 April 1987, 19:21 UT.
  const [alt, az] = lookFor(347.3193375, -6.719892, turned(Date.UTC(1987, 3, 10, 19, 21), -77.065556), 38.921389);
  assert.ok(Math.abs(alt / R - 15.1249) < 0.05, String(alt / R));
  assert.ok(Math.abs((((az / R) % 360) + 360) % 360 - 248.0337) < 0.05, String(az / R));
  // The pole star sits as high as you are north, all night long.
  for (const h of [0, 6, 12]) assert.ok(Math.abs(lookFor(37.95, 89.26, turned(Date.UTC(2026, 11, 28, h), -114), 55)[0] / R - 55) < 0.8);
  const here = { lat: 55.2, lon: -118.8 };
  // Orion's due south late on a December evening up here, and nowhere to be seen in the small hours of a June one.
  const orion = lookFor(84.05, -1.2, turned(Date.UTC(2026, 11, 29, 7), here.lon), here.lat);
  assert.ok(orion[0] / R > 25 && Math.abs(Math.abs(orion[1] / R) - 180) < 20, JSON.stringify(orion.map((v) => v / R)));
  assert.ok(lookFor(84.05, -1.2, turned(Date.UTC(2026, 5, 21, 8), here.lon), here.lat)[0] < 0);
  // Four in the afternoon in late December: the sun's nearly down, and it waits for the dark.
  const now = Date.UTC(2026, 11, 28, 22);
  assert.ok(sunHeight(now, here) > 0 && sunHeight(now, here) < 12);
  const dark = nightAt(now, here);
  assert.ok(dark > now + 2 * 36e5 && dark < now + 5 * 36e5 && sunHeight(dark, here) < -14);
  assert.equal(nightAt(dark + 36e5, here), dark + 36e5);
  // It was full on the 24th, so it's four or five days past that.
  const { phase } = moonOver(now, here);
  assert.ok(phase > 225 && phase < 252, String(phase));
  // Midsummer in the far north never gets dark, and that mustn't go round for ever.
  assert.ok(Number.isFinite(nightAt(Date.UTC(2026, 5, 21, 12), { lat: 69, lon: -133 })));
  const map = JSON.parse(await readFile(path(ROOT, "src/app/starmap.json"), "utf8")) as Heaven;
  assert.ok(map.s.length % 4 === 0 && map.s.length / 4 > 1000 && map.c.length > 85);
  for (const c of map.c) { assert.ok(c.n.length === 3 && c.n.every(Boolean) && c.l.every((l) => l.length >= 4 && l.length % 2 === 0), c.id); }
  // The stars in a figure are stars in the sky, not somewhere near one.
  const uma = map.c.find((c) => c.id === "UMa")!;
  assert.equal(uma.n[0], "Big Dipper");
  assert.match(await readFile(path(ROOT, "public/licenses.txt"), "utf8"), /Olaf Frohn/);
});

test("settings keep only wallpapers they own, and a photo goes when it's taken down", async () => {
  const ann = await person("ann");
  const set = async (s: object) => saveSettings(sql, await ann(), s);
  assert.equal((await set({ wallHome: { k: "stars" } })).wallHome, null);
  assert.equal((await set({ wallHome: { k: "season:master" } })).wallHome, null);
  assert.deepEqual((await set({ wallHome: { k: "plaid", c: "#111111", c2: "#222222" }, icons: "glass" })).wallHome, { k: "plaid", c: "#111111", c2: "#222222" });
  // Changing one thing leaves the rest alone.
  assert.deepEqual([(await set({ lang: "es" })).icons, (await ann()).settings.wallHome?.k], ["glass", "plaid"]);
  await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb)", [(await ann()).id, JSON.stringify({ ...START_BAG, dust: 500 })]);
  assert.ok((await doIt(sql, await ann(), { do: "buy", item: "backdrop:stars" })).ok);
  assert.equal((await set({ wallHome: { k: "stars" } })).wallHome?.k, "stars");
  assert.ok(owns("backdrop:stars", statsOf(readBag({ ...START_BAG, got: ["backdrop:stars"] }), { points: 0, lives: 0, owner: false })));

  const bob = await person("bob");
  const one = (await saveMedia(sql, await ann(), { data: pic(), paper: true }))!;
  const kept = (await saveMedia(sql, await ann(), { data: pic(90) }))!;
  await set({ wallHome: { k: "photo", photo: one, dim: 30 }, wallChat: { k: "photo", photo: kept } });
  assert.ok(await loadMedia(sql, one, (await ann()).id));
  assert.equal(await loadMedia(sql, one, (await bob()).id), null, "nobody else can open it");
  await set({ wallHome: { k: "moon" }, wallChat: null });
  assert.equal(await loadMedia(sql, one, (await ann()).id), null, "it went with the wallpaper");
  assert.ok(await loadMedia(sql, kept, (await ann()).id), "a picture that was already hers stays hers");
  const h = await readHome(sql, await ann());
  assert.ok(h.state === "in" && h.spot && h.spot.name === "Alberta" && Math.abs(h.spot.lat - 54) < 3 && h.roles.length === 0);
});

test("the campfire follows the calendar until Brent says otherwise", async () => {
  const ann = await person("ann"), brent = await person("brent");
  await makeOwner(sql, (await brent()).id);
  const feb = Date.UTC(2027, 1, 14, 20), aug = Date.UTC(2027, 7, 1, 20);
  assert.deepEqual(await fireBack(sql, feb), { auto: true, back: { k: "season:feb" } });
  assert.deepEqual(await fireBack(sql, Date.UTC(2027, 3, 10, 20)), { auto: true, back: { k: "season:master" } });
  assert.deepEqual(await fireBack(sql, aug), { auto: true, back: null });
  assert.equal(await setFireBack(sql, await ann(), { k: "season:master" }), false, "only Brent");
  assert.equal(await setFireBack(sql, await brent(), { k: "nonsense" }), false);
  assert.ok(await setFireBack(sql, await brent(), { k: "season:master" }));
  assert.deepEqual(await fireBack(sql, aug), { auto: false, back: { k: "season:master" } });
  assert.deepEqual([(await listen(sql, await ann())).back, (await listen(sql, await ann())).auto], [{ k: "season:master" }, false]);
  assert.match(await backLine(sql), /Master Brent.*Brent put up himself/);
  // His own photo: everybody can open it while it's up, and nobody can once it's down.
  const photo = (await saveMedia(sql, await brent(), { data: pic(), paper: true }))!;
  const hers = (await saveMedia(sql, await ann(), { data: pic(), paper: true }))!;
  assert.equal(await setFireBack(sql, await brent(), { k: "photo", photo: hers }), false, "not somebody else's");
  assert.equal(await loadMedia(sql, photo, (await ann()).id), null);
  assert.ok(await setFireBack(sql, await brent(), { k: "photo", photo }));
  assert.ok(await loadMedia(sql, photo, (await ann()).id));
  assert.ok(await setFireBack(sql, await brent(), null));
  assert.deepEqual(await fireBack(sql, feb), { auto: false, back: null });
  assert.equal(await loadMedia(sql, photo, (await ann()).id), null);
  assert.ok(await setFireBack(sql, await brent(), "calendar"));
  assert.deepEqual(await fireBack(sql, feb), { auto: true, back: { k: "season:feb" } });
  // Something odd in the drawer is just the fire, never a broken page.
  await putSetting(sql, "fire-back", { auto: false, back: { k: "x" } }); forgetBack();
  assert.deepEqual(await fireBack(sql, feb), { auto: false, back: null });
});

test("roles: he makes them, he gives them, and they show beside the name", async () => {
  const ann = await person("ann"), bob = await person("bob");
  assert.equal(await saveRole(sql, { name: "  ", color: "#4a9aff" }), "name");
  assert.equal(await saveRole(sql, { name: "Mod", color: "blue" }), "name");
  assert.equal(await saveRole(sql, { name: "Moderator", color: "#4A9AFF" }), "ok");
  assert.equal(await saveRole(sql, { name: "moderator", color: "#4a9aff" }), "taken");
  assert.equal(await saveRole(sql, { name: "<b>Night\u202eOwl</b>", color: "#8a7aff" }), "ok");
  const [mod, owl] = await readRoles(sql);
  assert.deepEqual([mod.name, mod.color, owl.name], ["Moderator", "#4a9aff", "b Night Owl /b"]);
  assert.equal(await giveRole(sql, mod.id, "nobody", true), "nobody");
  assert.equal(await giveRole(sql, 99, "ann", true), "nobody");
  assert.equal(await giveRole(sql, owl.id, "ann", true), "ok");
  assert.equal(await giveRole(sql, mod.id, "ann", true), "ok");
  assert.equal(await giveRole(sql, mod.id, "ann", true), "ok", "twice is the same as once");
  await saveLook(sql, await ann(), { ...(await ann()).look, bubble: "#2AC8D8" });
  await speak(sql, await ann(), "Evening, all.", null);
  await speak(sql, await bob(), "Evening.", null);
  const [a, b] = (await listen(sql, await bob())).said;
  assert.deepEqual([a.from?.role, a.from?.bubble], [{ n: "Moderator", c: "#4a9aff" }, "#2ac8d8"]);
  assert.deepEqual([b.from?.role, b.from?.bubble], [undefined, undefined]);
  // The one that's higher on his list is the one people see.
  await firstRole(sql, owl.id);
  assert.deepEqual((await readRoles(sql)).map((r) => r.id), [owl.id, mod.id]);
  assert.equal((await listen(sql, await bob())).said[0].from?.role?.n, "b Night Owl /b");
  assert.deepEqual((await readPage(sql, await bob(), "ann"))!.roles.map((r) => r.n), ["b Night Owl /b", "Moderator"]);
  assert.equal((await readFolks(sql)).find((f) => f.username === "ann")!.roles!.length, 2);
  assert.match(await facts(sql, await ann(), "hello"), /Brent's given them the roles b Night Owl \/b, Moderator/);
  assert.match(await facts(sql, await bob(), "who's ann?"), /ann \(@ann\)[^\n]*Moderator/);
  // Nobody can give themselves one, or slip one in through their page.
  const sly = await saveLook(sql, await bob(), { ...(await bob()).look, roles: [{ n: "Founder", c: "#ffffff" }], bubble: "url(//x)" });
  assert.ok(!("roles" in sly) && sly.bubble === "" && readLook({ bubble: "#12345" }).bubble === "");
  assert.deepEqual((await readPage(sql, await ann(), "bob"))!.roles, []);
  // Four's plenty.
  for (const n of ["One", "Two", "Three"]) await saveRole(sql, { name: n, color: "#ffffff" });
  const more = (await readRoles(sql)).slice(2);
  assert.deepEqual([await giveRole(sql, more[0].id, "ann", true), await giveRole(sql, more[1].id, "ann", true), await giveRole(sql, more[2].id, "ann", true)], ["ok", "ok", "enough"]);
  assert.equal(await giveRole(sql, owl.id, "ann", false), "ok");
  assert.equal(await saveRole(sql, { id: mod.id, name: "Porch Boss", color: "#ff5a7a" }), "ok");
  assert.equal((await readPage(sql, await bob(), "ann"))!.roles[0].n, "Porch Boss");
  assert.ok(await dropRole(sql, mod.id));
  assert.ok(!(await readPage(sql, await bob(), "ann"))!.roles.some((r) => r.n === "Porch Boss"));
  await leaveForGood(sql, (await ann()).id);
  assert.equal(Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_role_who"))[0].n), 0);
});
