import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { FAQ, search } from "../../app/faq";
import type { Sql } from "../db";
import { join, makeOwner, meet, openSession, readPage, saveProfile, visit, whoIs, type Account } from "./accounts.server";
import { dayOf, play, readBag, START_BAG, statsOf, waiting, type Facts } from "./bag";
import { CRITTERS, inSlot } from "./goods";
import { loadMedia, saveMedia } from "./media.server";
import { doIt, readPurse } from "./purse.server";
import { saveStory, stories } from "./stories.server";
import { helpOf, perkLine, TALES } from "./tales";
import { KINDS, LOCKED, readAsk, topicsOf } from "./tickets";
import { addToMine, answer, deskTickets, dropTicket, helpDots, knock, myTickets, openTicket, readDeskOne, readMine, setState } from "./tickets.server";
import { kinOf, levelOf, NO_SKILLS, SKILLS, spare, TOP_KIN, TOP_SKILL } from "./growth";
import { momentOf, MOMENTS } from "./moments";
import { dress, readLook } from "./shape";
import { nerve, ROAD } from "./journey";
import { away, CARDS, chance, haul, LENGTHS, oddsOf, PACKS, PLACES, route, settle, stopAt, type Crew, type Trip } from "./trips";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_setting, squad_ticket cascade"));
after(() => pg.close());
async function person(username: string): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "US", region: "Texas", map: "off" })).ok);
  await meet(sql, await me());
  return me();
}
const NOBODY: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "x" };
const PNG = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(80)]).toString("base64");

test("every critter has art, a story and a job, and every place has postcards", () => {
  for (const c of CRITTERS) {
    assert.ok(TALES[c.id]?.tale.length > 60 && TALES[c.id].job, c.id);
    assert.match(perkLine(c.id), new RegExp(`${helpOf(c.id)}%`), c.id);
    for (const f of [`public/critters/${c.id}.webp`, `public/critters/face/${c.id}.webp`]) assert.ok(existsSync(path(ROOT, f)), f);
  }
  assert.equal(Object.keys(TALES).length, CRITTERS.length);
  assert.equal(PLACES.length, 24);
  for (const p of PLACES) for (const f of [`public/places/${p.id}.webp`, `public/keeps/${p.id}.webp`, `public/far/s/${p.id}.webp`]) assert.ok(existsSync(path(ROOT, f)), f);
  for (const p of PLACES) assert.equal(CARDS.filter((c) => c.place === p.id).length, 2, p.id);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
});

test("Georgie goes, can't be hurried, and comes back with what he found", () => {
  const t0 = Date.parse("2026-12-27T18:00:00Z");
  const bag = readBag({ ...START_BAG, trips: 1, critters: { "black-wolf": 1 }, been: { pines: 2 } });
  const go = (b = bag, to = PLACES[0].id, pal = "") => play(b, { do: "trip", to, pal, h: 4, pack: "satchel" }, NOBODY, t0, 0.5);
  assert.deepEqual([go(bag, PLACES[1].id), go(bag, "narnia"), go(bag, PLACES[0].id, "bull-moose")].map((r) => !r.ok && r.error), ["locked", "locked", "locked"]);
  const out = go(bag, PLACES[0].id, "black-wolf");
  assert.ok(out.ok);
  // Close to home it's half the time, the wolf takes two fifths off that, and a canvas satchel's a tiny bit of help with everything.
  assert.equal(out.bag.trip!.back - t0, Math.round(4 * 3600_000 * 0.5 * (1 - 0.4 - 0.02)), "the wolf gets him home sooner");
  assert.ok(!go(out.bag).ok, "he can only be in one place");
  assert.equal(waiting(out.bag, NOBODY, t0 + 1000).home, false);
  assert.ok(!play(out.bag, { do: "home" }, NOBODY, out.bag.trip!.back - 1, 0.5).ok);
  const back = play(readBag(JSON.parse(JSON.stringify(out.bag))), { do: "home" }, NOBODY, out.bag.trip!.back + 9e9, 0.1);
  assert.ok(back.ok && back.bag.trip === null && back.bag.trips === 2 && back.gave.part === 3 && back.gave.find === "amber" && back.gave.dust! >= 14 && back.gave.stops!.every((x) => x.alone));
  assert.equal(back.gave.opened, PLACES[1].id, "a letter delivered opens the next place");
  assert.ok(!play(back.bag, { do: "home" }, NOBODY, t0 + 9e9, 0.1).ok, "and he can't come back twice");
  const early = play(out.bag, { do: "recall" }, NOBODY, t0 + 5, 0.5);
  assert.ok(early.ok && early.bag.dust === bag.dust && early.bag.trip === null);
});

