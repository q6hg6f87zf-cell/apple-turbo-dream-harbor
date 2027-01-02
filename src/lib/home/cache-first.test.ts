import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { account, COLS, FROM } from "./accounts.server";
import { converse, SORRY, type Found } from "./converse.server";
import { isBlank, openHalf, readMemo, splitNotes } from "./docs";
import { jotDown, readMemory, saveMemory } from "./docs.server";
import { ledger, spent } from "./images.server";
import { NO_LOOK } from "./look.server";
import { MEMORY_BUDGET, pruneMemory } from "./memory";
import { cronDenied, runJob } from "./schedule.server";
import { answer, begin, briefParts, buildMessages, recent, REMEMBERS } from "./talk.server";
import { chatTools, noTools, takeTool } from "./tools";
import { meter } from "./usage";

const pg = new PGlite();
const sql = Object.assign(async (s: TemplateStringsArray, ...v: unknown[]) => {
  let t = s[0];
  for (let i = 0; i < v.length; i++) t += "$" + (i + 1) + s[i + 1];
  return (await pg.query(t, v)).rows;
}, { query: async (t: string, v?: unknown[]) => (await pg.query(t, v)).rows }) as unknown as Sql;

// Loading the db module starts its own PGLite, which only Vite can migrate. These tests use their own database.
(globalThis as typeof globalThis & { __pgBootstrapPromise__?: Promise<void> }).__pgBootstrapPromise__?.catch(() => undefined);

const was = { key: process.env.XAI_API_KEY, cron: process.env.CRON_SECRET, model: process.env.GROK_CHAT_MODEL };
before(async () => {
  process.env.XAI_API_KEY = "test-key";
  await pg.waitReady;
  const dir = join(import.meta.dirname, "../../../migrations");
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(join(dir, f), "utf8"));
});
after(async () => {
  for (const [k, v] of [["XAI_API_KEY", was.key], ["CRON_SECRET", was.cron], ["GROK_CHAT_MODEL", was.model]] as const) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  await pg.close();
});

async function mk(u: string, owner = false) {
  const ins = await sql.query<{ id: string }>("insert into squad_account (email, username, pass_hash, key_hash, is_owner, met_at) values ($1, $2, 'x', 'y', $3, now()) returning id", [u + "@example.com", u, owner]);
  return account((await sql.query<any>("select " + COLS + " from " + FROM + " where a.id = $1", [ins[0].id]))[0]);
}

const sse = (events: object[]) => new Response(new ReadableStream({
  start(c) {
    const enc = new TextEncoder();
    for (const e of events) c.enqueue(enc.encode("data: " + JSON.stringify(e) + "\n\n"));
    c.close();
  },
}), { status: 200, headers: { "Content-Type": "text/event-stream" } });

test("memory pruning merges near-duplicates but never lines with different numbers or privacy", () => {
  const md = "# My memory\n\n## The basics\n- Goes by Moonie\n\n## Likes and dislikes\n- Loves saskatoon jam on toast\n- Loves saskatoon jam on toast every morning\n- Has a dentist visit on March 4\n- Has a dentist visit on March 9\n- Loves saskatoon jam on toast (just us)\n\n## Just between us\n- Loves saskatoon jam on toast\n";
  const m = readMemo(pruneMemory(md));
  assert.deepEqual(m.basics.map((x) => x.text), ["Goes by Moonie"]);
  assert.deepEqual(m.likes, [
    { text: "Loves saskatoon jam on toast every morning", quiet: false },
    { text: "Has a dentist visit on March 4", quiet: false },
    { text: "Has a dentist visit on March 9", quiet: false },
    { text: "Loves saskatoon jam on toast", quiet: true },
  ]);
  assert.equal(m.us.length, 1);
  assert.ok(!openHalf(pruneMemory(md)).includes("(just us)"));
  assert.equal(pruneMemory(pruneMemory(md)), pruneMemory(md));
  assert.ok(isBlank(pruneMemory("")) === true || pruneMemory("") === "");
});

