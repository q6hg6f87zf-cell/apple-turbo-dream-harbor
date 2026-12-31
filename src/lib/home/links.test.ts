import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, meet, openSession, saveProfile, whoIs, type Account } from "./accounts.server";
import { amend, hush, listen, speak } from "./fire.server";
import { besideCard, cardIn, insideOf } from "./links";
import { lookUp } from "./links.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const DIR = path(import.meta.dirname, "../../../migrations");
before(async () => { await pg.waitReady; for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(DIR, f), "utf8")); });
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_setting, squad_say, squad_link cascade"));
after(() => pg.close());
async function person(username: string): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r);
  const token = await openSession(sql, r.id);
  await saveProfile(sql, (await whoIs(sql, token))!, { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off" });
  await meet(sql, (await whoIs(sql, token))!);
  return (await whoIs(sql, token))!;
}
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), Buffer.from("JFIF\0"), Buffer.alloc(400, 7)]);
/** Stands in for the outside world, and remembers what was asked of it. */
function world(more: Record<string, () => Response> = {}) {
  const asked: string[] = [];
  const send = (async (u: string) => {
    asked.push(u);
    for (const [k, f] of Object.entries(more)) if (u.startsWith(k)) return f();
    if (u.startsWith("https://www.youtube.com/oembed")) return Response.json({ title: "Me at the zoo", author_name: "jawed" });
    if (u.startsWith("https://www.tiktok.com/oembed")) return Response.json({ title: "Snow day <b>", author_name: "Brent", thumbnail_url: "https://p16-sign.tiktokcdn-us.com/x.jpeg" });
    if (u.startsWith("https://open.spotify.com/oembed")) return Response.json({ title: "Moon River", thumbnail_url: "https://image-cdn-fa.spotifycdn.com/image/ab" });
    if (/ytimg|cdn/.test(u)) return new Response(JPEG);
    return new Response("", { status: 404 });
  }) as unknown as typeof fetch;
  return { asked, send };
}
const YT = "https://youtu.be/jNQXAC9IVRw?si=abc";