const crew = (pal = "", more: Partial<Crew> = {}): Crew => ({ pal, kin: 1, pack: "satchel", packAt: 1, skills: NO_SKILLS, to: "peaks", charm: "", charmAt: 1, suit: 0, been: { peaks: 3 }, ...more });
const EXPERT = Object.fromEntries(SKILLS.map((k) => [k, TOP_SKILL])) as typeof NO_SKILLS;
let seed = 7;
const roll = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
test("what he finds is as likely as the screen says", () => {
  for (const [h, c] of [[1, crew()], [8, crew()], [8, crew("moon-jelly")], [4, crew("antenna-wisp", { kin: 6 })], [8, crew("", { pack: "crater", skills: { ...NO_SKILLS, courage: 5, curiosity: 3 } })]] as const) {
    const t: Trip = { to: "peaks", pal: c.pal, h, at: 0, back: 1, pack: c.pack, stops: [], charm: "", suit: 0 };
    const N = 20_000;
    let [eggs, cards, first] = [0, 0, 0];
    for (let i = 0; i < N; i += 1) { const r = haul(t, {}, c, roll()); eggs += Number(r.egg); cards += Number(Boolean(r.card)); first += Number(r.card?.id === "peaks-1"); }
    const o = oddsOf(h, c);
    assert.ok(Math.abs(eggs / N - o.egg) < 0.012, `${h}h ${c.pal} eggs ${eggs / N} not ${o.egg}`);
    assert.ok(Math.abs(cards / N - o.card) < 0.015, `${h}h ${c.pal} cards ${cards / N} not ${o.card}`);
    assert.ok(Math.abs(first / cards - 0.5) < 0.03, "both cards turn up as often");
  }
  assert.equal(haul({ to: "peaks", pal: "", h: 8, at: 0, back: 1, pack: "satchel", stops: [], charm: "", suit: 0 }, { "peaks-1": "", "peaks-2": "" }, crew(), 0.01).card, null, "never the same one twice");
  // Out and back all day long, a new Georgie finds a handful of eggs' worth. One who's learned everything there is does well, not wild.
  const best = (c: (pal: string) => Crew) => Math.max(...LENGTHS.flatMap((l) => ["", ...CRITTERS.map((x) => x.id)].flatMap((p) => Object.keys(PACKS).map((pack) => (oddsOf(l.h, { ...c(p), pack }).dust * 86_400_000) / away(l.h, { ...c(p), pack })))));
  assert.ok(best((p) => crew(p)) < 300, `${best((p) => crew(p))} dust a day`);
  assert.ok(best((p) => crew(p, { kin: TOP_KIN, skills: EXPERT })) < 520, `${best((p) => crew(p, { kin: TOP_KIN, skills: EXPERT }))} dust a day`);
});
test("on the way: two choices at a time, no peeking, and nothing's lost by leaving it to him", () => {
  assert.equal(new Set(MOMENTS.map((m) => m.id)).size, MOMENTS.length);
  for (const p of PLACES) assert.equal(MOMENTS.filter((m) => m.place === p.id).length, 2, p.id);
  for (const m of MOMENTS) assert.ok(SKILLS.includes(m.ways[0].skill) && SKILLS.includes(m.ways[1].skill) && m.ways[0].skill !== m.ways[1].skill && m.miss, m.id);
  for (const [h, n] of [[1, 1], [4, 2], [8, 3]] as const) for (const p of PLACES) for (let i = 0; i < 20; i += 1) { const r = route(p.id, h, roll()); assert.equal(r.length, n); assert.equal(new Set(r.map((x) => x.m)).size, n); assert.ok(r.every((x) => ["road", p.id].includes(x.m.replace(/-\d$/, "")))); }
  const t0 = Date.parse("2026-12-27T18:00:00Z");
  const out = play(readBag({ ...START_BAG, trips: 1, been: { village: 3 }, critters: { "alley-fox": 1 } }), { do: "trip", to: "peaks", pal: "alley-fox", h: 8, pack: "satchel" }, NOBODY, t0, 0.3);
  assert.ok(out.ok);
  const [b, t] = [out.bag, out.bag.trip!];
  assert.deepEqual([play(b, { do: "way", i: 0, pick: 0 }, NOBODY, t0 + 5, 0.1), play(b, { do: "way", i: 9, pick: 0 }, NOBODY, t.back - 1, 0.1), play(b, { do: "way", i: 0, pick: 0 }, NOBODY, t.back + 1, 0.1)].map((r) => !r.ok && r.error), ["nothing", "nothing", "nothing"]);
  const one = play(b, { do: "way", i: 0, pick: 1 }, NOBODY, stopAt(t, 0) + 1, 0.01);
  assert.ok(one.ok && one.gave.stop!.ok && one.gave.stop!.pick === 1 && !one.bag.trip!.stops[1].ok);
  assert.ok(!play(one.bag, { do: "way", i: 0, pick: 0 }, NOBODY, stopAt(t, 0) + 2, 0.01).ok, "no second goes");
  const home = play(readBag(JSON.parse(JSON.stringify(one.bag))), { do: "home" }, NOBODY, t.back, 0.42);
  assert.ok(home.ok && home.gave.stops!.length === 3 && !home.gave.stops![0].alone && home.gave.stops![1].alone && home.gave.xp! > 40 && home.gave.kin! > 30);
  assert.deepEqual([home.bag.been.peaks, home.bag.tales.length, home.bag.xp, home.bag.kin["alley-fox"]], [2, 1, home.gave.xp, home.gave.kin]);
  assert.equal(home.gave.grew, 2, "a long trip's enough for a first level");
  assert.ok(!statsOf({ ...home.bag, been: { peaks: 1 } }, NOBODY).patches!.includes("peaks") && statsOf({ ...home.bag, been: { peaks: 2 } }, NOBODY).patches!.includes("peaks"));
  // The chance on the button is the chance there is, and it's never hopeless or certain.
  const m = momentOf("peaks-1")!;
  for (const c of [crew(), crew("porcupine", { kin: 10, skills: EXPERT }), crew("", { skills: { ...NO_SKILLS, courage: 4 } })]) {
    let won = 0;
    for (let i = 0; i < 20_000; i += 1) won += Number(settle({ m: m.id }, 0, c, roll()).ok);
    assert.ok(Math.abs(won / 20_000 - chance("courage", c)) < 0.012 && chance("courage", c) >= nerve(c.to) && chance("courage", c) <= 0.95);
  }
});
test("getting better at things: points come from learning, and can't be spent twice", () => {
  assert.deepEqual([levelOf(0).level, levelOf(29).level, levelOf(30).level, levelOf(70).level, levelOf(1e9).level], [0, 0, 1, 2, 50]);
  assert.deepEqual([kinOf(0).level, kinOf(20).level, kinOf(59).level, kinOf(60).level, kinOf(900).level, kinOf(1e9).level], [1, 2, 2, 3, 10, 10]);
  const b = readBag({ ...START_BAG, xp: 71 });
  assert.equal(spare(b.xp, b.skills), 2);
  const one = play(b, { do: "learn", skill: "kindness" }, NOBODY, 0, 0);
  assert.ok(one.ok && one.bag.skills.kindness === 1);
  const two = one.ok ? play(one.bag, { do: "learn", skill: "kindness" }, NOBODY, 0, 0) : one;
  assert.ok(two.ok && !play(two.bag, { do: "learn", skill: "speed" }, NOBODY, 0, 0).ok);
  assert.ok(!play(readBag({ ...START_BAG, xp: 1e6, skills: EXPERT }), { do: "learn", skill: "speed" }, NOBODY, 0, 0).ok, "ten's the top");
  assert.deepEqual(readBag({ skills: { speed: 99, magic: 4 }, kin: { "alley-fox": 5, dragon: 9 }, been: { peaks: 2, narnia: 4 }, tales: [{ to: "narnia" }] } as never).skills, { ...NO_SKILLS, speed: 10 });
});
test("packs: only the ones they own, only patches they've earned, and it stays off at home unless they say", () => {
  const s = { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, hop: 0, maps: 0, got: [] as string[], owner: false, patches: ["lake"] };
  const want = readLook({ kit: { pack: "chest", main: "#112233", flap: "red", patch: "lake", home: true } });
  assert.deepEqual(want.kit, { pack: "chest", main: "#112233", flap: "#6a3a20", patch: "lake", home: true });
  assert.deepEqual([dress(want, s).kit.pack, dress(want, { ...s, got: ["pack:chest"] }).kit.pack, dress(want, { ...s, patches: [] }).kit.patch], ["satchel", "chest", ""]);
  assert.equal(dress(want, s).mini.kit?.main, "#112233");
  assert.equal(dress(readLook({ ...want, kit: { ...want.kit, home: false } }), s).mini.kit, undefined);
  assert.ok(!play(readBag(START_BAG), { do: "trip", to: "peaks", pal: "", h: 1, pack: "chest" }, NOBODY, 0, 0.5).ok, "and not on a trip either");
});

