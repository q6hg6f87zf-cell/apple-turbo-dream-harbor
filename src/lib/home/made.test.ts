import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { cellOf, csv, excel, grids } from "../make/excel";
import { readFace } from "../make/face";
import { mp4 } from "../make/mp4";
import { blocks, DOC_NOTE, hasDoc, pieces, runs, safeName, shortDocs, unmarkedDocs, type Doc } from "../make/page";
import { pdf } from "../make/pdf";
import { answered, work } from "../make/sums";
import { word } from "../make/word";
import { zip } from "../make/zip";
import { join, makeOwner, meet, openSession, saveProfile, whoIs, type Account } from "./accounts.server";
import { author, FILM_MD, looker, planner, readCode, readPlan, SKILL_NAMES } from "./author.server";
import { readFilmMd, saveFilmMd } from "./docs.server";
import BOOK from "./film/playbook.json";
import { splitNotes } from "./docs";
import { FILM_NOTE, filmLine, FILMS_A_DAY, MOST_MENDS, plainFilm, pullFilm, pullReel, readReel, readSecs, readShape, reelLine, secsIn } from "./films";
import { boardOf, dropFilm, filmBy, filmQuota, filmsOnTheWay, finish, fixBrief, holdFilm, keepPlan, lastFilm, lookAt, makePlan, mendScene, noteFilm, showFilm, slip, writeScene, writeScore, type Whole } from "./films.server";
import { setPaused, setTeam } from "./images.server";
import { MANUAL } from "./manual";
import { kindOf } from "./media.server";
import { docxText, pptxText, unzip, xlsxText } from "./office.server";
import { paperLines, pullPapers, unopened } from "./papers";
import { handOver, papersOf, readPart, ready, takeBack, takePart, thinkWith, unmarked, withPapers } from "./papers.server";
import { CONSTELLATION, MOONRISE } from "./reels";
import { begin, brief, dropThread, recent, think, turnsOf } from "./talk.server";
import { askGrok, effort } from "./xai.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => { for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8")); process.env.XAI_API_KEY = "squeaky-key"; delete process.env.FILMS_A_DAY; delete process.env.XAI_BASE_URL; });
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_setting cascade"));
after(() => pg.close());
async function person(username: string): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof r === "object");
  const token = await openSession(sql, r.id);
  await saveProfile(sql, (await whoIs(sql, token))!, { birth: { month: 6, day: 15 }, callName: username, adult: true, rules: true, noTiktok: true, country: "IS", map: "off" });
  await meet(sql, (await whoIs(sql, token))!);
  return (await whoIs(sql, token))!;
}
let n = 0;
const key = () => `00000000-0000-4000-8000-${String((n += 1)).padStart(12, "0")}`;
const text = (b: Uint8Array) => new TextDecoder("latin1").decode(b);
const inside = (b: Uint8Array, name: string) => unzip(Buffer.from(b), (x) => x === name).get(name)!.toString("utf8");
const sse = (l: object[]) => new Response(l.map((x) => `data: ${JSON.stringify(x)}\n\n`).join(""), { status: 200 });

