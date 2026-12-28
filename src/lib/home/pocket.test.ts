import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, meet, openSession, saveLook, saveProfile, whoIs } from "./accounts.server";
import { splitNotes } from "./docs";
import { greet, listen, shared, speak } from "./fire.server";
import { GOODS, inSlot, owns, PAGE_SLOTS } from "./goods";
import { hello, OPENERS, welcome } from "./hello";
import { fileKind, fileName, loadMedia, saveMedia } from "./media.server";
import { monday, readAct, readGoal, shift, tally } from "./pocket";
import { onPocket, pocketBrief, readPocket, tyroneDid } from "./pocket.server";
import { addPart, finishRing, newRing, rings, ringSets, saveSet, wore } from "./rings.server";
import { canWear } from "./rings";
import { dress, EMPTY_LOOK, readLook } from "./shape";
import { fileLine, MOST_PAPER, pullFile } from "./papers";
import { answer, begin, brief, recent, say, turnsOf } from "./talk.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const DIR = path(import.meta.dirname, "../../../migrations");
before(async () => { await pg.waitReady; for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(DIR, f), "utf8")); });
beforeEach(() => pg.exec("truncate squad_account, squad_say, squad_cheer, squad_try, squad_ring_set, squad_ring_worn cascade; delete from squad_ring where not shipped"));
after(() => pg.close());
async function rider(username: string, more: object = {}) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = async () => (await whoIs(sql, token))!;
  const r = await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, noTiktok: true, country: "CA", region: "Alberta", map: "off", ...more });
  assert.ok(r.ok, r.ok ? "" : r.field);
  return { id: made.id, me };
}
const D = "2026-12-23"; // A Wednesday.

test("goals: a run survives until the day's over, and a missed day takes nothing away", () => {
  const daily = { kind: "daily", target: 1 } as const;
  const t = (...back: number[]) => back.map((b) => ({ day: shift(D, -b), n: 1 }));
  assert.deepEqual([tally(daily, t(1, 2, 3), D).run, tally(daily, t(1, 2, 3), D).done], [3, 0]);
  assert.equal(tally(daily, t(0, 1, 2, 3), D).run, 4);
  assert.deepEqual([tally(daily, t(2, 3), D).run, tally(daily, t(2, 3), D).all], [0, 2]);
  assert.equal(tally({ kind: "daily", target: 2 }, [{ day: D, n: 1 }], D).run, 0);
  assert.equal(monday(D), "2026-12-21");
  const weekly = { kind: "weekly", target: 2 } as const;
  assert.deepEqual(tally(weekly, [{ day: "2026-12-21", n: 1 }, { day: "2026-12-15", n: 1 }, { day: "2026-12-18", n: 1 }], D).run, 1);
  assert.equal(tally(weekly, [{ day: "2026-12-21", n: 1 }], D).done, 1);
  assert.deepEqual([tally({ kind: "once", target: 3 }, [{ day: "2026-01-01", n: 2 }], D).done], [2]);
  assert.equal(readGoal({ title: "  " }), null);
  assert.deepEqual(readGoal({ title: "x", kind: "daily", target: 999, due: "2026-02-31" }), { title: "x", kind: "daily", target: 1, due: null });
});

test("goals and notes: theirs alone, ticked, finished and taken back", async () => {
  const jess = await rider("jess");
  const nosy = await rider("nosy");
  const now = Date.parse(`${D}T18:00:00Z`);
  const go = (id: string, b: Record<string, unknown>) => onPocket(sql, id, { day: D, ...b }, now);
  assert.ok(await go(jess.id, { do: "goal", title: "Walk the dog", kind: "daily" }));
  assert.ok(await go(jess.id, { do: "goal", title: "Finish the shed", kind: "once", target: 2, due: "2027-03-01" }));
  assert.ok(await go(jess.id, { do: "note", body: "Gift idea: blue teapot" }));
  let p = await readPocket(sql, jess.id, D);
  const [dog, shed] = p.goals;
  assert.equal(shed.due, "2027-03-01");
  assert.ok(await go(jess.id, { do: "tick", id: dog.id }));
  assert.ok((await go(jess.id, { do: "tick", id: shed.id })) && (await go(jess.id, { do: "tick", id: shed.id })));
  p = await readPocket(sql, jess.id, D);
  assert.deepEqual(p.goals.map((g) => [g.title, g.done, g.run, Boolean(g.finished)]), [["Walk the dog", 1, 1, false], ["Finish the shed", 2, 0, true]]);
  await go(jess.id, { do: "tick", id: shed.id, on: false });
  assert.equal((await readPocket(sql, jess.id, D)).goals.find((g) => g.id === shed.id)!.finished, "");
  // Nobody else can see or touch any of it.
  assert.equal(await go(nosy.id, { do: "tick", id: dog.id }), false);
  assert.equal(await go(nosy.id, { do: "dropgoal", id: dog.id }), false);
  assert.equal(await go(nosy.id, { do: "note", id: p.jots[0].id, body: "mine now" }), false);
  assert.deepEqual(await readPocket(sql, nosy.id, D), { goals: [], jots: [] });
  assert.ok(await go(jess.id, { do: "dropnote", id: p.jots[0].id }));
  assert.equal((await readPocket(sql, jess.id, D)).jots.length, 0);
});