test("the same video is the same video, however it was copied", () => {
  for (const s of [YT, "youtube.com/watch?v=jNQXAC9IVRw&t=4", "https://m.youtube.com/watch?app=x&v=jNQXAC9IVRw", "look (https://www.youtube.com/watch?v=jNQXAC9IVRw)!", "https://music.youtube.com/watch?v=jNQXAC9IVRw"]) assert.equal(cardIn(s)?.key, "youtube:jNQXAC9IVRw", s);
  assert.equal(cardIn("https://youtube.com/shorts/jNQXAC9IVRw")?.tall, true);
  assert.equal(cardIn("https://open.spotify.com/intl-fr/track/4cOdK2wGLETKBW3PvgPWqT?si=1")?.ref, "track/4cOdK2wGLETKBW3PvgPWqT");
  assert.equal(cardIn("https://www.tiktok.com/@big.moose/video/7301234567890123456?x=1")?.url, "https://www.tiktok.com/@big.moose/video/7301234567890123456");
  assert.deepEqual(["https://vm.tiktok.com/ZMabc1234/", "https://www.tiktok.com/t/ZTabc1234/"].map((s) => cardIn(s)?.ref), ["", ""]);
  for (const s of ["https://youtube.com/@jawed", "tiktok.com/@brent", "https://youtu.be/x", "https://open.spotify.com/user/bob", "https://youtube.com.bad.ru/watch?v=jNQXAC9IVRw", "https://bad@youtube.com:88/watch?v=jNQXAC9IVRw", "hello"]) assert.equal(cardIn(s), null, s);
  assert.deepEqual([besideCard(YT), besideCard(`Watch ${YT} tonight`), besideCard(`${YT}!`), besideCard("no link")], ["", "Watch tonight", "!", "no link"]);
  assert.deepEqual(["thehollowrealm.com/#garden", "https://www.thehollowrealm.com/#@Wren_B.", "https://thehollowrealm.com", "https://thehollowrealm.com/#%zz", "https://youtube.com/#garden"].map(insideOf), ["garden", "@wren_b", "home", "zz", null]);
});
test("looked up once, kept here, and everybody gets it", async () => {
  const [ann, bob] = [await person("ann"), await person("bob")];
  const w = world();
  const a = (await speak(sql, ann, YT, null))!;
  assert.equal((await listen(sql, bob)).said[0].link, undefined, "a plain link until it's been looked up");
  const rev = (await listen(sql, bob)).rev;
  assert.ok(await lookUp(sql, ann, a.id, w.send));
  const f = await listen(sql, bob, { after: rev + 12 });
  const l = f.said[0].link!;
  assert.deepEqual([l.kind, l.title, l.by, l.plays, l.tall, l.url], ["youtube", "Me at the zoo", "jawed", true, false, "https://www.youtube.com/watch?v=jNQXAC9IVRw"]);
  assert.match(l.cover!, /^[0-9a-f-]{36}$/);
  const n = w.asked.length;
  const b = (await speak(sql, bob, "https://www.youtube.com/watch?v=jNQXAC9IVRw", null))!;
  assert.ok(await lookUp(sql, bob, b.id, w.send));
  assert.equal(w.asked.length, n, "nobody asks twice");
  assert.equal((await listen(sql, ann)).said[1].link!.title, "Me at the zoo");
  await amend(sql, bob, b.id, "never mind");
  assert.equal((await listen(sql, ann)).said[1].link, undefined);
  await hush(sql, ann, a.id);
  assert.equal((await listen(sql, bob)).said[0].link, undefined);
});
test("short TikTok links are followed, but only ever to TikTok, and pictures only come from where they should", async () => {
  const ann = await person("ann");
  const to = (loc: string) => () => new Response("", { status: 301, headers: { location: loc } });
  let w = world({ "https://vm.tiktok.com/": to("https://www.tiktok.com/@brent/video/7301234567890123456?_r=1") });
  const a = (await speak(sql, ann, "https://vm.tiktok.com/ZMabc1234/", null))!;
  assert.ok(await lookUp(sql, ann, a.id, w.send));
  const l = (await listen(sql, ann)).said[0].link!;
  assert.deepEqual([l.ref, l.plays, l.tall, l.by], ["7301234567890123456", false, true, "Brent"]);
  assert.ok(l.cover);
  w = world({ "https://vm.tiktok.com/": to("http://169.254.169.254/latest") });
  const b = (await speak(sql, ann, "https://vm.tiktok.com/ZMevil999/", null))!;
  assert.equal(await lookUp(sql, ann, b.id, w.send), false);
  assert.ok(!w.asked.some((u) => u.includes("169.254")));
  w = world({ "https://open.spotify.com/oembed": () => Response.json({ title: "x", thumbnail_url: "http://10.0.0.1/a.jpg" }) });
  const c = (await speak(sql, ann, "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT", null))!;
  assert.ok(await lookUp(sql, ann, c.id, w.send));
  assert.ok(!w.asked.some((u) => u.includes("10.0.0.1")));
  assert.equal((await listen(sql, ann)).said[2].link!.cover, undefined);
});
test("one that's gone, or a site that's down, just stays a link", async () => {
  const ann = await person("ann");
  for (const [i, f] of [() => new Response("", { status: 404 }), () => { throw new Error("down"); }].entries()) {
    const m = (await speak(sql, ann, `https://youtu.be/jNQXAC9IVR${i}`, null))!;
    assert.equal(await lookUp(sql, ann, m.id, world({ "https://www.youtube.com/oembed": f }).send), false);
  }
  assert.ok((await listen(sql, ann)).said.every((s) => !s.link));
  const m = (await speak(sql, ann, YT, null))!;
  assert.ok(await lookUp(sql, ann, m.id, world({ "https://www.youtube.com/oembed": () => new Response("", { status: 401 }) }).send));
  assert.equal((await listen(sql, ann)).said.at(-1)!.link!.plays, false, "there, but not allowed to play here");
});
