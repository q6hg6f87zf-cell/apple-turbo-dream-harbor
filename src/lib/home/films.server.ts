import { Script } from "node:vm";
import type { Sql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { allow, type Account } from "./accounts.server";
import { AUTHOR, readCode } from "./author.server";
import { FILMS_A_DAY, FILMS_EVERYONE, filmLine, MOST_MENDS, reelLine, type Film, type FilmOrder, type FilmQuota, type FilmWhy, type Shape } from "./films";
import { limits, onTeam, paused } from "./images.server";
import { dayIn, resetAfter } from "./images";
import { begin } from "./talk.server";
import { badKey, chatModel, events, ticksOf, xaiAt, xaiKey } from "./xai.server";

/** Where Tyrone's videos are written, counted and kept. The filming happens on the phone that's watching. */
const STALE = "10 minutes";
const aDay = () => { const v = env("FILMS_A_DAY"); return v && /^\d{1,3}$/.test(v) ? Number(v) : FILMS_A_DAY; };
export async function filmQuota(sql: Sql, me: Account, now = Date.now()): Promise<FilmQuota> {
  const { zone } = limits();
  const [free, off, used] = await Promise.all([onTeam(sql, me), paused(sql), sql.query<{ n: unknown }>(`select count(*) as n from squad_film where account_id = $1 and day = $2::date and slot is not null and (state = 'done' or state = 'held' and at > now() - interval '${STALE}')`, [me.id, dayIn(zone, now)])]);
  return { left: Math.max(0, aDay() - Number(used[0].n)), limit: aDay(), resetAt: new Date(resetAfter(zone, now)).toISOString(), free, paused: off };
}
/** Holds one of today's, the same way pictures do: the database won't have two rows with the same number, however fast they tap. */
export async function holdFilm(sql: Sql, me: Account, a: FilmOrder & { key: string }, now = Date.now()): Promise<{ ok: true; id: string } | { ok: false; error: "limit" | "already" | "everyone" | "slow down" }> {
  const day = dayIn(limits().zone, now);
  for (const x of await sql.query<{ id: string }>(`select id::text from squad_film where account_id = $1 and state = 'held' and at < now() - interval '${STALE}'`, [me.id])) await dropFilm(sql, x.id, "lost");
  const free = await onTeam(sql, me);
  if (!me.owner && Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_film where day = $1::date and state <> 'failed'", [day]))[0].n) >= FILMS_EVERYONE) return { ok: false, error: "everyone" };
  if (!free && !(await allow(sql, `film-try:${me.id}`, aDay() * 4, 1440))) return { ok: false, error: "slow down" };
  const most = aDay();
  for (let i = 0; i < 6; i += 1) {
    const got = await sql.query<{ id: string }>(
      `insert into squad_film (account_id, key, day, shape, secs, brief, was, slot)
       select $1, $2, $3::date, $4, $5, $6, (select id from squad_film where id = $7::uuid and account_id = $1), ${free ? "null" : "s"} from generate_series(1, ${free ? "1" : "$8::int"}) s
       ${free ? "" : "where not exists (select 1 from squad_film x where x.account_id = $1 and x.day = $3::date and x.slot = s and x.state <> 'failed') order by s"} limit 1 on conflict do nothing returning id::text`, [me.id, a.key, day, a.shape, a.secs, a.brief, a.was || null, ...(free ? [] : [most])]);
    if (got[0]) return { ok: true, id: got[0].id };
    if ((await sql.query("select 1 from squad_film where account_id = $1 and key = $2", [me.id, a.key])).length) return { ok: false, error: "already" };
    if (Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_film where account_id = $1 and day = $2::date and slot between 1 and $3 and state <> 'failed'", [me.id, day, most]))[0].n) >= most) return { ok: false, error: "limit" };
  }
  return { ok: false, error: "limit" };
}
export async function noteFilm(sql: Sql, me: Account, id: string, a: FilmOrder, thread: string | null): Promise<string | null> {
  const t = (await begin(sql, me.id, thread, filmLine(a))) ?? (thread ? await begin(sql, me.id, null, filmLine(a)) : null);
  if (t) await sql.query("update squad_film set thread_id = $2, turn = $3 where id = $1", [id, t.thread, t.turn]);
  return t?.thread ?? null;
}
export async function keepFilm(sql: Sql, id: string, f: { title: string; code: string; ticks: number }): Promise<boolean> {
  return (await sql.query(
    `with i as (update squad_film set state = 'done', title = $2, code = $3, ticks = ticks + $4, done_at = now() where id = $1 and state = 'held' returning thread_id, turn),
      t as (insert into squad_turn (thread_id, who, body, answers) select thread_id, 'tyrone', $5, turn from i where thread_id is not null returning id)
     select 1 from i`, [id, f.title, f.code, f.ticks, reelLine(id)])).length > 0;
}
/** Gives the slot back and takes it out of the conversation, as if it was never asked for. */
export async function dropFilm(sql: Sql, id: string, why: FilmWhy, ticks = 0) {
  const r = (await sql.query<{ thread: string | null; turn: string | null }>("update squad_film set state = 'failed', why = $2, ticks = ticks + $3, done_at = now() where id = $1 and state <> 'failed' returning thread_id::text as thread, turn::text as turn", [id, why, ticks]))[0];
  if (!r?.thread || !r.turn) return;
  await sql.query("delete from squad_turn where thread_id = $2 and (id = $1::bigint or answers = $1::bigint)", [r.turn, r.thread]);
  await sql.query("delete from squad_thread h where h.id = $1 and not exists (select 1 from squad_turn t where t.thread_id = h.id)", [r.thread]);
}
type Row = Film & { state: "held" | "done" | "failed"; why: FilmWhy | ""; thread: string | null; at: string; key: string; was: string | null; mends: number };
const ROW = "select id::text, key::text, title, shape, secs, code, brief, state, why, mends, was::text, thread_id::text as thread, at::text from squad_film where account_id = $1";
export const filmBy = async (sql: Sql, me: Account, by: { id?: string; key?: string }) => (await sql.query<Row>(`${ROW} and ${by.id ? "id" : "key"} = $2::uuid`, [me.id, by.id ?? by.key]))[0] ?? null;
export const filmsOnTheWay = async (sql: Sql, me: Account) => (await sql.query<Row>(`${ROW} and state = 'held' and at > now() - interval '${STALE}' order by at`, [me.id])).map((r) => ({ key: r.key, shape: r.shape, secs: r.secs, brief: r.brief, was: r.was ?? "", thread: r.thread, at: new Date(r.at).toISOString() }));
/** The last one that turned up in this conversation: what "make it slower" means. */
export const lastFilm = async (sql: Sql, me: Account, thread: string) => (await sql.query<{ id: string; shape: Shape; secs: number }>("select id::text, shape, secs from squad_film where account_id = $1 and thread_id = $2 and state = 'done' order by done_at desc limit 1", [me.id, thread]))[0] ?? null;

/** Reads the code without running a word of it, to catch a missing bracket before anybody's phone does. */
export function slip(code: string): string {
  try { new Script(`(function (s) { "use strict";\n${code}\n})`); return ""; } catch (e) { return e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 300) : "It doesn't read as JavaScript."; }
}
export type Wrote = { ok: true; title: string; code: string; ticks: number } | { ok: false; why: FilmWhy; ticks: number; said: string };
/** How long he may think before he starts. Left alone Grok thinks as hard as it can, and that can use up the whole five minutes a page is allowed to take. */
const EFFORT = () => { const e = env("GROK_FILM_EFFORT") ?? ""; return ["low", "medium", "high"].includes(e) ? e : "low"; };
/** Sits him down to write. `line` hears how many lines he's got so far. */
export async function write(ask: { brief: string; shape: Shape; secs: number; previous?: string; broke?: string }, line: (n: number) => void = () => undefined, send: typeof fetch = fetch, again = true, by = Date.now() + 280_000): Promise<Wrote> {
  const user = JSON.stringify({ shape: ask.shape, seconds: ask.secs, ...(ask.broke ? { brief: "This film's code stopped with an error. Fix it, change nothing else about the film, and give back the whole thing.", error: ask.broke, previous: ask.previous } : ask.previous ? { change: ask.brief, previous: ask.previous } : { brief: ask.brief }) });
  let said = "";
  let ticks = 0;
  let end = "";
  const began = Date.now();
  const ask1 = (effort: object) => send(`${xaiAt()}/chat/completions`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: xaiKey() }, signal: AbortSignal.timeout(Math.max(20_000, by - Date.now())),
      body: JSON.stringify({ model: env("GROK_FILM_MODEL") || chatModel(), stream: true, stream_options: { include_usage: true }, max_tokens: 48_000, ...effort, messages: [{ role: "system", content: AUTHOR }, { role: "user", content: user }] }),
    });
  try {
    let r = await ask1({ reasoning_effort: EFFORT() });
    // Some models don't take the setting. They can do it their own way.
    if (r.status === 400 && /reasoning/i.test(await r.clone().text().catch(() => ""))) r = await ask1({});
    if (!r.ok || !r.body) { const why = await r.text().catch(() => ""); return { ok: false, why: r.status === 429 ? "crowded" : badKey(r.status, why) || [401, 402, 403, 404].includes(r.status) ? "asleep" : "lost", ticks: 0, said: `${r.status} ${why.slice(0, 200)}` }; }
    let told = 0;
    for await (const e of events(r)) {
      const u = ticksOf(e.usage); if (u) ticks = u;
      const c = (e.choices as { delta?: { content?: string }; finish_reason?: string | null }[] | undefined)?.[0];
      if (c?.finish_reason) end = c.finish_reason;
      const w = c?.delta?.content;
      if (!w) continue;
      said += w;
      if (said.length > 120_000) break;
      const n = said.split("\n").length;
      if (n - told >= 6) { told = n; line(n); }
    }
  } catch (e) {
    const s = Math.round((Date.now() - began) / 1000);
    const slow = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, why: "lost", ticks, said: slow ? `Grok ran out of time after ${s} seconds, ${said ? `with ${said.split("\n").length} lines written` : "still thinking, with nothing written"}.` : `The line to Grok dropped after ${s} seconds: ${e instanceof Error ? e.message : "failed"}` };
  }
  if (/^\W*NO\W*$/.test(said)) return { ok: false, why: "refused", ticks, said: "" };
  const f = readCode(said);
  if (!f) return { ok: false, why: "lost", ticks, said: end === "length" ? "Grok used up all its room before it finished the code." : `Grok sent ${said.length} characters with no usable code in them: ${said.replace(/\s+/g, " ").slice(0, 120)}` };
  const wrong = slip(f.code);
  if (!wrong) return { ok: true, ...f, ticks };
  // No time left to put it right here. The phone finds the same slip in a moment and asks for it on a fresh clock.
  if (again && by - Date.now() < 90_000) return { ok: true, ...f, ticks };
  if (!again) return { ok: false, why: "broke", ticks, said: wrong };
  const fixed = await write({ ...ask, previous: f.code, broke: wrong }, line, send, false, by);
  return { ...fixed, ticks: fixed.ticks + ticks, ...(fixed.ok && !fixed.title && { title: f.title }) };
}
/** It ran on a phone and fell over. He gets two goes at putting it right. */
export async function mendFilm(sql: Sql, me: Account, id: string, broke: string, send: typeof fetch = fetch): Promise<{ film: Film | null; ticks: number }> {
  const f = (await sql.query<Row>(`update squad_film set mends = mends + 1 where account_id = $1 and id = $2::uuid and state = 'done' and mends < ${MOST_MENDS} returning id::text, title, shape, secs, code, brief`, [me.id, id]))[0];
  if (!f) return { film: null, ticks: 0 };
  const w = await write({ brief: f.brief, shape: f.shape, secs: f.secs, previous: f.code, broke }, undefined, send);
  await sql.query("update squad_film set ticks = ticks + $2, code = coalesce($3, code) where id = $1::uuid", [id, w.ticks, w.ok ? w.code : null]);
  return { film: w.ok ? { id: f.id, title: f.title, shape: f.shape, secs: f.secs, brief: f.brief, code: w.code } : null, ticks: w.ticks };
}
