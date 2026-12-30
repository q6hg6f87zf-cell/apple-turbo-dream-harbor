import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { byEmail, enter, enterDiscord, join, leaveForGood, meet, newPassword, openSession, provedEmail, readHome, saveProfile, whoIs } from "./accounts.server";
import { sendCode, useCode } from "./mail.server";
import { eyesOn, loadMedia, saveMedia } from "./media.server";
import { clearOops, oops, readOops } from "./oops.server";
import { endGame, keepScore, openMap, scores, solveMap, startGame } from "./purse.server";
import { mark, playLink, saveEpisode, stories } from "./stories.server";
import { happenings } from "./town.server";
import { starMap, solves } from "./starmap";
import { link } from "./video.server";
import { readLink } from "./stories.server";
import { ARCADE, dayOf, MAP_DUST, play, START_BAG, GAME_TIME } from "./bag";
import { readLook, dress, EMPTY_LOOK, SHOP_PROPS } from "./shape";
import { aboutPicture, seat, settle, speak, listen } from "./fire.server";

test("every day has a star map that can be solved, and it's the same for everybody", () => {
  for (let i = 0; i < 400; i += 1) {
    const day = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
    const m = starMap(day);
    assert.ok(solves(m, m.answer), day);
    assert.deepEqual(starMap(day), m);
    assert.ok(m.stars.length >= 6 && m.walls.length === m.size - 1, day);
    assert.ok(!solves(m, [...m.answer].reverse()));
    assert.ok(!solves(m, m.answer.slice(1)));
  }
  const m = starMap("2026-12-28");
  assert.ok(!solves(m, m.answer.map((a, k) => (k === 3 ? m.answer[4] : k === 4 ? m.answer[3] : a))));
  assert.ok(!solves(m, "nope") && !solves(m, m.answer.map(String)));
});
test("bucket links are signed the way S3 expects (Amazon's own example)", () => {
  const u = link({ at: "https://examplebucket.s3.amazonaws.com", name: "test.txt", key: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1" }, "GET", "", 86400, new Date("2013-05-24T00:00:00Z"));
  assert.match(u, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
});
test("pasted video links are read however they were copied", async () => {
  const none = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
  for (const s of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=4s", "youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/shorts/dQw4w9WgXcQ"]) assert.deepEqual(await readLink(s, none), { kind: "youtube", src: "dQw4w9WgXcQ" });
  assert.deepEqual(await readLink("https://www.tiktok.com/@fancybannock_/video/7300000000000000000?is=1", none), { kind: "tiktok", src: "7300000000000000000" });
  const hop = (async () => new Response(null, { status: 301, headers: { location: "https://www.tiktok.com/@a/video/7300000000000000001" } })) as unknown as typeof fetch;
  assert.deepEqual(await readLink("https://vm.tiktok.com/ZMabc/", hop), { kind: "tiktok", src: "7300000000000000001" });
  // A short link can't send the server anywhere but TikTok or YouTube.
  const away = (async () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } })) as unknown as typeof fetch;
  assert.equal(await readLink("https://vm.tiktok.com/ZMabc/", away), null);
  assert.equal(await readLink("https://eviltiktok.com/video/7300000000000000000", none), null);
  assert.equal(await readLink("javascript:alert(1)", none), null);
});
const facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "a" };
test("the star map pays once a day, more for a run, and an egg every seventh", () => {
  let b = { ...START_BAG };
  for (let i = 1; i <= 7; i += 1) {
    const r = play(b, { do: "map", day: `2026-12-0${i}` }, facts, Date.parse(`2026-12-0${i}T20:00:00Z`), 0.5);
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.bag.mapRun, i);
    assert.equal(r.bag.dust - b.dust, MAP_DUST(i));
    assert.equal(r.bag.eggs - b.eggs, i === 7 ? 1 : 0);
    b = r.bag;
  }
  assert.equal(play(b, { do: "map", day: "2026-12-07" }, facts, Date.now(), 0.5).ok, false);
  const gap = play(b, { do: "map", day: "2026-12-10" }, facts, Date.now(), 0.5);
  assert.ok(gap.ok && gap.bag.mapRun === 1);
  assert.ok(GAME_TIME.hop(10) > 0);
});
test("a playground keeps only what somebody owns", () => {
  const s = { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, hop: 0, maps: 0, got: ["place:beach", "prop:ufo"], owner: false };
  const look = readLook({ ...EMPTY_LOOK, porch: { place: "beach", border: "neon", air: "nonsense" }, things: [{ k: "ufo", x: 1, z: 1, s: 1, r: 0 }, { k: "disco", x: 1, z: 1, s: 1, r: 0 }, { k: "lantern", x: 1, z: 1, s: 1, r: 0 }] });
  const d = dress(look, s);
  assert.deepEqual(d.porch, { place: "beach", border: "brass", air: "clear" });
  assert.deepEqual(d.things.map((x) => x.k), ["ufo", "lantern", "board"]);
  assert.equal(SHOP_PROPS.length, 38);
  // Somebody from before playgrounds still opens fine, and not to an empty field.
  assert.equal(readLook({ sky: "ember" }).porch.place, "peaks");
});
test("Tyrone knows when somebody's asking about a picture", () => {
  for (const s of ["Tyrone what do you think of this photo?", "Tyrone, ¿qué opinas de la foto?", "Tyrone rate that pic"]) assert.equal(aboutPicture(s), 2, s);
  for (const s of ["Tyrone who is that", "Tyrone tu vois quoi ?", "is he wearing a hat Tyrone"]) assert.equal(aboutPicture(s), 1, s);
  for (const s of ["Tyrone tell a joke", "good morning Tyrone"]) assert.equal(aboutPicture(s), 0, s);
});

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const DIR = path(import.meta.dirname, "../../../migrations");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(DIR, f), "utf8"));
});
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_say, squad_cheer, squad_oops cascade"));
after(() => pg.close());
const ANSWERS = { birth: { month: 6, day: 15 }, adult: true, rules: true, country: "US", region: "Texas", map: "off" };
async function rider(username: string, more: object = {}) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { ...ANSWERS, callName: username, tiktok: username, ...more })).ok);
  assert.equal(await meet(sql, await me()), null);
  return { id: made.id, token, me };
}
/** Stands in for Resend, and reads the code off the front of the subject. */
function postie() {
  process.env.RESEND_API_KEY = "test";
  const sent: { to: string; code: string }[] = [];
  const send = (async (_: string, o: RequestInit) => { const b = JSON.parse(String(o.body)); sent.push({ to: b.to[0], code: b.subject.slice(0, 6) }); return new Response("{}"); }) as unknown as typeof fetch;
  return { sent, send };
}
test("an address is proved with a code, once, and guessing runs out", async () => {
  const p = postie();
  const made = await join(sql, { email: "new@example.com", username: "newby", password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const t = await openSession(sql, made.id);
  assert.ok(await sendCode(sql, made.id, "new@example.com", "verify", "en", p.send));
  assert.ok((await saveProfile(sql, (await whoIs(sql, t))!, { ...ANSWERS, callName: "New", tiktok: "newby" })).ok);
  // Tyrone's waiting on the code, so the gate stays shut.
  assert.equal(await meet(sql, (await whoIs(sql, t))!), "mail");
  const home = await readHome(sql, (await whoIs(sql, t))!);
  assert.ok(home.state === "new" && home.mail === "new@example.com");
  const wrong = p.sent[0].code === "111111" ? "222222" : "111111";
  assert.equal(await useCode(sql, made.id, "verify", wrong), false);
  assert.equal(await useCode(sql, made.id, "reset", p.sent[0].code), false);
  assert.equal(await useCode(sql, made.id, "verify", p.sent[0].code), true);
  assert.equal(await useCode(sql, made.id, "verify", p.sent[0].code), false);
  await provedEmail(sql, made.id);
  assert.equal(await meet(sql, (await whoIs(sql, t))!), null);
  assert.equal(await byEmail(sql, "new@example.com"), made.id);
  // Six wrong tries and even the right one's no good.
  await sendCode(sql, made.id, "new@example.com", "reset", "fr", p.send);
  for (let i = 0; i < 6; i += 1) await useCode(sql, made.id, "reset", wrong);
  assert.equal(await useCode(sql, made.id, "reset", p.sent[1].code), false);
  // Mail that couldn't go out doesn't leave anybody stuck.
  const down = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
  const b = await join(sql, { email: "b@example.com", username: "bee", password: "campfire coffee" });
  assert.ok(typeof b === "object");
  assert.equal(await sendCode(sql, b.id, "b@example.com", "verify", "en", down), false);
  delete process.env.RESEND_API_KEY;
});
test("a new password logs everybody else out and changes the spare key", async () => {
  const a = await rider("jess");
  await newPassword(sql, a.id, "a different one", a.token);
  assert.ok(await whoIs(sql, a.token));
  assert.equal(await enter(sql, "jess", "campfire coffee"), null);
  assert.ok(await enter(sql, "jess", "a different one"));
  await newPassword(sql, a.id, "and another one");
  assert.equal(await whoIs(sql, a.token), null);
});
test("Discord opens the gate without a password, and only for its own person", async () => {
  assert.equal(await enterDiscord(sql, "900000000000000001", ""), "username");
  const r = await enterDiscord(sql, "900000000000000001", "moose");
  assert.ok(typeof r === "object" && r.fresh);
  assert.equal(await enterDiscord(sql, "900000000000000002", "moose"), "taken");
  const again = await enterDiscord(sql, "900000000000000001", "");
  assert.ok(typeof again === "object" && !again.fresh && typeof r === "object" && again.id === r.id);
  // No password on file means no password works, blank included.
  assert.equal(await enter(sql, "moose", ""), null);
  assert.equal(await enter(sql, "moose", "campfire coffee"), null);
});
test("your own birthday is on your calendar, even when you keep it private", async () => {
  const soon = new Date(Date.now() + 5 * 864e5);
  const birth = { month: soon.getUTCMonth() + 1, day: soon.getUTCDate(), year: 1998 };
  const a = await rider("ana", { birth, show: [] });
  const b = await rider("bob");
  const on = async (x: typeof a) => (await happenings(sql, await x.me(), 60)).filter((h) => h.kind === "birthday").map((h) => h.u);
  assert.deepEqual(await on(a), ["ana"]);
  assert.deepEqual(await on(b), []);
});
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(80, 7)]).toString("base64");
const GIF = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(80, 7)]).toString("base64");
test("Tyrone sees the picture that's being talked about", async () => {
  const [a, b] = [await rider("ana"), await rider("bob")];
  const pic = String(await saveMedia(sql, await a.me(), { data: JPG, w: 10, h: 10 }));
  const gif = String(await saveMedia(sql, await a.me(), { data: GIF, still: JPG }));
  const bare = String(await saveMedia(sql, await a.me(), { data: GIF }));
  const posted = (await speak(sql, await a.me(), "my new truck", null, { media: pic }))!;
  // Bob asks about it without sending anything himself.
  const q = (await speak(sql, await b.me(), "Tyrone what do you think of that photo?", null))!;
  assert.ok(q.woke);
  const s = (await seat(sql, await b.me(), q.id))!;
  assert.deepEqual(s.photos, [{ id: pic, name: "ana" }]);
  assert.ok(s.before.some((x) => x.body === "(sent a picture) my new truck"));
  await settle(sql, s.id, "Nice truck.");
  // Asking about nothing in particular doesn't send him anything.
  const j = (await speak(sql, await b.me(), "Tyrone tell a joke", null))!;
  const sj = (await seat(sql, await b.me(), j.id))!;
  assert.deepEqual(sj.photos, []);
  await settle(sql, sj.id, "No.");
  // Replying to one picks that one, however many came after.
  await speak(sql, await a.me(), "", null, { media: gif });
  const r = (await speak(sql, await b.me(), "Tyrone how old is it", posted.id))!;
  assert.deepEqual((await seat(sql, await b.me(), r.id))!.photos, [{ id: pic, name: "ana" }]);
  assert.ok((await eyesOn(sql, pic, b.id))!.startsWith("data:image/jpeg"));
  assert.ok((await eyesOn(sql, gif, b.id))!.startsWith("data:image/jpeg"));
  // Never posted, so nobody but Ana can look, and he can't read a GIF without a still.
  assert.equal(await eyesOn(sql, bare, b.id), null);
  assert.equal(await eyesOn(sql, bare, a.id), null);
});
test("episodes: drafts are Brent's, watching is remembered, and a new one's only announced once", async () => {
  const [a, b] = [await rider("ana"), await rider("bob")];
  await sql.query("update squad_account set is_owner = true where id = $1", [a.id]);
  // Clearing the photos between tests clears these too.
  await sql.query("insert into squad_story (title) values ('Tyrone, the series')");
  const first = (await stories(sql, await a.me())).stories;
  const id = await saveEpisode(sql, await a.me(), { story: first[0].id, title: "Pilot", link: "https://youtu.be/dQw4w9WgXcQ", live: false }, (async () => new Response(Buffer.from(JPG, "base64"))) as unknown as typeof fetch);
  assert.ok(typeof id === "string");
  const seen = async (x: typeof a) => (await stories(sql, await x.me())).stories[0].episodes;
  assert.equal((await seen(a)).length, 1);
  // Its picture was copied here, and it only opens to members once the episode does.
  const cover = (await seen(a))[0].poster!;
  assert.equal(await loadMedia(sql, cover, b.id), null);
  assert.equal((await seen(b)).length, 0);
  assert.equal(await playLink(sql, await b.me(), id), null);
  await saveEpisode(sql, await a.me(), { id, title: "Pilot", live: true });
  await saveEpisode(sql, await a.me(), { id, title: "The pilot", live: true });
  assert.equal((await loadMedia(sql, cover, b.id))?.mime, "image/jpeg");
  assert.equal((await listen(sql, await b.me())).said.filter((s) => s.event?.kind === "episode").length, 1);
  assert.equal(await playLink(sql, await b.me(), id), "dQw4w9WgXcQ");
  await mark(sql, await b.me(), id, { spot: 42 });
  await mark(sql, await b.me(), id, { loved: true });
  const e = (await seen(b))[0];
  assert.deepEqual([e.title, e.spot, e.loved, e.loves, e.views, e.done], ["The pilot", 42, true, 1, 1, false]);
  assert.deepEqual(await saveEpisode(sql, await a.me(), { story: first[0].id, title: "X", link: "https://example.com" }), { error: "link" });
  assert.deepEqual(await saveEpisode(sql, await a.me(), { story: first[0].id, title: "X", src: "../../secrets" }), { error: "link" });
});
test("scores: best stays, the map's clock is ours, and quiet people stay quiet", async () => {
  const [a, b] = [await rider("ana"), await rider("bob")];
  await keepScore(sql, a.id, "hop", 12);
  await keepScore(sql, a.id, "hop", 7);
  await keepScore(sql, b.id, "hop", 20);
  const r = await scores(sql, await a.me(), "hop");
  assert.deepEqual(r.today.map((x) => [x.name, x.score, x.me]), [["bob", 20, false], ["ana", 12, true]]);
  await sql.query("update squad_account set hidden = true where id = $1", [b.id]);
  assert.deepEqual((await scores(sql, await a.me(), "hop")).ever[0], { name: "A quiet star", score: 20, me: false });
  // Every game can really be started and finished, and a finished one lands on the board.
  for (const g of ARCADE) {
    await startGame(sql, await b.me(), g);
    assert.equal((await endGame(sql, await b.me(), g, 60)).ok, false);
    await startGame(sql, await b.me(), g);
    await sql.query("update squad_purse set game_at = now() - interval '10 minutes'");
    assert.ok((await endGame(sql, await b.me(), g, 25)).ok, g);
    assert.ok((await scores(sql, await b.me(), g)).today.some((x) => x.me && x.score >= 25), g);
  }
  const day = dayOf(Date.now());
  assert.equal((await solveMap(sql, await a.me(), day, starMap(day).answer)).ok, false); // Never opened it.
  await openMap(sql, await a.me());
  await sql.query("update squad_puzzle set started_at = now() - interval '90 seconds'");
  assert.equal((await solveMap(sql, await a.me(), day, [1, 2, 3])).ok, false);
  assert.equal((await solveMap(sql, await a.me(), "2020-01-01", starMap("2020-01-01").answer)).ok, false);
  const done = await solveMap(sql, await a.me(), day, starMap(day).answer);
  assert.ok(done.ok && "ms" in done && done.ms! >= 90_000 && done.ms! < 95_000);
  assert.equal((await solveMap(sql, await a.me(), day, starMap(day).answer)).ok, false);
  assert.equal((await scores(sql, await a.me(), "map")).today[0].score >= 90_000, true);
});
test("the error log counts repeats and keeps people out of it", async () => {
  await oops(sql, "campfire", "Failed at https://x.com/a?token=secret for jess@example.com line 12");
  await oops(sql, "campfire", "Failed at https://x.com/a?token=other for jess@example.com line 15");
  const l = await readOops(sql);
  assert.equal(l.length, 1);
  assert.equal(l[0].n, 2);
  assert.ok(!/secret|jess/.test(l[0].said));
  await clearOops(sql);
  assert.equal((await readOops(sql)).length, 0);
});
test("leaving takes everything new with it", async () => {
  const a = await rider("ana");
  await keepScore(sql, a.id, "run", 5);
  await openMap(sql, await a.me());
  await leaveForGood(sql, a.id);
  assert.equal((await sql.query("select 1 from squad_score")).length + (await sql.query("select 1 from squad_puzzle")).length, 0);
});