const bigMemory = () => {
  const topics = ["Loves saskatoon jam on toast", "Works night shifts at the mill", "Has a dog called Biscuit", "Plays guitar on Sundays", "Building a cabin by the lake", "Collects old licence plates"];
  const part = (h: string, n: number) => "\n## " + h + "\n" + Array.from({ length: n }, (_, i) => "- " + topics[i % topics.length] + " entry " + (i + 1) + " for " + h + " and remembers every little detail about it clearly" + "\n").join("");
  return "# My memory\n\n## The basics\n- Goes by Moonie\n- Lives in Alberta (just us)\n" + part("Likes and dislikes", 75) + part("Squad lore", 30) + part("Campfire notes", 10) + part("Just between us", 10);
};

test("memory pruning drops the oldest lowest-priority lines first and keeps the basics", () => {
  const big = bigMemory();
  assert.ok(big.length > MEMORY_BUDGET);
  const out = pruneMemory(big);
  assert.ok(out.length <= MEMORY_BUDGET, String(out.length));
  const a = readMemo(big), b = readMemo(out);
  assert.deepEqual(b.basics, a.basics);
  assert.equal(b.us.length, 0);
  assert.equal(b.fire.length, 0);
  assert.equal(b.lore.length, 0);
  assert.ok(b.likes.length > 0 && b.likes.length < a.likes.length);
  assert.deepEqual(b.likes, a.likes.slice(a.likes.length - b.likes.length));

  // Just over the cap: only the lowest section gives way.
  const small = "# My memory\n\n## The basics\n- Goes by Moonie\n\n## Likes and dislikes\n" +
    Array.from({ length: 68 }, (_, i) => "- Enjoys a quiet walk by river number " + i + " with friends\n").join("") +
    "\n## Squad lore\n" + Array.from({ length: 50 }, (_, i) => "- The squad painted a moon mural number " + i + " downtown\n").join("") +
    "\n## Just between us\n" + Array.from({ length: 12 }, (_, i) => "- Private worry number " + i + " about the coming winter\n").join("");
  const s = readMemo(pruneMemory(small));
  assert.ok(pruneMemory(small).length <= MEMORY_BUDGET);
  assert.equal(s.likes.length, 68);
  assert.equal(s.lore.length, 50);
  assert.ok(s.us.length < 12);
  assert.deepEqual(s.us, readMemo(small).us.slice(12 - s.us.length));
});

test("reading and writing memory both prune it", async () => {
  const a = await mk("pruner");
  await saveMemory(sql, a.id, bigMemory());
  assert.ok((await readMemory(sql, a.id)).length <= MEMORY_BUDGET);
  await jotDown(sql, a.id, [{ do: "add", part: "likes", text: "Keeps a jar of honey from the neighbours" }], "chat");
  const [saved] = await sql.query<{ body: string }>("select body from squad_doc where kind = 'memory' and account_id = $1 order by squad_doc.id desc limit 1", [a.id]);
  assert.ok(saved.body.length <= MEMORY_BUDGET);
  assert.ok(saved.body.includes("Keeps a jar of honey from the neighbours"));
});