test("a visit is one porch a day, seen by whoever lives there", async () => {
  const [a, b, c] = [await person("ada_m"), await person("bo_rae"), await person("cy_dee")];
  const day = dayOf(Date.now());
  assert.deepEqual([await visit(sql, a, "bo_rae", day), await visit(sql, a, "cy_dee", day), await visit(sql, a, "ada_m", day), await visit(sql, a, "nobody_x", day)], ["ok", "already", "nobody", "nobody"]);
  assert.deepEqual((await readPage(sql, b, "bo_rae"))!.guests.map((g) => g.u), ["ada_m"]);
  assert.deepEqual([(await readPage(sql, a, "bo_rae"))!.out, (await readPage(sql, a, "cy_dee"))!.out, (await readPage(sql, c, "bo_rae"))!.out], ["here", "away", ""]);
  const was = (await readPurse(sql, a)).bag.dust;
  assert.ok((await doIt(sql, a, { do: "visit" })).ok && !(await doIt(sql, a, { do: "visit" })).ok);
  assert.equal((await readPurse(sql, a)).bag.dust, was + 6);
  assert.equal(await visit(sql, a, "cy_dee", "2030-01-01"), "ok", "and again tomorrow");
});

test("a ticket goes to the desk, gets answered, and nobody else can see it", async () => {
  const [brent, ada, bo] = [await person("brent_x"), await person("ada_m"), await person("bo_rae")];
  await makeOwner(sql, brent.id);
  const boss = { ...brent, owner: true };
  const pic = String(await saveMedia(sql, ada, { data: PNG }));
  const ask = readAsk({ kind: "broken", app: "arcade", topic: "score", body: "  My score\u0000 vanished. ", media: pic, device: "iPhone" })!;
  assert.equal(ask.body, "My score  vanished.");
  const id = await openTicket(sql, ada, ask);
  assert.deepEqual(await helpDots(sql, boss), { mine: 0, desk: 1 });
  assert.deepEqual(await helpDots(sql, ada), { mine: 0, desk: 0 });
  assert.equal((await myTickets(sql, bo)).length, 0);
  assert.ok(await loadMedia(sql, pic, boss.id), "Brent can see the picture");
  assert.equal(await loadMedia(sql, pic, bo.id), null, "Bo can't");
  // Somebody else's picture can't be hung on a ticket to get a look at it.
  const sly = await openTicket(sql, bo, { ...ask, media: pic });
  assert.equal((await myTickets(sql, bo))[0].media, null);
  await dropTicket(sql, sly);

  const [t] = await deskTickets(sql);
  assert.deepEqual([t.id, t.from?.u, t.fresh, t.media], [id, "ada_m", true, pic]);
  await readDeskOne(sql, id);
  assert.equal((await helpDots(sql, boss)).desk, 0);
  assert.deepEqual(await answer(sql, id, "Found it.", "looking"), { told: "site" });
  assert.equal((await helpDots(sql, ada)).mine, 1);
  assert.deepEqual((await myTickets(sql, ada))[0].notes.map((x) => [x.desk, x.body]), [[true, "Found it."]]);
  await readMine(sql, bo, id);
  assert.equal((await helpDots(sql, ada)).mine, 1, "only the person it's for can put the dot out");
  await readMine(sql, ada, id);
  assert.equal((await helpDots(sql, ada)).mine, 0);
  assert.equal(await addToMine(sql, bo, id, "me too"), false);
  assert.ok(await setState(sql, id, "done"));
  assert.equal((await helpDots(sql, ada)).mine, 1, "they hear that it's sorted");
  assert.ok(await addToMine(sql, ada, id, "Still gone."));
  assert.equal((await deskTickets(sql))[0].state, "new", "and can open it again");
  await sql.query("delete from squad_account where id = $1", [ada.id]);
  assert.equal((await deskTickets(sql)).length, 0, "it goes when they go");
});

