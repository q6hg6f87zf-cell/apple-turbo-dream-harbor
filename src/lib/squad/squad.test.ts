import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { parseSync, type SyncPayload } from "./contract";
import { join as signUp, linkDiscord, meet, openSession, readHome, saveProfile, setHidden, whoIs } from "../home/accounts.server";
import { applySync, forgetMemory, readBoard, readPulse } from "./store";

/** Real SQL on a real Postgres, with every migration applied from disk, as production does. */
const MIGRATIONS = join(import.meta.dirname, "../../../migrations");
const A = "111111111111111111";
const B = "222222222222222222";
const k = (n: number) => `moon_${String(n).padStart(18, "0")}`;
const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;

const row = (n: number, name: string, points: number, extra = {}) => ({ key: k(n), name, points, comments: points * 2, likes: 10, shares: 0, lives: 3, movement: null, ...extra });
const board = (period: string, rows: unknown[]) => ({ period, key: `${period}:x`, label: period, totals: { people: rows.length, comments: 40, likes: 900, shares: 2, lives: 4 }, rows });
const live = (over = {}) => ({ id: "tls_one", on: true, startedAt: Date.now() - 60_000, endedAt: 0, viewers: 210, peak: 260, likes: 5000, comments: 80, shares: 4, ...over });
let rev = 0;
const payload = (over: Record<string, unknown> = {}) => ({
  v: 1, revision: ++rev, sentAt: Date.now(), live: null,
  boards: [board("week", [row(1, "Ann", 50), row(2, "Bo", 90.5), row(3, "Cy", 50)]), board("all", [row(1, "Ann", 1200), row(2, "Bo", 700), row(3, "Cy", 80)])],
  members: [{ discordId: A, name: "Ann", person: k(1) }, { discordId: B, name: "Bo", person: k(2) }],
  ...over,
});
async function send(p: unknown) {
  const parsed = parseSync(p);
  assert.ok(parsed.ok, parsed.ok ? "" : parsed.error);
  return applySync(sql, (parsed as { value: SyncPayload }).value);
}
/** Someone with an account here who linked the Discord login Tyrone knows them by. */
const tokens = new Map<string, string>();
async function member(id: string) {
  const name = `rider_${id[0]}`;
  if (!tokens.has(id)) {
    const made = await signUp(sql, { email: `${name}@example.com`, username: name, password: "campfire coffee" });
    assert.ok(typeof made === "object");
    const token = await openSession(sql, made.id);
    tokens.set(id, token);
    assert.ok((await saveProfile(sql, (await whoIs(sql, token))!, { birth: { month: 6, day: 15 }, callName: name, adult: true, rules: true, noTiktok: true, country: "IS", map: "off" })).ok);
    assert.equal(await meet(sql, (await whoIs(sql, token))!), null);
    assert.ok(await linkDiscord(sql, made.id, id));
  }
  return (await whoIs(sql, tokens.get(id)!))!;
}
const star = async (id: string) => (await member(id)).personKey;

before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(MIGRATIONS)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(join(MIGRATIONS, f), "utf8"));
});
beforeEach(() => {
  tokens.clear();
  return pg.exec("truncate live_visit, live_tie, live_base, live_rank, live_seen, squad_source, squad_live, squad_person, squad_member, squad_board, squad_board_row, squad_account, squad_try, squad_setting, hollow_tyrone_memory, hollow_tyrone_promise, hollow_world_event cascade");
});
after(() => pg.close());

test("before Tyrone's first message the site says nothing, not zero", async () => {
  assert.deepEqual(await readPulse(sql), { live: null, week: null, updatedAt: null, knock: false, drop: null });
});

test("the public numbers are totals and never contain a person", async () => {
  await send(payload({ live: live() }));
  const pulse = await readPulse(sql);
  assert.equal(pulse.live?.viewers, 210);
  assert.deepEqual(pulse.week, { people: 3, comments: 40, likes: 900, lives: 4 });
  assert.doesNotMatch(JSON.stringify(pulse), /Ann|Bo|Cy|moon_|1{18}/);
});

test("gift totals, handles and photos are dropped at the door", async () => {
  const p = payload();
  (p.boards[0] as { rows: Record<string, unknown>[] }).rows[0] = { ...row(1, "Ann", 5), diamonds: 9999, handle: "ann_tt", avatarUrl: "https://x/y.jpg" };
  const parsed = parseSync(p);
  assert.ok(parsed.ok);
  assert.doesNotMatch(JSON.stringify(parsed), /diamonds|9999|ann_tt|x\/y/);
});

test("a late, older snapshot cannot overwrite a newer one", async () => {
  const old = payload();
  const fresh = payload({ boards: [board("week", [row(2, "Bo", 100)])] });
  assert.equal((await send(fresh)).applied, true);
  assert.equal((await send(old)).applied, false);
  await sql.query("select 1");
  await send(payload({ boards: [board("week", [row(1, "Ann", 5), row(2, "Bo", 1)])] }));
  assert.equal((await readBoard(sql, await star(A), "week", "points"))?.rows[0].name, "Ann");
});

test("a bad row rolls the whole snapshot back", async () => {
  await send(payload());
  const p = parseSync(payload()) as { ok: true; value: SyncPayload };
  p.value.boards[1].rows[0].comments = -1;
  await assert.rejects(applySync(sql, p.value));
  const b = await readBoard(sql, await star(A), "week", "points");
  assert.equal(b?.rows.length, 3);
});