// ---- documents ----
const SAID = `Here you go.
::doc pdf Winter: the "list"::
## Before
- [ ] Tires **now**
- [x] Coffee

| Item | Cost |
|---|---:|
| Fuel | $40 |
::end::
Print it.
[[goal: Check the tires]]`;
test("a document comes out of what he said, and his notes don't", () => {
  const { said, acts } = splitNotes(SAID);
  const p = pieces(said);
  assert.equal(p.length, 3);
  const d = p[1] as Doc;
  assert.deepEqual([d.kind, d.title, d.done, p[0], p[2]], ["pdf", 'Winter: the "list"', true, "Here you go.", "Print it."]);
  assert.equal(acts[0].text, "Check the tires");
  assert.deepEqual(blocks(d.body).map((b) => b.k), ["h", "li", "li", "table"]);
  assert.ok(!unmarkedDocs(said).includes("::"));
});
test("half a document shows as one that's still being written", () => {
  for (let i = 1; i < SAID.length; i += 7) for (const p of pieces(SAID.slice(0, i))) if (typeof p === "string") assert.ok(!/::doc|::end/.test(p), JSON.stringify(p));
  const p = pieces(SAID.slice(0, 80));
  assert.equal((p[1] as Doc).done, false);
  assert.equal(hasDoc("nothing here"), false);
  assert.equal(shortDocs(`::doc text A::\n${"x".repeat(3000)}\n::end::`).length < 1100, true);
});
test("links only go somewhere safe, and names work on any phone", () => {
  assert.deepEqual(runs("[a](javascript:alert(1)) [b](https://ok.example/x)").filter((r) => r.href).map((r) => r.href), ["https://ok.example/x"]);
  assert.equal(safeName('Q3/4: "plan" <b>'), "Q3 4 plan b");
  assert.equal(safeName("///"), "From Tyrone");
});
test("the PDF is a real one, with words in it that can be read back", async () => {
  const face = async (f: string) => readFace(new Uint8Array(await readFile(path(ROOT, `public/fonts/${f}.woff`))), f);
  const faces = { body: await face("nationalpark"), bold: await face("nationalpark-bold"), title: await face("boldonse") };
  const d = pieces(SAID)[1] as Doc;
  const r = await pdf(d, faces);
  assert.ok(text(r.file).startsWith("%PDF-1."));
  assert.ok(text(r.file).trimEnd().endsWith("%%EOF"));
  assert.ok(text(r.file).includes("/ToUnicode"), "so it can be searched, copied and read out loud");
  assert.deepEqual([r.pages, r.lost], [1, 0]);
  assert.equal((await pdf({ title: "Long", body: "word ".repeat(9000) }, faces)).pages > 5, true);
  assert.equal((await pdf({ title: "日本", body: "日本語" }, faces)).lost > 0, true, "and it says when letters are missing");
});
test("the Word file and the spreadsheet open, and hold what he wrote", () => {
  const w = word(pieces(SAID)[1] as Doc);
  assert.ok(docxText(Buffer.from(w)).includes("Fuel"));
  assert.ok(inside(w, "[Content_Types].xml").includes("wordprocessingml.document.main+xml"));
  const d = { title: "Budget", body: "## Costs\n| What | Cost | Left |\n|---|---|---|\n| A & <B> | $1,200.50 | =B2*2 |\n| C | 12% | =SUM(B2:B3) |\n| D | 2026-12-28 | =HYPERLINK(\"http://x\") |\n\n## Costs\n| x |\n|---|\n| 0412 |" };
  const x = excel(d);
  const sheet = inside(x, "xl/worksheets/sheet1.xml");
  assert.ok(sheet.includes("<f>B2*2</f><v>2401</v>"), "sums carry their answer, for phones that only show what's stored");
  assert.ok(sheet.includes("A &amp; &lt;B&gt;"));
  assert.ok(!sheet.includes("<f>HYPERLINK"), "nothing that reaches out of the sheet");
  assert.deepEqual(grids(d).map((g) => g.name), ["Costs", "Costs 2"]);
  assert.ok(xlsxText(Buffer.from(x)).includes("1200.5"));
  assert.equal(cellOf("0412").v, undefined, "a phone number isn't a number");
  assert.ok(csv({ title: "x", body: "| a |\n|---|\n| =1+1 |" }).includes("'=1+1"));
});
test("sums are worked out the way a spreadsheet does it", () => {
  assert.deepEqual(work([["a", "b"], ["2", "=A2*3"], ["=IF(B2>5,\"yes\",\"no\")", "=-A2^2"], ["=ROUND(10/3,2)", "=AVERAGE(A2:B2)"], ["=A5", "=1/0"], ["=$A$2&\" cats\"", "=COUNT(A1:B2)"]]).slice(1), [[2, 6], ["yes", 4], [3.33, 4], [null, null], ["2 cats", 2]]);
  assert.deepEqual(answered([["a", "b"], ["$10", "=A2*2"], ["$2.50", "=SUM(A2:A3)"], ["", "=COUNT(A2:A3)"]]).map((r) => r[1]), ["b", "$20.00", "$12.50", "2"]);
});