test("Tyrone can write a goal or a note, only through his own line, and only sees them in private", async () => {
  const s = splitNotes("Done, partner. [[goal: weekly x3 | Go for a run]] [[note: Dentist rings back Tuesday]] [[remember: Runs]]");
  assert.deepEqual([s.said, s.notes, s.acts.map((a) => a.kind)], ["Done, partner.", [{ do: "add", part: "us", text: "Runs" }], ["goal", "note"]]);
  assert.deepEqual(readAct("goal", "once by 2027-03-01 | Finish the shed"), { do: "goal", goal: { kind: "once", target: 1, due: "2027-03-01", title: "Finish the shed" } });
  const jess = await rider("jess");
  await meet(sql, await jess.me());
  assert.deepEqual(await tyroneDid(sql, jess.id, s.acts, D), ["goal", "note"]);
  assert.deepEqual(await tyroneDid(sql, jess.id, [{ kind: "done", text: "run" }, { kind: "done", text: "no such thing" }], D), ["tick"]);
  const p = await readPocket(sql, jess.id, D);
  assert.deepEqual([p.goals[0].title, p.goals[0].target, p.goals[0].done, p.goals[0].by, p.jots[0].by], ["Go for a run", 3, 1, "tyrone", "tyrone"]);
  const me = await jess.me();
  assert.match(await brief(sql, me, "how am I doing", "chat", D), /Go for a run \(weekly, 3 times: 1 of 3 this week\)[\s\S]*Dentist rings back/);
  assert.doesNotMatch(await brief(sql, me, "how am I doing with my goals", "fire", D), /Go for a run|Dentist/);
  assert.match(await pocketBrief(sql, me.id, D), /never scold/);
});

test("he knows every new system in plain English, in private and at the campfire", async () => {
  const jess = await rider("jess");
  const me = await jess.me();
  for (const [ask, want] of [["how do draws work, is it fair?", /work the whole thing out again/], ["where do i see my diamonds", /Up to 180 days at once/], ["what's a retired ring", /moves to the vault/], ["can I send a file here", /PDFs, Word, Excel/], ["how do i make my page cool, style?", /who sits on your picture/i], ["what are goals", /Missing a day costs nothing/], ["did my gift count", /counts from the first tap/]] as const)
    for (const where of ["chat", "fire"] as const) assert.match(await brief(sql, me, ask, where), want, `${ask} ${where}`);
});

test("a welcome: once, warm, only what they show, and nothing for somebody hiding", async () => {
  const jess = await rider("jess", { show: ["region"] });
  assert.equal(await meet(sql, await jess.me()), null);
  assert.equal(await greet(sql, await jess.me()), true);
  assert.equal(await greet(sql, await jess.me()), false);
  const [hi] = (await listen(sql, await jess.me())).said;
  assert.equal(hi.event?.kind, "welcome");
  assert.match(hi.body, /jess[\s\S]*Alberta, Canada[\s\S]*Moon Club[\s\S]*Say hello/);
  assert.match(hello(hi.event!).open, /jess/);
  const shy = await rider("shy", { show: [] });
  await meet(sql, await shy.me());
  await greet(sql, await shy.me());
  assert.ok(!(await listen(sql, await shy.me())).said.some((s) => s.event?.name === "shy" && /Alberta|Canada/.test(s.body)));
  const p = (await jess.me()).profile;
  assert.equal(new Set(OPENERS.map((_, i) => welcome(p, EMPTY_LOOK, "jess", i).body)).size, OPENERS.length);
});

test("files: known by what's inside, handed over by name, and only once they're shared", async () => {
  const b = (s: string) => Buffer.from(s, "latin1");
  assert.equal(fileKind("plan.pdf", b("%PDF-1.7 ...")), "application/pdf");
  assert.equal(fileKind("plan.pdf", b("<html><script>")), null);
  assert.equal(fileKind("page.html", b("<html>")), null);
  assert.equal(fileKind("run.exe", b("MZ")), null);
  assert.equal(fileKind("a.docx", b("PK\x03\x04 [Content_Types].xml word/document.xml")), "application/zip-office");
  assert.equal(fileKind("a.docx", b("PK\x03\x04 [Content_Types].xml word/ word/vbaProject.bin")), null);
  assert.equal(fileKind("a.docx", b("PK\x03\x04 evil.exe")), null);
  assert.equal(fileKind("n.txt", Buffer.from([0xff, 0xfe, 0x00])), null);
  assert.equal(fileName('../../etc/pass"wd\r\n.pdf'), "etc pass wd .pdf");
  const jess = await rider("jess");
  const bob = await rider("bob");
  const [j, o] = [await jess.me(), await bob.me()];
  const id = (await saveMedia(sql, j, { data: b(`%PDF-1.7 ${"x".repeat(60)}`).toString("base64"), name: "Été plan.pdf" }))!;
  assert.equal(await loadMedia(sql, id, o.id), null);
  const said = await speak(sql, j, "", null, { media: id });
  assert.ok(said);
  const m = (await loadMedia(sql, id, o.id))!;
  assert.deepEqual([m.mime, m.name], ["application/pdf", "Été plan.pdf"]);
  const [s] = await shared(sql, o, null);
  assert.deepEqual([s.media?.kind, s.media?.name, s.media?.bytes], ["file", "Été plan.pdf", 69]);
  assert.equal((await listen(sql, o)).said[0].media?.kind, "file");
});