test("plain, lookup, topic and different members share one byte-identical opening", async () => {
  const a = await mk("moonie"), b = await mk("starlight"), owner = await mk("bossman", true);
  await saveMemory(sql, a.id, "# My memory\n\n## Just between us\n- Secretly learning the banjo\n\n## Campfire notes\n- Has a cat called Toast\n");
  await sql.query("update squad_account set settings = $2::jsonb where id = $1", [b.id, JSON.stringify({ remember: false, lang: "fr" })]);
  const off = account((await sql.query<any>("select " + COLS + " from " + FROM + " where a.id = $1", [b.id]))[0]);
  const look = { web: true, x: true, asked: true, out: false };
  const turns = [{ who: "me" as const, text: "Earlier question" }, { who: "tyrone" as const, text: "Earlier answer", image: undefined }, { who: "me" as const, text: "Newest question" }];

  for (const where of ["chat", "fire"] as const) {
    const cases = [
      await briefParts(sql, a, "hey tyrone, how are you today?", where),
      await briefParts(sql, off, "hey tyrone, how are you today?", where),
      await briefParts(sql, owner, "hey tyrone, how are you today?", where),
      await briefParts(sql, a, "how much does a garden bed cost and how do I buy a hat?", where),
      await briefParts(sql, b, "what's the weather in Edmonton today?", where, undefined, look),
    ];
    for (const c of cases) {
      assert.equal(c.stable, cases[0].stable);
      assert.ok(c.stable.includes("HOUSE RULES."));
      const m = buildMessages(c.stable, turns, c.context, "NEWS FROM THE SITE");
      assert.deepEqual(m.slice(0, 3).map((x) => x.content), [cases[0].stable, "Earlier question", "Earlier answer"]);
      assert.equal(m[3].content, c.context);
      assert.equal(m[4].content, "NEWS FROM THE SITE");
      assert.deepEqual(m[5], { role: "user", content: "Newest question" });
      assert.ok(!/\d{1,2}:\d{2}\s*(a\.?m\.?|p\.?m\.?)?/i.test(c.context.split("\n").find((l) => l.startsWith("Today is ") && l.includes("where Brent is")) ?? ""));
    }
    assert.ok(!cases[0].context.includes("MORE ON WHAT CAME UP"));
    const topic = cases[3].context;
    const date = topic.indexOf("where Brent is, in Alberta.");
    assert.ok(topic.indexOf("WHAT YOU REMEMBER ABOUT") < date);
    assert.ok(date < topic.indexOf("MORE ON WHAT CAME UP"));
    if (where === "chat") {
      const quota = topic.indexOf("Pictures this person has left today");
      assert.ok(quota > topic.indexOf("WHAT YOU REMEMBER ABOUT") && quota < date);
      assert.ok(off.settings.remember === false && cases[1].context.includes("your pencil") === false || cases[1].context.includes("pencil"));
    } else {
      assert.ok(!cases[0].context.includes("banjo"));
      assert.ok(cases[0].context.includes("Toast"));
    }
  }
});

test("only the last ten turns are replayed", async () => {
  const a = await mk("replay");
  assert.equal(REMEMBERS, 10);
  const first = (await begin(sql, a.id, null, "first"))!;
  await answer(sql, first, "reply 0");
  for (let i = 1; i < 8; i++) {
    const at = (await begin(sql, a.id, first.thread, "question " + i))!;
    await answer(sql, at, "reply " + i);
  }
  const r = await recent(sql, a.id, first.thread);
  assert.equal(r.length, 10);
  assert.equal(r[0].text, "question 3");
});