// ---- files he opens ----
const DOCX = Buffer.from(zip([["[Content_Types].xml", "<x/>"], ["word/document.xml", "<w:document><w:body><w:p><w:r><w:t>Rent is due &amp; late</w:t></w:r></w:p></w:body></w:document>"]]));
test("a file is what's inside it, whatever it's called", () => {
  assert.equal(ready("a.pdf", Buffer.from("hello")), "file");
  assert.equal(ready("a.exe", Buffer.from("MZ")), "file");
  assert.equal(ready("a.txt", Buffer.from("  \n")), "empty");
  assert.equal(ready("a.docx", Buffer.from("PK\u0003\u0004nope")), "file");
  const d = ready("Lease.docx", DOCX);
  assert.ok(typeof d === "object" && d.mime === "text/plain" && d.name === "Lease.docx.txt" && d.body.toString().includes("Rent is due & late"));
  assert.ok(pptxText(Buffer.from(zip([["ppt/slides/slide1.xml", "<a:p><a:r><a:t>One</a:t></a:r></a:p>"]]))).includes("One"));
});
test("a zip that swells up is turned away", () => {
  // 40 MB of nothing, squeezed to about 40 KB, wearing a Word file's name.
  const big = deflateRawSync(Buffer.alloc(40_000_000, 32));
  const name = Buffer.from("word/document.xml");
  const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(8, 8); head.writeUInt32LE(big.length, 18); head.writeUInt16LE(name.length, 26);
  const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(8, 10); dir.writeUInt32LE(big.length, 20); dir.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + big.length, 16);
  assert.throws(() => docxText(Buffer.concat([head, name, big, dir, name, end])));
});
test("it goes up in pieces, once, with an end date before the file, and never twice", async () => {
  const a = await person("kat");
  const seen: { keys: string[]; size: number; auth: string }[] = [];
  const send = (async (_: string, o: { body: FormData; headers: Record<string, string> }) => { seen.push({ keys: [...o.body.keys()], size: (o.body.get("file") as File).size, auth: o.headers.Authorization }); return Response.json({ id: "file-abc" }); }) as unknown as typeof fetch;
  const body = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(5000, 65)]);
  const k = key();
  const part = (i: number) => readPart({ key: k, i, n: 2, name: "../../Lease.pdf", data: body.subarray(i * 3000, (i + 1) * 3000).toString("base64") })!;
  assert.deepEqual(await takePart(sql, a, part(1), send), { ok: true });
  const r = await takePart(sql, a, part(0), send);
  assert.ok(r.ok && r.paper?.name === "Lease.pdf");
  assert.deepEqual([seen.length, seen[0].size, seen[0].keys.indexOf("expires_after") < seen[0].keys.indexOf("file"), seen[0].auth], [1, body.length, true, "Bearer squeaky-key"]);
  assert.equal(Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_paper_part"))[0].n), 0);
  assert.equal(readPart({ key: k, i: 9, n: 2, name: "a.pdf", data: "AA==" }), null);
});
test("only the one who handed it over can have it read, and forgetting takes it back", async () => {
  const [a, b] = [await person("kat"), await person("wren")];
  const gone: string[] = [];
  const send = (async (u: string, o: { method: string }) => { if (o.method === "DELETE") { gone.push(u); return new Response("{}"); } return Response.json({ id: `file-${gone.length}x` }); }) as unknown as typeof fetch;
  const r = await handOver(sql, a, "Lease.docx", DOCX, send);
  assert.ok(r.ok && r.paper);
  assert.equal((await papersOf(sql, a.id, [r.paper.id])).length, 1);
  assert.equal((await papersOf(sql, b.id, [r.paper.id])).length, 0);
  const line = withPapers("What do I owe?", [r.paper]);
  assert.deepEqual(pullPapers(line), { said: "What do I owe?", papers: [r.paper] });
  assert.equal(withPapers(paperLines("hi", [{ id: key(), name: "sneaky.pdf" }]), []), "hi", "typing the line yourself gets you nothing");
  assert.ok(unopened(line).includes("Lease.docx back then"));
  const at = await begin(sql, a.id, null, line);
  await dropThread(sql, a.id, at!.thread, send);
  assert.deepEqual(gone, ["https://api.grok.com/v1/files/file-0x"]);
  assert.equal(await takeBack(sql, a.id, "all", send), 0);
});
test("Grok gets the file with the question, doesn't keep the talk, and his footnotes come off", async () => {
  let body: { store: boolean; input: { role: string; content: { type: string; file_id?: string; text?: string }[] }[] } | null = null;
  const send = (async (u: string, o: { body: string }) => { assert.equal(u, "https://api.grok.com/v1/responses"); body = JSON.parse(o.body); return sse([..."It's $400 [[1]](https://x.ai/a) a month[[2]](collections://b), partner.".match(/.{1,5}/gs)!.map((delta) => ({ type: "response.output_text.delta", delta })), { type: "response.completed", response: { usage: { cost_in_usd_ticks: 77 } } }]); }) as unknown as typeof fetch;
  const p = { id: key(), name: "Lease.pdf", file: "file-1" };
  let all = "";
  let cost = 0;
  for await (const w of thinkWith([{ who: "me", text: paperLines("How much?", [p]) }], "be brief", [p], send, (t) => { cost = t; })) all += w;
  assert.equal(all, "It's $400 a month, partner.");
  assert.equal(cost, 77);
  assert.equal(body!.store, false);
  assert.deepEqual(body!.input[1].content.map((c) => c.type), ["input_file", "input_text"]);
  let odd = "";
  for await (const w of unmarked((async function* () { yield "a [["; yield "goal: x]] b"; })())) odd += w;
  assert.equal(odd, "a [[goal: x]] b", "his own notes aren't footnotes");
});