test("somebody locked out can still get a word in", async () => {
  assert.equal(await knock(sql, { email: "nope", body: "help me" }), false);
  assert.equal(await knock(sql, { email: "a@b.co", body: "" }), false);
  assert.equal(await knock(sql, { email: " Sam@Example.com ", body: "No code came.", topic: "no-code", device: "x".repeat(5000) }), true);
  const [t] = await deskTickets(sql);
  assert.deepEqual([t.contact, t.kind, t.topic, t.from, t.device.length], ["sam@example.com", "locked", "no-code", null, 600]);
  assert.deepEqual(await answer(sql, t.id, "Try again now.", "done"), { told: "nobody" }, "no mail key, so it says so");
  process.env.RESEND_API_KEY = "re_test";
  let sent = "";
  const send = (async (_: unknown, o: { body: string }) => { sent = o.body; return new Response("{}"); }) as unknown as typeof fetch;
  assert.deepEqual(await answer(sql, t.id, "<b>Now</b> try.", "done", send), { told: "email" });
  delete process.env.RESEND_API_KEY;
  assert.ok(sent.includes("sam@example.com") && sent.includes("&#60;b&#62;Now"), sent);
});

test("the form's choices all lead somewhere", async () => {
  // Read, not imported: that file wants the browser's build settings.
  const src = await readFile(path(ROOT, "src/app/content.tsx"), "utf8");
  const APPS = Object.fromEntries([...src.slice(src.indexOf("export const APPS"), src.indexOf("} as const")).matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  assert.ok(APPS.help && APPS.club);
  const ids = new Set(FAQ.map((f) => f.id));
  assert.equal(ids.size, FAQ.length);
  for (const f of FAQ) assert.ok(f.app in APPS, f.id);
  for (const app of ["", "home", ...Object.keys(APPS)]) for (const k of KINDS) {
    const list = topicsOf(k.id, app);
    assert.equal(new Set(list.map((t) => t.id)).size, list.length, `${k.id} ${app}`);
    for (const t of list) { assert.ok(t.label && t.line, t.id); if (t.faq) assert.ok(ids.has(t.faq), t.faq); }
  }
  assert.ok(LOCKED.length > 3);
  assert.deepEqual(["forgot password", "iphone notifications", "how do eggs work", "delete account", "postcard"].map((q) => search(q)[0]?.id), ["password", "alerts", "eggs", "delete", "trips"]);
  assert.equal(search("zzz qqq").length, 0);
  assert.equal(readAsk({ kind: "nope", body: "hello" }), null);
  assert.deepEqual(readAsk({ kind: "person", about: "@Sly_Dog", topic: "mean", body: "They said a thing", media: "../x", app: "<x>" }), { kind: "person", app: "", topic: "mean", about: "Sly_Dog", body: "They said a thing", media: null, device: "" });
});

test("series sit on the right shelf", async () => {
  // Emptying the accounts takes the series with it, so put back what the site starts with.
  await pg.exec(/insert into squad_story[\s\S]*?do nothing;/.exec(await readFile(path(ROOT, "migrations/0026_doors_stories_and_scores.sql"), "utf8"))![0]);
  const boss = { ...(await person("brent_x")), owner: true };
  const on = async () => Object.fromEntries((await stories(sql, boss)).stories.map((s) => [s.title, s.shelf]));
  const first = await on();
  assert.deepEqual([first["Tyrone, the series"], first["Georgie, the mini series"], first["LIVE nights"]], ["tyrone", "georgie", "squad"]);
  assert.ok(await saveStory(sql, { title: "Georgie goes west", shelf: "georgie" }) && (await saveStory(sql, { title: "Odd one", shelf: "sofa" })));
  const s = (await stories(sql, boss)).stories.find((x) => x.title === "Odd one")!;
  assert.equal(s.shelf, "squad");
  assert.ok(await saveStory(sql, { id: s.id, title: "Odd one", shelf: "tyrone" }));
  assert.equal((await on())["Odd one"], "tyrone");
  assert.ok(await saveStory(sql, { id: s.id, title: "Odd one out" }));
  assert.equal((await on())["Odd one out"], "tyrone", "leaving it out changes nothing");
});