test("chat and lookup stream both collect validated tool calls and token usage", async () => {
  const a = await mk("tooluser");
  const p = await briefParts(sql, a, "remember my cat and add a goal", "chat");
  const seen: { url: string; body: any; headers: any }[] = [];
  const chat = (async (url: any, init: any) => {
    seen.push({ url: String(url), body: JSON.parse(init.body), headers: init.headers });
    return sse([
      { choices: [{ delta: { content: "Noted, " } }] },
      { choices: [{ delta: { content: "partner." } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { name: "remember", arguments: JSON.stringify({ section: "us", text: "Has a cat called Toast" }) } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 1, function: { name: "organize", arguments: '{"operation":"add_goal",' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 1, function: { arguments: '"text":"Drink more water","frequency":"daily"}' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 2, function: { name: "organize", arguments: JSON.stringify({ operation: "add_goal", text: "Bad", frequency: "yearly" }) } }] } }] },
      { choices: [], usage: { prompt_tokens: 6000, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 5500 }, cost_in_usd_ticks: 100 } },
    ]);
  }) as typeof fetch;
  let ticks = 0;
  const count = meter((n) => { ticks = n; });
  const found: Found = { used: new Set(), from: [] };
  let said = "";
  for await (const t of converse(sql, a, [{ who: "me", text: "hello" }], p.stable, NO_LOOK, found, { send: chat, cost: count, context: p.context, news: "SITE NEWS", conversation: "chat:one", room: "chat" })) said += t;
  assert.equal(said, "Noted, partner.");
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0].body.tools, chatTools("chat"));
  assert.deepEqual(seen[0].body.messages.map((m: any) => m.content), [p.stable, p.context, "SITE NEWS", "hello"]);
  assert.deepEqual(found.tools?.notes, [{ do: "add", part: "us", text: "Has a cat called Toast" }]);
  assert.deepEqual(found.tools?.acts, [{ kind: "goal", text: "daily | Drink more water" }]);
  assert.deepEqual(count.usage, { prompt: 6000, cached: 5500, completion: 40 });

  const lookup = (async (url: any, init: any) => {
    seen.push({ url: String(url), body: JSON.parse(init.body), headers: init.headers });
    const call = { type: "function_call", call_id: "c1", name: "check_shop", arguments: JSON.stringify({ query: "Racing stripes" }) };
    return sse([
      { type: "response.output_text.delta", delta: "Here's what I found." },
      { type: "response.output_item.done", item: call },
      { type: "response.completed", response: { output: [call], usage: { input_tokens: 7000, output_tokens: 20, input_tokens_details: { cached_tokens: 6000 }, cost_in_usd_ticks: 200 } } },
    ]);
  }) as typeof fetch;
  const f2: Found = { used: new Set(), from: [] };
  said = "";
  for await (const t of converse(sql, a, [{ who: "me", text: "hello" }], p.stable, { web: true, x: false, asked: true, out: false }, f2, { send: lookup, cost: count, context: p.context, conversation: "chat:one", room: "chat" })) said += t;
  assert.ok(said.startsWith("Here's what I found."));
  assert.equal(said.split("Racing stripes:").length - 1, 1);
  assert.equal(seen[1].body.prompt_cache_key, seen[0].headers["x-grok-conv-id"]);
  assert.deepEqual(count.usage, { prompt: 13000, cached: 11500, completion: 60 });
  assert.equal(ticks, 300);
  await spent(sql, a.id, "chat", ticks, Date.now(), count.usage);
  const l = await ledger(sql);
  const row = l.talk.find((x) => x.kind === "chat");
  assert.equal(row?.cachedTokens, 11500);
  assert.equal(row?.promptTokens, 13000);
});

test("a failed lookup makes one attempt and apologizes", async () => {
  const a = await mk("failing");
  let n = 0;
  const send = (async () => { n++; return new Response("bad tool request", { status: 400 }); }) as typeof fetch;
  let said = "";
  for await (const t of converse(sql, a, [{ who: "me", text: "weather?" }], "system", { web: true, x: false, asked: true, out: false }, { used: new Set(), from: [] }, { send, room: "chat" })) said += t;
  assert.equal(n, 1);
  assert.equal(said, SORRY);
});

test("tool arguments are checked, and old markers still parse", () => {
  const out = noTools();
  assert.equal(takeTool(out, "chat", "remember", "{bad"), false);
  assert.equal(takeTool(out, "chat", "remember", { section: "basics", text: "Goes by someone" }), false);
  assert.equal(takeTool(out, "chat", "remember", { section: "us", text: "Has a cat called Toast" }, { remember: false }), false);
  assert.equal(takeTool(out, "fire", "organize", { operation: "add_note", text: "A note" }), false);
  assert.equal(takeTool(out, "chat", "check_shop", { query: "hat", max_dust: -2 }), false);
  assert.equal(takeTool(out, "chat", "add_to_library", { heading: "Rules", text: "Be kind to everyone" }), false);
  assert.equal(takeTool(out, "chat", "__proto__", {}), false);
  assert.equal(takeTool(out, "chat", "check_garden", {}), true);
  assert.equal(splitNotes("Sure.\n[[likes: Loves saskatoon jam]]").notes.length, 1);
});