// ---- videos ----
const GOOD = "// title: Reel\nreturn { draw(c, t) { c.fillStyle = '#123'; c.fillRect(0, 0, s.W, s.H); }, sound() { return []; } };";
const says = (l: string[]) => { const asked: { messages: { content: string }[]; max_tokens: number }[] = []; return { asked, send: (async (_: string, o: { body: string }) => { asked.push(JSON.parse(o.body)); return sse([{ choices: [{ delta: { content: l[Math.min(asked.length - 1, l.length - 1)] } }] }, { choices: [], usage: { cost_in_usd_ticks: 10 } }]); }) as unknown as typeof fetch }; };
test("what he writes at the end of a line turns into an order", () => {
  assert.deepEqual(readReel("9:16 | 10s | A moon, rising"), { shape: "9:16", secs: 10, brief: "A moon, rising" });
  assert.deepEqual(readReel("A moon | with words | 15 seconds"), { shape: null, secs: 15, brief: "A moon | with words" });
  assert.equal(readReel("9:16 | 10s"), null);
  assert.deepEqual([readSecs(99), readSecs("1s"), readSecs("x"), readShape("4:3")], [99, 3, 0, null]);
  assert.deepEqual(["make me a 6 second video", "a 1 minute film", "un video de 15 segundos", "two minutes of rain", "a second moon", "10s of snow", "1999 stars"].map(secsIn), [6, 60, 15, 120, 0, 10, 0]);
  const o = plainFilm({ brief: "two\nlines", shape: "1:1", secs: 6, was: key() });
  assert.deepEqual(pullFilm(filmLine(o)), o);
  assert.equal(pullReel(reelLine(o.was)), o.was);
  assert.equal(splitNotes("On it.\n[[refilm: make it bluer]]").reel?.kind, "change");
  assert.equal(splitNotes("On it.\n[[film: 9:16 | 6s | a moose]]").said, "On it.");
});
test("both samples, and the example he's shown, read as code", () => {
  assert.equal(slip(CONSTELLATION), "");
  assert.equal(slip(MOONRISE), "");
  assert.ok(author(FILM_MD, []).includes(CONSTELLATION));
  assert.match(slip("const a = ;"), /SyntaxError/);
});
test("reading his code never runs it", () => {
  (globalThis as { ran?: boolean }).ran = false;
  assert.equal(slip("globalThis.ran = true; process.exit(1); while (true) {} return {}"), "");
  assert.equal((globalThis as { ran?: boolean }).ran, false);
});
test("every recipe in the playbook reads as code", () => {
  for (const [k, md] of Object.entries(BOOK.skills)) { const c = /```js\n([\s\S]*?)\n```/.exec(md)?.[1] ?? ""; assert.equal(slip(c.replace(/\bawait\b/g, "")), "", k); assert.match(md, /Reach for it when/); assert.ok(FILM_MD.includes(`| ${k} |`), k); }
});
const SCENE = (secs: number, more = {}) => ({ secs, see: "A ball on a stair", hear: "tap", camera: "push in", changes: "it falls", next: "cut", ...more });
const PLAN = (n: number, more = {}) => JSON.stringify({ title: "Down the <b>Steps</b>", idea: "A ball that won't stop", colours: ["#112233"], who: "One red ball", skills: ["Light", "cast", "nope", "motion", "light"], scenes: Array.from({ length: n }, () => SCENE(4)), ...more });
test("a plan is made to fit, whatever comes back", () => {
  const p = readPlan(`Sure!\n${PLAN(3)}`, 15)!;
  assert.deepEqual([p.title, p.skills, p.scenes.length, p.who], ["Down the bSteps/b", ["cast", "light", "motion"], 3, ["One red ball"]]);
  for (const [n, secs] of [[1, 6], [3, 10], [5, 30], [40, 60], [9, 120]]) { const q = readPlan(PLAN(n), secs)!; assert.equal(Math.round(q.scenes.reduce((a, x) => a + x.secs * 30, 0)), secs * 30); assert.ok(q.scenes.every((x) => x.secs >= 1 && Math.abs(x.secs * 30 - Math.round(x.secs * 30)) < 1e-6)); }
  assert.equal(readPlan("no", 6), null);
  assert.equal(readPlan('{"scenes":[]}', 6), null);
  assert.ok(planner(FILM_MD, 6).includes("One scene.") && SKILL_NAMES.every((k) => planner(FILM_MD, 6).includes(`- ${k}: `)));
  assert.ok(author(FILM_MD, ["light"]).includes("### SKILL: light") && !author(FILM_MD, ["light"]).includes("### SKILL: solids"));
});
const BLOCK = (c = GOOD) => "```js\n" + c + "\n```";
async function planned(a: Account, scenes: number, more = {}, was: Whole | null = null) {
  const o = { ...plainFilm({ brief: "a ball", secs: scenes === 1 ? 6 : 30, was: was?.id ?? "" }), key: key() };
  const h = await holdFilm(sql, a, o);
  assert.ok(h.ok);
  const thread = await noteFilm(sql, a, h.id, o, null);
  await keepPlan(sql, h.id, readPlan(PLAN(scenes, more), o.secs)!, was ? showFilm(was).scenes : []);
  return { id: h.id, thread: thread!, get: async () => (await filmBy(sql, a, { id: h.id }))! };
}
test("the code comes out of his answer, and a slip gets one more go before anybody sees it", async () => {
  assert.equal(readCode(BLOCK())!.title, "Reel");
  assert.equal(readCode("I'd rather not."), null);
  const a = await person("kat");
  await setTeam(sql, "kat", true);
  const f = await planned(a, 1);
  const bad = says([BLOCK(GOOD.replace("s.H);", "s.H;")), BLOCK()]);
  assert.deepEqual(await writeScene(sql, await f.get(), 0, null, { send: bad.send }), { ok: true });
  assert.equal((await f.get()).rows[0].code, GOOD);
  assert.match(JSON.parse(bad.asked[1].messages[1].content).error, /SyntaxError/);
  assert.equal(((await makePlan(sql, { brief: "x", shape: "16:9", secs: 10 }, { send: says(["NO"]).send })) as { why: string }).why, "refused");
  const twice = says(["mm", PLAN(2)]);
  assert.ok((await makePlan(sql, { brief: "x", shape: "16:9", secs: 10 }, { send: twice.send })).ok, "a muddled plan gets another go");
  // He isn't left to think as hard as he likes, and when it goes wrong the reason comes back.
  const go = async (send: unknown, more = {}) => (await makePlan(sql, { brief: "x", shape: "16:9", secs: 10 }, { send: send as typeof fetch, ...more })) as { why: string; said: string };
  const asks: Record<string, unknown>[] = [];
  const picky = async (_: string, o: { body: string }) => { const q = JSON.parse(o.body); asks.push(q); return q.reasoning_effort ? new Response('{"error":"Model does not support parameter reasoningEffort"}', { status: 400 }) : new Response('data: {"choices":[{"delta":{"reasoning_content":"hmm"}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n'); };
  assert.match((await go(picky)).said, /used up all its room/);
  assert.deepEqual(asks.map((q) => q.reasoning_effort), ["low", undefined]);
  assert.match((await go(async () => { throw Object.assign(new Error("timed out"), { name: "TimeoutError" }); })).said, /ran out of time.*nothing written/);
  assert.equal((await go(async () => new Response("", { status: 401 }))).why, "asleep");
  // Thinks for ever at first: he's stopped, and told to get on with it.
  const efforts: string[] = [];
  process.env.GROK_FILM_EFFORT = "medium";
  const slow = (_: string, o: { body: string; signal: AbortSignal }) => { const e = JSON.parse(o.body).reasoning_effort; efforts.push(e); return e === "low" ? Promise.resolve(sse([{ choices: [{ delta: { content: PLAN(2) } }] }])) : new Promise((_ok, no) => o.signal.addEventListener("abort", () => no(o.signal.reason))); };
  const q = await makePlan(sql, { brief: "x", shape: "16:9", secs: 10 }, { send: slow as unknown as typeof fetch, patience: 40 });
  assert.ok(q.ok);
  assert.deepEqual(efforts, ["medium", "low"]);
  delete process.env.GROK_FILM_EFFORT;
});
test("a scene is written once however many phones ask, and the film turns up when the last thing's in", async () => {
  const a = await person("kat");
  await setTeam(sql, "kat", true);
  const f = await planned(a, 3);
  assert.deepEqual(boardOf(await f.get())!.scenes.map((x) => x.done), [false, false, false]);
  const w = says([BLOCK()]);
  const [x, y] = await Promise.all([writeScene(sql, await f.get(), 0, null, { send: w.send }), writeScene(sql, await f.get(), 0, null, { send: w.send })]);
  assert.deepEqual([x, y].map((r) => (r.ok ? "ok" : r.why)).sort(), ["busy", "ok"]);
  assert.equal(w.asked.length, 1);
  await writeScene(sql, await f.get(), 1, null, { send: w.send });
  assert.equal(JSON.parse(w.asked[1].messages[1].content).opening, GOOD, "the rest go by the first one");
  assert.equal(await finish(sql, f.id), false);
  assert.equal((await filmsOnTheWay(sql, a))[0].board?.scenes.filter((s) => s.done).length, 2, "it can be picked up from here");
  const no = await writeScene(sql, await f.get(), 2, null, { send: says(["eh"]).send });
  assert.ok(!no.ok && no.why === "lost");
  await writeScene(sql, await f.get(), 2, null, { send: w.send });
  assert.equal(await finish(sql, f.id), false, "not without its music");
  await writeScore(sql, await f.get(), { send: w.send });
  assert.deepEqual([await finish(sql, f.id), await finish(sql, f.id)], [true, false], "once");
  assert.deepEqual((await turnsOf(sql, a.id, f.thread)).map((t) => t.who), ["me", "tyrone"]);
  const d = showFilm(await f.get());
  assert.deepEqual([d.scenes.length, d.score, d.scenes[0].looks], [3, GOOD, 1]);
  assert.equal(Number((await sql.query<{ t: unknown }>("select sum(ticks) as t from squad_spend where kind = 'film'"))[0].t), Number((await sql.query<{ t: unknown }>("select ticks as t from squad_film"))[0].t), "every cent's on the bill once");
  // Four goes at a scene and no more.
  const g = await planned(a, 1);
  for (let i = 0; i < 4; i += 1) await writeScene(sql, await g.get(), 0, null, { send: says(["eh"]).send });
  const spent = await writeScene(sql, await g.get(), 0, null, { send: w.send });
  assert.ok(!spent.ok && spent.why === "spent");
});
test("he checks his own stills: good ones stay, the rest are put right, and it can't go on for ever", async () => {
  const [a, b] = [await person("kat"), await person("wren")];
  await setTeam(sql, "kat", true);
  const f = await planned(a, 1);
  await writeScene(sql, await f.get(), 0, null, { send: says([BLOCK()]).send });
  await finish(sql, f.id);
  const seen = { wide: "data:image/jpeg;base64,AA", close: "data:image/jpeg;base64,BB", facts: "Too dark." };
  const better = says([BLOCK(GOOD.replace("#123", "#789"))]);
  const r = await lookAt(sql, await f.get(), 0, seen, { send: better.send });
  assert.ok(r.better && r.film.scenes[0].code.includes("#789") && r.film.scenes[0].looks === 1);
  const sent = better.asked[0].messages as unknown as { content: { type: string; text?: string }[] | string }[];
  assert.deepEqual((sent[1].content as { type: string }[]).map((c) => c.type), ["text", "image_url", "image_url"]);
  assert.ok(String(sent[0].content).startsWith(looker(FILM_MD, ["cast", "light", "motion"]).slice(0, 400)));
  assert.equal((await lookAt(sql, await f.get(), 0, seen, { send: says(["GOOD"]).send })).better, false);
  const over = says([BLOCK()]);
  await lookAt(sql, await f.get(), 0, seen, { send: over.send });
  assert.equal(over.asked.length, 0, "two looks and that's it");
  // It fell over on a phone.
  assert.equal(await filmBy(sql, b, { id: f.id }), null, "it's theirs alone");
  const s = says([BLOCK(GOOD.replace("#123", "#456"))]);
  for (let i = 0; i < MOST_MENDS; i += 1) assert.ok((await mendScene(sql, await f.get(), 0, "x is not defined", { send: s.send }))?.scenes[0].code.includes("#456"));
  assert.equal(await mendScene(sql, await f.get(), 0, "x is not defined", { send: s.send }), null);
  assert.equal((await lastFilm(sql, a, f.thread))?.id, f.id);
  // A new version: the scene that's the same is kept, the other starts from the old one.
  const was = await f.get();
  const g = await planned(a, 1, { scenes: [{ ...SCENE(6), from: 0, same: true }] }, was);
  assert.equal((await g.get()).rows[0].code, was.rows[0].code);
  assert.ok(await finish(sql, g.id));
  const h = await planned(a, 1, { scenes: [{ ...SCENE(6), from: 0 }] }, was);
  const c = says([BLOCK()]);
  await writeScene(sql, await h.get(), 0, was, { send: c.send });
  assert.equal(JSON.parse(c.asked[0].messages[1].content).previous, was.rows[0].code);
});
test("film.md is Brent's to change, and Fix Prompt goes by it", async () => {
  assert.equal(await readFilmMd(sql), FILM_MD);
  await saveFilmMd(sql, "# film.md\nEverything is upside down, always, no exceptions at all.");
  const s = says(['"A **moose** falls up the stairs."']);
  assert.equal((await fixBrief(sql, { idea: "moose", secs: 6, shape: "9:16", change: false }, s.send))?.brief, "A moose falls up the stairs.");
  assert.ok(s.asked[0].messages[0].content.includes("upside down"));
  await sql.query("delete from squad_doc where kind = 'film'");
});
test("three a day however fast they tap, and one that fails is given back", async () => {
  const a = await person("kat");
  const ask = () => ({ ...plainFilm({ brief: "a moon" }), key: key() });
  const r = await Promise.all(Array.from({ length: 9 }, () => holdFilm(sql, a, ask())));
  const got = r.flatMap((x) => (x.ok ? [x.id] : []));
  assert.equal(got.length, FILMS_A_DAY);
  assert.equal((await filmQuota(sql, a)).left, 0);
  assert.deepEqual(await holdFilm(sql, a, { ...ask(), secs: 60 }), { ok: false, error: "limit" });
  const th = await noteFilm(sql, a, got[0], ask(), null);
  await dropFilm(sql, got[0], "lost");
  assert.equal((await filmQuota(sql, a)).left, 1);
  assert.equal((await turnsOf(sql, a.id, th!)).length, 0, "as if it was never asked");
  // One long one a day, and a short one after it is fine.
  await sql.query("delete from squad_film");
  await sql.query("delete from squad_try");
  const long = await Promise.all([1, 2].map(() => holdFilm(sql, a, { ...ask(), secs: 60 })));
  assert.deepEqual(long.map((x) => (x.ok ? "ok" : x.error)).sort(), ["long", "ok"]);
  assert.ok((await filmQuota(sql, a)).longGone && (await holdFilm(sql, a, ask())).ok);
  await setTeam(sql, "kat", true);
  assert.ok((await filmQuota(sql, a)).free && !(await filmQuota(sql, a)).longGone);
  assert.ok((await holdFilm(sql, a, ask())).ok);
  await setPaused(sql, true);
  assert.ok((await filmQuota(sql, a)).paused, "the one switch shuts both");
});
test("the MP4's index comes first, and a video is told apart from a voice message", () => {
  const b = Buffer.from(mp4({ video: { w: 16, h: 16, fps: 30, kind: "avc1", setup: new Uint8Array([1, 66, 0, 30]), shots: [0, 1, 2].map((i) => ({ data: new Uint8Array([i, 1, 2, 3]), key: !i, at: Math.round((i * 1e6) / 30) })) }, audio: { rate: 48000, kind: "mp4a", setup: new Uint8Array([17, 144]), each: 1024, bits: 128000, packets: [new Uint8Array([1, 2]), new Uint8Array([3, 4])] } }));
  assert.ok(b.indexOf("moov") < b.indexOf("mdat"));
  assert.equal(kindOf(b), "video/mp4");
  assert.equal(kindOf(Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from("ftypM4A mp42isomsoun")])), "audio/mp4");
});

