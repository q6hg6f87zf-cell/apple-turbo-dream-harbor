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
import { AUTHOR, readCode } from "./author.server";
import { splitNotes } from "./docs";
import { FILM_NOTE, filmLine, FILMS_A_DAY, MOST_MENDS, plainFilm, pullFilm, pullReel, readReel, readSecs, readShape, reelLine } from "./films";
import { dropFilm, filmBy, filmQuota, holdFilm, keepFilm, lastFilm, mendFilm, noteFilm, slip, write } from "./films.server";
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
  assert.deepEqual([readSecs(99), readSecs("1s"), readSecs("x"), readShape("4:3")], [30, 3, 0, null]);
  const o = plainFilm({ brief: "two\nlines", shape: "1:1", secs: 6, was: key() });
  assert.deepEqual(pullFilm(filmLine(o)), o);
  assert.equal(pullReel(reelLine(o.was)), o.was);
  assert.equal(splitNotes("On it.\n[[refilm: make it bluer]]").reel?.kind, "change");
  assert.equal(splitNotes("On it.\n[[film: 9:16 | 6s | a moose]]").said, "On it.");
});
test("both samples, and the example he's shown, read as code", () => {
  assert.equal(slip(CONSTELLATION), "");
  assert.equal(slip(MOONRISE), "");
  assert.ok(AUTHOR.includes(CONSTELLATION));
  assert.match(slip("const a = ;"), /SyntaxError/);
});
test("reading his code never runs it", () => {
  (globalThis as { ran?: boolean }).ran = false;
  assert.equal(slip("globalThis.ran = true; process.exit(1); while (true) {} return {}"), "");
  assert.equal((globalThis as { ran?: boolean }).ran, false);
});
test("the code comes out of his answer, and a slip gets one more go before anybody sees it", async () => {
  assert.equal(readCode("```js\n" + GOOD + "\n```")!.title, "Reel");
  assert.equal(readCode("I'd rather not."), null);
  const a = says(["```js\n" + GOOD.replace("s.H);", "s.H;") + "\n```", "```js\n" + GOOD + "\n```"]);
  const r = await write({ brief: "a moon", shape: "16:9", secs: 10 }, undefined, a.send);
  assert.ok(r.ok && r.code === GOOD && r.ticks === 20);
  assert.match(JSON.parse(a.asked[1].messages[1].content).error, /SyntaxError/);
  assert.equal((await write({ brief: "x", shape: "16:9", secs: 10 }, undefined, says(["NO"]).send) as { why: string }).why, "refused");
  // He isn't left to think as hard as he likes, and when it goes wrong the reason comes back.
  const asks: Record<string, unknown>[] = [];
  const picky = (async (_: string, o: { body: string }) => { const b = JSON.parse(o.body); asks.push(b); return b.reasoning_effort ? new Response('{"error":"Model does not support parameter reasoningEffort"}', { status: 400 }) : new Response('data: {"choices":[{"delta":{"reasoning_content":"hmm"}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n'); }) as unknown as typeof fetch;
  const full = await write({ brief: "x", shape: "16:9", secs: 10 }, undefined, picky) as { said: string };
  assert.deepEqual(asks.map((b) => b.reasoning_effort), ["low", undefined]);
  assert.match(full.said, /used up all its room/);
  const late = (async () => { throw Object.assign(new Error("timed out"), { name: "TimeoutError" }); }) as unknown as typeof fetch;
  assert.match((await write({ brief: "x", shape: "16:9", secs: 10 }, undefined, late) as { said: string }).said, /ran out of time.*nothing written/);
  assert.equal((await write({ brief: "x", shape: "16:9", secs: 10 }, undefined, (async () => new Response("", { status: 401 })) as unknown as typeof fetch) as { why: string }).why, "asleep");
});
test("three a day however fast they tap, and one that fails is given back", async () => {
  const a = await person("kat");
  const ask = () => ({ ...plainFilm({ brief: "a moon" }), key: key() });
  const r = await Promise.all(Array.from({ length: 9 }, () => holdFilm(sql, a, ask())));
  const got = r.flatMap((x) => (x.ok ? [x.id] : []));
  assert.equal(got.length, FILMS_A_DAY);
  assert.equal((await filmQuota(sql, a)).left, 0);
  const th = await noteFilm(sql, a, got[0], ask(), null);
  await dropFilm(sql, got[0], "lost");
  assert.equal((await filmQuota(sql, a)).left, 1);
  assert.equal((await turnsOf(sql, a.id, th!)).length, 0, "as if it was never asked");
  await setTeam(sql, "kat", true);
  assert.ok((await filmQuota(sql, a)).free);
  assert.ok((await holdFilm(sql, a, ask())).ok);
  await setPaused(sql, true);
  assert.ok((await filmQuota(sql, a)).paused, "the one switch shuts both");
});
test("it's kept in the conversation, it's theirs alone, and it can be put right twice", async () => {
  const [a, b] = [await person("kat"), await person("wren")];
  const ask = { ...plainFilm({ brief: "a moon" }), key: key() };
  const h = await holdFilm(sql, a, ask);
  assert.ok(h.ok);
  const th = (await noteFilm(sql, a, h.id, ask, null))!;
  assert.ok(await keepFilm(sql, h.id, { title: "Reel", code: GOOD, ticks: 5 }));
  assert.equal(await keepFilm(sql, h.id, { title: "Again", code: GOOD, ticks: 5 }), false, "once");
  assert.deepEqual((await turnsOf(sql, a.id, th)).map((t) => t.who), ["me", "tyrone"]);
  assert.equal((await lastFilm(sql, a, th))?.id, h.id);
  assert.equal(await filmBy(sql, b, { id: h.id }), null);
  const s = says(["```js\n" + GOOD.replace("#123", "#456") + "\n```"]);
  assert.equal((await mendFilm(sql, b, h.id, "x is not defined", s.send)).film, null);
  for (let i = 0; i < MOST_MENDS; i += 1) assert.ok((await mendFilm(sql, a, h.id, "x is not defined", s.send)).film?.code.includes("#456"));
  assert.equal((await mendFilm(sql, a, h.id, "x is not defined", s.send)).film, null);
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