test("ring collections: retire one and it's still there to look at, and still theirs if they had it", async () => {
  const [jess, bob] = [await rider("jess"), await rider("bob")];
  const body = Buffer.from("x".repeat(200));
  const sha = (await import("node:crypto")).createHash("sha256").update(body).digest("hex");
  const id = (await newRing(sql, { name: "Frost", shelf: "Winter 2026", mime: "image/png", side: 1024, bytes: 200, sha, open: 30, reach: 45 }, Buffer.from("thumb")))!;
  await addPart(sql, id, 0, body);
  assert.ok(await finishRing(sql, id));
  assert.equal(await wore(sql, id, jess.id), true);
  assert.ok(await saveSet(sql, { name: "Winter 2026", about: "The first cold ones.", retired: true }));
  assert.equal(await wore(sql, id, bob.id), false);
  const sets = await ringSets(sql);
  assert.ok(sets[0].retiredAt && sets[0].about === "The first cold ones.");
  const see = async (who: string) => (await rings(sql, false, who)).find((r) => r.id === id)!;
  assert.deepEqual([(await see(jess.id)).worn, canWear(await see(jess.id), sets)], [true, true]);
  assert.deepEqual([(await see(bob.id)).worn, canWear(await see(bob.id), sets), (await see(bob.id)).wearers], [false, false, 1]);
  assert.ok(await saveSet(sql, { name: "Winter 2026", to: "Winter" }));
  assert.equal((await see(bob.id)).shelf, "Winter");
  assert.ok(await saveSet(sql, { name: "Winter", retired: false }));
  assert.ok(canWear(await see(bob.id), await ringSets(sql)));
});

test("page styles: kept only if they're earned, and carried wherever a name goes", async () => {
  for (const s of PAGE_SLOTS) assert.ok(inSlot(s).length >= 6 && inSlot(s)[0].need.free, s);
  assert.ok(GOODS.filter((g) => (PAGE_SLOTS as readonly string[]).includes(g.slot)).length >= 35);
  const stats = { points: 0, lives: 0, streak: 0, critters: ["porch-cat"], run: 0, trail: 0, hop: 0, maps: 0, got: ["plate:gold"], owner: false };
  assert.ok(owns("perch:c-porch-cat", stats) && !owns("perch:c-little-moon", stats) && !owns("perch:c-nonsense", { ...stats, owner: true }));
  const want = readLook({ flair: { panel: "opal", fx: "jellies", plate: "gold", perch: "c-porch-cat" } });
  assert.deepEqual([want.mini.plate, want.mini.perch], ["gold", "c-porch-cat"]);
  const got = dress(want, stats);
  assert.deepEqual([got.flair, got.mini.plate, got.mini.perch], [{ panel: "night", fx: "none", plate: "gold", perch: "c-porch-cat" }, "gold", "c-porch-cat"]);
  assert.equal(dress(readLook({ flair: { perch: "c-little-moon", plate: "<script>" } }), stats).mini.perch, undefined);
  const jess = await rider("jess");
  const kept = await saveLook(sql, await jess.me(), { ...EMPTY_LOOK, flair: { panel: "deep", fx: "none", plate: "none", perch: "none" } });
  assert.equal(kept.flair.panel, "night");
});
test("his longest answer and the biggest file are both kept, and an old file goes light", async () => {
  const me = await rider("longtalker");
  const first = say(`Have a read.\n${fileLine("plan.txt", "p".repeat(MOST_PAPER + 5000))}`);
  const at = (await begin(sql, me.id, null, first))!;
  await answer(sql, at, "a".repeat(29_000));
  let t = await turnsOf(sql, me.id, at.thread);
  assert.equal(pullFile(t[0].text).file!.body.length, MOST_PAPER);
  assert.equal(t[1].text.length, 29_000);
  assert.equal(pullFile((await recent(sql, me.id, at.thread))[0].text).file!.body.length, MOST_PAPER);
  const two = (await begin(sql, me.id, at.thread, say(fileLine("new.txt", "n".repeat(3000)))))!;
  t = await recent(sql, me.id, two.thread);
  assert.ok(pullFile(t[0].text).file!.body.length < 1300);
  assert.equal(pullFile(t[2].text).file!.body.length, 3000);
});