// ---- does he know ----
test("he knows how all three work, in private only", async () => {
  const a = await person("kat");
  const at = await brief(sql, a, "can you make me a pdf or a video, or open this file?", "chat");
  for (const x of [DOC_NOTE, FILM_NOTE, "Videos this person has left today: 3", "Add a file takes PDF, Word", "Create a video has him write one in code"]) assert.ok(at.includes(x), x.slice(0, 60));
  const fire = await brief(sql, a, "make me a video", "fire");
  assert.ok(!fire.includes("::doc") && !fire.includes("[[film") && fire.includes("ask you in your private chat"));
  await makeOwner(sql, a.id);
  await setPaused(sql, true);
  assert.ok((await brief(sql, (await whoIsAgain(a))!, "a video please", "chat")).includes("Videos are closed for upgrades"));
  assert.ok(MANUAL.find((m) => m.id === "tyrone")!.how.some((h) => h.includes("films it")));
});
const whoIsAgain = async (a: Account) => whoIs(sql, await openSession(sql, a.id));
test("only the newest document rides along whole", async () => {
  const a = await person("kat");
  const at = (await begin(sql, a.id, null, "write two"))!;
  const doc = (t: string) => `Here.\n::doc word ${t}::\n${t.repeat(1500)}\n::end::`;
  for (const t of ["old", "new"]) await sql.query("insert into squad_turn (thread_id, who, body) values ($1, 'tyrone', $2)", [at.thread, doc(t)]);
  const r = await recent(sql, a.id, at.thread);
  assert.ok(r[1].text.length < 1200 && r[1].text.includes("(the rest is further up)"));
  assert.equal(r[2].text, doc("new"));
});

test("the thinking's turned down for everything Grok's asked, in the words each address wants", async () => {
  const asks: { url: string; body: Record<string, unknown> }[] = [];
  const send = (async (url: string, o: { body: string }) => { asks.push({ url, body: JSON.parse(o.body) }); return new Response("data: {}\n\n"); }) as unknown as typeof fetch;
  for await (const _ of think([{ who: "me", text: "hi" }], "be kind", send)) { /* nothing to hear */ }
  await askGrok("responses", { model: "m" }, AbortSignal.timeout(1000), send);
  assert.equal(asks[0].body.reasoning_effort, "low");
  assert.deepEqual(asks[1].body.reasoning, { effort: "low" });
  process.env.GROK_EFFORT = "high";
  assert.deepEqual([effort(), effort("medium"), effort("silly")], ["high", "medium", "high"]);
  delete process.env.GROK_EFFORT;
  // Nobody goes round it: a new call to Grok that forgets would be back to a long wait.
  for (const f of (await readdir(path(ROOT, "src/lib/home"))).filter((x) => x.endsWith(".server.ts") && x !== "xai.server.ts")) assert.ok(!/\/(chat\/completions|responses)`/.test(await readFile(path(ROOT, "src/lib/home", f), "utf8")), f);
});