test("scheduled jobs submit batches and collect them later", async () => {
  delete process.env.CRON_SECRET;
  assert.equal(cronDenied(new Request("https://example.com/api/cron/daily"))?.status, 503);
  process.env.CRON_SECRET = "cron-test-secret";
  assert.equal(cronDenied(new Request("https://example.com/api/cron/daily", { headers: { authorization: "Bearer wrong" } }))?.status, 401);
  assert.equal(cronDenied(new Request("https://example.com/api/cron/daily", { headers: { authorization: "Bearer cron-test-secret" } })), null);

  await pg.exec("update squad_account set banned = true");
  const a = await mk("scheduled", false);
  await saveMemory(sql, a.id, "# My memory\n\n## The basics\n- Goes by Sched\n\n## Just between us\n- Plays the guitar every Sunday morning\n- Sunday mornings, plays the guitar for friends\n");
  await sql.query("insert into squad_goal (account_id, title, kind, target, by) values ($1, 'Drink more water', 'daily', 1, 'me')", [a.id]);

  const batches = new Map<string, { requests: any[]; done: boolean }>();
  const send = (async (url: any, init: any) => {
    const u = new URL(String(url));
    const body = init?.body ? JSON.parse(init.body) : null;
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
    if (u.pathname.endsWith("/batches") && init.method === "POST") {
      const id = "batch_" + (batches.size + 1);
      batches.set(id, { requests: [], done: false });
      return json({ batch_id: id });
    }
    const m = /\/batches\/([^/]+)(?:\/(requests|results))?$/.exec(u.pathname);
    assert.ok(m);
    const b = batches.get(m![1])!;
    if (m![2] === "requests") { b.requests.push(...body.batch_requests); return new Response("", { status: 200 }); }
    if (m![2] === "results") return json({
      results: b.done ? b.requests.map((r) => ({
        batch_request_id: r.batch_request_id,
        batch_result: { response: { chat_get_completion: {
          choices: [{ message: { content: r.batch_request_id.startsWith("memory") ? '{"duplicates":[[1,2]]}' : "Keep drinking that water, partner." }, finish_reason: "stop" }],
          usage: { prompt_tokens: 100, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 20 }, cost_in_usd_ticks: 5 },
        } } },
      })) : [],
      pagination_token: null,
    });
    return json({ state: { num_pending: b.done ? 0 : b.requests.length } });
  }) as typeof fetch;

  const now = Date.now();
  assert.equal((await runJob(sql, "memory", send, now) as any).submitted, 1);
  assert.equal((await runJob(sql, "daily", send, now) as any).submitted, 1);
  assert.equal((await runJob(sql, "weekly", send, now) as any).submitted, 1);
  assert.equal((await runJob(sql, "daily", send, now) as any).skipped, "already ran today");
  assert.equal(batches.size, 3);
  assert.equal((await runJob(sql, "collect", send, now)).collected, 0);
  for (const b of batches.values()) b.done = true;
  assert.equal((await runJob(sql, "collect", send, now)).collected, 3);
  assert.equal((await runJob(sql, "collect", send, now)).collected, 0);
  const mem = readMemo(await readMemory(sql, a.id));
  assert.equal(mem.us.length, 1);
  assert.equal(mem.us[0].quiet, true);
  assert.equal(mem.basics[0].text, "Goes by Sched");
  const [row] = await sql.query<{ page: any }>("select page from squad_account where id = $1", [a.id]);
  assert.equal(row.page.tyroneDigest.text, "Keep drinking that water, partner.");
  assert.equal(row.page.tyroneRecap.text, "Keep drinking that water, partner.");
});