test("ranks tie fairly, and you always see your own place", async () => {
  await send(payload());
  const b = await readBoard(sql, await star(A), "week", "points");
  assert.deepEqual(b?.rows.map((r) => [r.name, r.rank, r.me]), [["Bo", 1, false], ["Ann", 2, true], ["Cy", 2, false]]);
  const many = Array.from({ length: 150 }, (_, i) => row(i + 10, `P${i}`, 1000 - i));
  await send(payload({ boards: [board("week", [...many, row(1, "Ann", 1)])] }));
  const long = await readBoard(sql, await star(A), "week", "points");
  assert.equal(long?.rows.length, 100);
  assert.equal(long?.me?.rank, 151);
});

test("hiding your name works for others, survives a sync, and still shows you yourself", async () => {
  await send(payload());
  await setHidden(sql, await member(B), true);
  await send(payload());
  assert.equal((await readBoard(sql, await star(A), "week", "points"))?.rows[0].name, null);
  assert.equal((await readBoard(sql, await star(B), "week", "points"))?.rows[0].name, "Bo");
  assert.equal((await readHome(sql, await member(B)) as { hidden: boolean }).hidden, true);
});

test("dropping off Tyrone's list unties the star but keeps the account; an empty list unties nobody", async () => {
  await send(payload());
  await send(payload({ members: [] }));
  assert.equal(await star(B), k(2));
  await send(payload({ members: [{ discordId: A, name: "Ann", person: k(1) }] }));
  assert.equal(await star(B), null);
  assert.equal((await member(B)).met, true);
});

test("members can swap or re-link stars without breaking the sync", async () => {
  await send(payload());
  await send(payload({ members: [{ discordId: A, name: "Ann", person: k(2) }, { discordId: B, name: "Bo", person: k(1) }] }));
  assert.equal((await member(A)).personKey, k(2));
  const two = parseSync(payload({ members: [{ discordId: A, name: "Ann", person: k(1) }, { discordId: B, name: "Bo", person: k(1) }] }));
  assert.ok(two.ok);
  assert.equal(two.value.members[1].person, null);
});

test("someone removed from every board is forgotten", async () => {
  await send(payload());
  await send(payload({ boards: [board("week", [row(1, "Ann", 5)]), board("all", [row(1, "Ann", 5)])] }));
  assert.equal((await sql.query("select 1 from squad_person where person_key = $1", [k(3)])).length, 0);
});

test("LIVE ends when Tyrone says so, or when he goes quiet", async () => {
  await send(payload({ live: live() }));
  await pg.exec("update squad_live set observed_at = now() - interval '5 minutes'");
  assert.equal((await readPulse(sql)).live, null);
  await send(payload({ live: live({ viewers: 90, peak: 100 }) }));
  assert.equal((await readPulse(sql)).live?.peak, 260);
  await send(payload({ live: live({ on: false, endedAt: Date.now() }) }));
  assert.equal((await readPulse(sql)).live, null);
});

test("forget removes the memory, its promise and its event, and only your own", async () => {
  await send(payload());
  await pg.exec(`insert into hollow_tyrone_memory (id, discord_id, kind, claim, source) values ('mem-a', '${A}', 'promise', 'Likes the late LIVEs', 'discord'), ('mem-b', '${B}', 'fact', 'Has a dog', 'discord');
    insert into hollow_tyrone_promise (id, discord_id, kind, subject, source, related_memory_id) values ('prm-a', '${A}', 'keep', 'late LIVEs', 'discord', 'mem-a');
    insert into hollow_world_event (id, event_type, discord_id, idempotency_key) values ('evt-a', 'tyrone.memory_recorded', '${A}', 'mem:mem-a');`);
  assert.equal(await forgetMemory(sql, A, "mem-b"), false);
  assert.equal(await forgetMemory(sql, A, "mem-a"), true);
  const left = await sql.query<{ n: number }>("select (select count(*) from hollow_tyrone_memory)::int + (select count(*) from hollow_tyrone_promise)::int + (select count(*) from hollow_world_event)::int as n");
  assert.equal(left[0].n, 1);
  assert.deepEqual((await readHome(sql, await member(A)) as { memories: unknown[] }).memories, []);
});

test("your card counts ties the same way the board does", async () => {
  await send(payload());
  const me = await readHome(sql, await member(A));
  assert.ok(me.state === "in");
  assert.deepEqual(me.standing, { points: 1200, lives: 3, rank: 1, squadRank: 1, week: { points: 50, rank: 2 } });
});

test("malformed messages are refused with a reason", () => {
  for (const [bad, why] of [
    [null, /payload/], [payload({ v: 2 }), /version/], [payload({ sentAt: 5 }), /sentAt/], [payload({ boards: [board("year", [])] }), /period/],
    [payload({ boards: [board("week", [row(1, "A", 1), row(1, "A", 1)])] }), /duplicate/], [payload({ boards: [board("week", [row(1, "\u202e\u0007", 1)])] }), /name/],
    [payload({ boards: [board("week", [row(1, "A", Number.NaN)])] }), /points/], [payload({ members: [{ discordId: "12", name: "x", person: null }] }), /discord id/],
  ] as const) {
    const r = parseSync(bad);
    assert.ok(!r.ok && why.test(r.error), JSON.stringify(r));
  }
});
