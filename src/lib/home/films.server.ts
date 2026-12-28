import { Script } from "node:vm";
import type { Sql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { allow, type Account } from "./accounts.server";
import { author, fixer, looker, planner, readCode, readPlan, scorer } from "./author.server";
import { readFilmMd } from "./docs.server";
import { readReason } from "./lessons";
import { learnFrom, study } from "./lessons.server";
import { FILMS_A_DAY, FILMS_EVERYONE, filmLine, LONG_SECS, looksFor, MOST_BRIEF, MOST_MENDS, MOST_TRIES, readBrief, reelLine, type Slate, type Film, type FilmOrder, type FilmQuota, type FilmWhy, type Plan, type Scene, type Shape } from "./films";
import { limits, onTeam, paused, spent } from "./images.server";
import { dayIn, resetAfter } from "./images";
import { begin } from "./talk.server";
import { askGrok, badKey, chatModel, effort as howHard, events, ticksOf, whyNot } from "./xai.server";

/**
 * Where Tyrone's videos are planned, written, checked, counted and kept. A page here is only allowed five minutes, so the
 * work is cut into steps (the plan, each scene, the music, a look at the stills) and the phone that's watching asks for
 * them one by one. Each step finishes and is kept even if the phone's gone, so it can pick up where it left off.
 */
/** Nobody's touched it for this long: it's not coming back. */
const STALE = "40 minutes";
const aDay = () => { const v = env("FILMS_A_DAY"); return v && /^\d{1,3}$/.test(v) ? Number(v) : FILMS_A_DAY; };
export async function filmQuota(sql: Sql, me: Account, now = Date.now()): Promise<FilmQuota> {
  const { zone } = limits();
  const [free, off, used] = await Promise.all([onTeam(sql, me), paused(sql), sql.query<{ n: unknown; long: unknown }>(`select count(*) as n, count(*) filter (where secs > ${LONG_SECS}) as long from squad_film where account_id = $1 and day = $2::date and slot is not null and (state = 'done' or state = 'held' and beat_at > now() - interval '${STALE}')`, [me.id, dayIn(zone, now)])]);
  return { left: Math.max(0, aDay() - Number(used[0].n)), limit: aDay(), resetAt: new Date(resetAfter(zone, now)).toISOString(), free, paused: off, longGone: !free && Number(used[0].long) > 0 };
}
/** Holds one of today's, the same way pictures do: the database won't have two rows with the same number, however fast they tap. */
export async function holdFilm(sql: Sql, me: Account, a: FilmOrder & { key: string }, now = Date.now()): Promise<{ ok: true; id: string } | { ok: false; error: "limit" | "already" | "everyone" | "slow down" | "long" }> {
  const day = dayIn(limits().zone, now);
  for (const x of await sql.query<{ id: string }>(`select id::text from squad_film where account_id = $1 and state = 'held' and beat_at < now() - interval '${STALE}'`, [me.id])) await dropFilm(sql, x.id, "lost");
  const free = await onTeam(sql, me);
  if (!me.owner && Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_film where day = $1::date and state <> 'failed'", [day]))[0].n) >= FILMS_EVERYONE) return { ok: false, error: "everyone" };
  if (!free && !(await allow(sql, `film-try:${me.id}`, aDay() * 4, 1440))) return { ok: false, error: "slow down" };
  // One long one a day each.
  if (!free && a.secs > LONG_SECS && (await filmQuota(sql, me, now)).longGone) return { ok: false, error: "long" };
  const most = aDay();
  for (let i = 0; i < 6; i += 1) {
    const got = await sql.query<{ id: string }>(
      `insert into squad_film (account_id, key, day, shape, secs, brief, was, slot)
       select $1, $2, $3::date, $4, $5, $6, (select id from squad_film where id = $7::uuid and account_id = $1), ${free ? "null" : "s"} from generate_series(1, ${free ? "1" : "$8::int"}) s
       ${free ? "" : "where not exists (select 1 from squad_film x where x.account_id = $1 and x.day = $3::date and x.slot = s and x.state <> 'failed') order by s"} limit 1 on conflict do nothing returning id::text`, [me.id, a.key, day, a.shape, a.secs, a.brief, a.was || null, ...(free ? [] : [most])]);
    if (got[0]) return { ok: true, id: got[0].id };
    if ((await sql.query("select 1 from squad_film where account_id = $1 and key = $2", [me.id, a.key])).length) return { ok: false, error: "already" };
    if (a.secs > LONG_SECS && (await filmQuota(sql, me, now)).longGone) return { ok: false, error: "long" };
    if (Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_film where account_id = $1 and day = $2::date and slot between 1 and $3 and state <> 'failed'", [me.id, day, most]))[0].n) >= most) return { ok: false, error: "limit" };
  }
  return { ok: false, error: "limit" };
}
export async function noteFilm(sql: Sql, me: Account, id: string, a: FilmOrder, thread: string | null): Promise<string | null> {
  const t = (await begin(sql, me.id, thread, filmLine(a))) ?? (thread ? await begin(sql, me.id, null, filmLine(a)) : null);
  if (t) await sql.query("update squad_film set thread_id = $2, turn = $3 where id = $1", [id, t.thread, t.turn]);
  return t?.thread ?? null;
}
/** Still at it. What it cost goes on the film and on the bill in one go, so scenes written side by side can't be counted twice. */
export async function beat(sql: Sql, id: string, ticks = 0) {
  const a = (await sql.query<{ a: string }>("update squad_film set beat_at = now(), ticks = ticks + $2 where id = $1::uuid returning account_id::text as a", [id, ticks]))[0];
  if (a && ticks) await spent(sql, a.a, "film", ticks);
}
/** The plan's in. Every scene gets a row, empty for now, and any that haven't changed since the earlier film are filled in. */
export async function keepPlan(sql: Sql, id: string, plan: Plan, old: Scene[] = []): Promise<void> {
  await sql.query("update squad_film set plan = $2, title = $3, beat_at = now() where id = $1 and state = 'held'", [id, JSON.stringify(plan), plan.title]);
  for (const [n, x] of plan.scenes.entries()) {
    const same = x.same && x.from !== undefined ? old[x.from] : undefined;
    // Code is written for a length. A different one means writing it again.
    const code = same && Math.abs(same.secs - x.secs) < 0.05 ? same.code : "";
    await sql.query("insert into squad_film_scene (film_id, n, secs, code, looks) values ($1, $2, $3, $4, $5) on conflict do nothing", [id, n, x.secs, code, code ? 9 : 0]);
  }
}
/** Everything's written: put it in the conversation. Safe to call as often as you like. */
export async function finish(sql: Sql, id: string): Promise<boolean> {
  return (await sql.query(
    `with i as (update squad_film f set state = 'done', done_at = now(), beat_at = now() where id = $1 and state = 'held' and plan <> ''
        and not exists (select 1 from squad_film_scene s where s.film_id = f.id and s.code = '')
        and (score <> '' or (select count(*) from squad_film_scene s where s.film_id = f.id) = 1) returning thread_id, turn),
      t as (insert into squad_turn (thread_id, who, body, answers) select thread_id, 'tyrone', $2, turn from i where thread_id is not null returning id)
     select 1 from i`, [id, reelLine(id)])).length > 0;
}
/** Gives the slot back and takes it out of the conversation, as if it was never asked for. */
export async function dropFilm(sql: Sql, id: string, why: FilmWhy, ticks = 0) {
  const r = (await sql.query<{ thread: string | null; turn: string | null }>("update squad_film set state = 'failed', why = $2, ticks = ticks + $3, done_at = now() where id = $1 and state <> 'failed' returning thread_id::text as thread, turn::text as turn", [id, why, ticks]))[0];
  if (!r?.thread || !r.turn) return;
  await sql.query("delete from squad_turn where thread_id = $2 and (id = $1::bigint or answers = $1::bigint)", [r.turn, r.thread]);
  await sql.query("delete from squad_thread h where h.id = $1 and not exists (select 1 from squad_turn t where t.thread_id = h.id)", [r.thread]);
}
type Row = { id: string; title: string; shape: Shape; secs: number; brief: string; plan: string; score: string; state: "held" | "done" | "failed"; why: FilmWhy | ""; thread: string | null; at: string; key: string; was: string | null; liked: number; because: string; teaches: boolean };
type SceneRow = { n: number; secs: number; code: string; tries: number; mends: number; looks: number; busy: boolean };
export type Whole = Omit<Row, "plan"> & { plan: Plan | null; rows: SceneRow[] };
const ROW = "select id::text, key::text, title, shape, secs, brief, plan, score, state, why, liked, because, teaches, was::text, thread_id::text as thread, at::text from squad_film where account_id = $1";
const planOf = (v: string): Plan | null => { try { return v ? (JSON.parse(v) as Plan) : null; } catch { return null; } };
const BUSY = "5 minutes";
async function whole(sql: Sql, r: Row): Promise<Whole> {
  const rows = await sql.query<SceneRow>(`select n, secs::float8 as secs, code, tries, mends, looks, (code = '' and claimed_at is not null and claimed_at > now() - interval '${BUSY}') as busy from squad_film_scene where film_id = $1 order by n`, [r.id]);
  return { ...r, plan: planOf(r.plan), rows: rows.map((x) => ({ ...x, n: Number(x.n), secs: Number(x.secs), tries: Number(x.tries), mends: Number(x.mends), looks: Number(x.looks) })) };
}
export async function filmBy(sql: Sql, me: Account, by: { id?: string; key?: string }): Promise<Whole | null> {
  const r = (await sql.query<Row>(`${ROW} and ${by.id ? "id" : "key"} = $2::uuid`, [me.id, by.id ?? by.key]))[0];
  return r ? whole(sql, r) : null;
}
export const showFilm = (f: Whole): Film => ({ id: f.id, title: f.title, shape: f.shape, secs: f.secs, brief: f.brief, score: f.score, liked: Number(f.liked) || 0, because: readReason(f.because), teaches: Boolean(f.teaches), scenes: f.rows.map((x) => ({ secs: x.secs, code: x.code, looks: Math.max(0, looksFor(f.rows.length) - x.looks) })) });
export const boardOf = (f: Whole): Slate | null => (f.plan ? { id: f.id, title: f.plan.title, idea: f.plan.idea, scenes: f.rows.map((x) => ({ secs: x.secs, done: Boolean(x.code) })), music: f.rows.length < 2 ? "none" : f.score ? "done" : "wanted" } : null);
export const filmsOnTheWay = async (sql: Sql, me: Account) => Promise.all((await sql.query<Row>(`${ROW} and state = 'held' and beat_at > now() - interval '${STALE}' order by at`, [me.id])).map(async (r) => ({ key: r.key, shape: r.shape, secs: r.secs, brief: r.brief, was: r.was ?? "", thread: r.thread, at: new Date(r.at).toISOString(), board: boardOf(await whole(sql, r)) })));
/** The last one that turned up in this conversation: what "make it slower" means. */
export const lastFilm = async (sql: Sql, me: Account, thread: string) => (await sql.query<{ id: string; shape: Shape; secs: number }>("select id::text, shape, secs from squad_film where account_id = $1 and thread_id = $2 and state = 'done' order by done_at desc limit 1", [me.id, thread]))[0] ?? null;

/** Reads the code without running a word of it, to catch a missing bracket before anybody's phone does. */
export function slip(code: string): string {
  try { new Script(`(function (s) { "use strict";\n${code}\n})`); return ""; } catch (e) { return e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 300) : "It doesn't read as JavaScript."; }
}
type Said = { ok: true; said: string; ticks: number } | { ok: false; why: FilmWhy; ticks: number; said: string };
type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
type Effort = "low" | "medium" | "high";
/** How long he may think before he starts: low, like everything else he does, unless GROK_FILM_EFFORT says otherwise. */
const EFFORT = () => howHard(env("GROK_FILM_EFFORT")) as Effort;
export type Go = { line?(n: number): void; send?: typeof fetch; by?: number; /** Think it over, but if there's still not a word after this long, start again and get on with it. */ patience?: number; effort?: Effort };
async function ask(system: string, user: string | Part[], { line = () => undefined, send = fetch, by = Date.now() + 280_000, patience = 125_000, effort = EFFORT() }: Go = {}): Promise<Said> {
  let said = "";
  let ticks = 0;
  let end = "";
  let hushed = false;
  const began = Date.now();
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(Object.assign(new Error("out of time"), { name: "TimeoutError" })), Math.max(15_000, by - began));
  const quiet = effort === "low" ? undefined : setTimeout(() => { if (!said) { hushed = true; stop.abort(new Error("too quiet")); } }, patience);
  try {
    const r = await askGrok("chat/completions", { model: env("GROK_FILM_MODEL") || chatModel(), stream: true, stream_options: { include_usage: true }, max_tokens: 48_000, messages: [{ role: "system", content: system }, { role: "user", content: user }] }, stop.signal, send, effort);
    if (!r.ok || !r.body) { const why = await r.text().catch(() => ""); return { ok: false, why: r.status === 429 ? "crowded" : badKey(r.status, why) || [401, 402, 403, 404].includes(r.status) ? "asleep" : "lost", ticks: 0, said: whyNot(r.status, why) }; }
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
    if (hushed) return ask(system, user, { line, send, by, effort: "low" });
    const s = Math.round((Date.now() - began) / 1000);
    const slow = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, why: "lost", ticks, said: slow ? `Grok ran out of time after ${s} seconds, ${said ? `with ${said.split("\n").length} lines written` : "still thinking, with nothing written"}.` : `The line to Grok dropped after ${s} seconds: ${e instanceof Error ? e.message : "failed"}` };
  } finally { clearTimeout(late); clearTimeout(quiet); }
  if (/^\W*NO\W*$/.test(said)) return { ok: false, why: "refused", ticks, said: "" };
  if (!said.trim() || end === "length") return { ok: false, why: "lost", ticks, said: end === "length" ? "Grok used up all its room before it finished." : "Grok sent nothing back." };
  return { ok: true, said, ticks };
}
export type Wrote = { ok: true; code: string; ticks: number; /** Everything he sent, with the line he left himself. */ whole: string } | { ok: false; why: FilmWhy; ticks: number; said: string };
/** Asks for code, and if there's a slip in it that anybody could see without running it, asks once more. */
async function code(system: string, user: object, go: Go = {}): Promise<Wrote> {
  const by = go.by ?? Date.now() + 280_000;
  const r = await ask(system, JSON.stringify(user), { ...go, by });
  if (!r.ok) return r;
  const f = readCode(r.said);
  if (!f) return { ok: false, why: "lost", ticks: r.ticks, said: `Grok sent ${r.said.length} characters with no usable code in them: ${r.said.replace(/\s+/g, " ").slice(0, 120)}` };
  const wrong = slip(f.code);
  // No time left to put it right here? The phone finds the same slip in a moment and asks for it on a fresh clock.
  if (!wrong || by - Date.now() < 60_000) return { ok: true, code: f.code, ticks: r.ticks, whole: r.said };
  const again = await ask(system, JSON.stringify({ ...user, previous: f.code, error: wrong }), { ...go, by, effort: "low" });
  const g = again.ok ? readCode(again.said) : null;
  return { ok: true, code: g && !slip(g.code) ? g.code : f.code, ticks: r.ticks + again.ticks, whole: again.ok ? again.said : r.said };
}
export async function makePlan(sql: Sql, a: { brief: string; shape: Shape; secs: number; before?: Whole | null }, go: Go = {}): Promise<{ ok: true; plan: Plan; ticks: number } | { ok: false; why: FilmWhy; ticks: number; said: string }> {
  const system = planner(await readFilmMd(sql), a.secs);
  const earlier = a.before && { change: a.brief, previous: a.before.plan ?? { title: a.before.title, idea: a.before.brief, scenes: a.before.rows.map((x) => ({ secs: x.secs })) } };
  const user = JSON.stringify({ shape: a.shape, seconds: a.secs, ...(earlier ?? { brief: a.brief }) });
  const by = go.by ?? Date.now() + 280_000;
  let ticks = 0;
  for (const effort of [EFFORT(), "low"] as const) {
    const r = await ask(system, user, { patience: 100_000, ...go, by, effort });
    ticks += r.ticks;
    if (!r.ok) return { ...r, ticks };
    const plan = readPlan(r.said, a.secs);
    if (plan) return { ok: true, plan, ticks };
  }
  return { ok: false, why: "lost", ticks, said: "Grok's plan didn't come back in a shape I could read, twice." };
}
/** Takes a scene to write, so nobody else does. False if it's written, being written, or it's had all its goes. */
async function claim(sql: Sql, id: string, n: number): Promise<number> {
  const r = await sql.query<{ tries: number }>(`update squad_film_scene set claimed_at = now(), tries = tries + 1 where film_id = $1::uuid and n = $2 and code = '' and tries < ${MOST_TRIES} and (claimed_at is null or claimed_at < now() - interval '${BUSY}') returning tries`, [id, n]);
  return Number(r[0]?.tries ?? 0);
}
/** Writes scene n. The first one's written alone, and the rest go by it so they look like the same film. */
export async function writeScene(sql: Sql, f: Whole, n: number, before: Whole | null, go: Go = {}): Promise<{ ok: true } | { ok: false; why: FilmWhy | "busy" | "spent"; said: string }> {
  const it = f.rows[n];
  if (!f.plan || !it) return { ok: false, why: "gone", said: "There's no such scene." };
  if (it.code) return { ok: true };
  const tries = await claim(sql, f.id, n);
  if (!tries) return { ok: false, why: it.tries >= MOST_TRIES ? "spent" : "busy", said: "" };
  const p = f.plan.scenes[n];
  const old = p.from !== undefined ? before?.rows[p.from]?.code : undefined;
  const opening = n > 0 ? f.rows[0].code : "";
  const r = await code(author(await readFilmMd(sql), f.plan.skills, await study(sql, f.plan.skills)), { plan: f.plan, scene: n, seconds: it.secs, shape: f.shape, ...(old ? { previous: old, change: f.brief } : opening && { opening }) }, { ...go, ...(tries > 1 && { effort: "low" as const }) });
  await beat(sql, f.id, r.ticks);
  if (r.ok) await learnFrom(sql, r.whole, "broke");
  await sql.query("update squad_film_scene set claimed_at = null, code = case when code = '' then $3 else code end where film_id = $1::uuid and n = $2", [f.id, n, r.ok ? r.code : ""]);
  return r.ok ? { ok: true } : r;
}
export async function writeScore(sql: Sql, f: Whole, go: Go = {}): Promise<{ ok: true } | { ok: false; why: FilmWhy; said: string }> {
  if (!f.plan || f.rows.length < 2 || f.score) return { ok: true };
  let at = 0;
  const scenes = f.plan.scenes.map((x, i) => { const from = at; at += f.rows[i].secs; return { from: Number(from.toFixed(2)), to: Number(at.toFixed(2)), see: x.see.slice(0, 300), hear: x.hear, changes: x.changes }; });
  const r = await code(scorer(await readFilmMd(sql)), { plan: { title: f.plan.title, idea: f.plan.idea, feeling: f.plan.feeling, music: f.plan.music, moment: f.plan.moment, last: f.plan.last }, seconds: f.secs, scenes }, { effort: "low", ...go });
  await beat(sql, f.id, r.ticks);
  // A film without its music is still a film.
  await sql.query("update squad_film set score = $2 where id = $1::uuid and score = ''", [f.id, r.ok && r.code.length < 60_000 ? r.code : "return { draw() {}, sound() { return []; } };"]);
  return r.ok ? { ok: true } : r;
}
/** Shows him stills of a scene. He either says it's good, or puts it right. */
export async function lookAt(sql: Sql, f: Whole, n: number, seen: { wide: string; close: string; facts: string }, go: Go = {}): Promise<{ film: Film; better: boolean; said: string }> {
  const it = f.rows[n];
  const none = (said = "") => ({ film: showFilm(f), better: false, said });
  if (!it?.code || !f.plan) return none();
  if (!(await sql.query(`update squad_film_scene set looks = looks + 1 where film_id = $1::uuid and n = $2 and looks < ${looksFor(f.rows.length)} returning n`, [f.id, n])).length) return none();
  const text = JSON.stringify({ plan: { ...f.plan, scenes: [f.plan.scenes[n]] }, scene: n, seconds: it.secs, shape: f.shape, facts: seen.facts, previous: it.code });
  const r = await ask(looker(await readFilmMd(sql), f.plan.skills, await study(sql, f.plan.skills)), [{ type: "text", text }, { type: "image_url", image_url: { url: seen.wide } }, { type: "image_url", image_url: { url: seen.close } }], go);
  await beat(sql, f.id, r.ticks);
  if (!r.ok) return none(r.said);
  const c = readCode(r.said);
  if (!c || slip(c.code)) return none(/\bGOOD\b/.test(r.said) ? "good" : "no usable code");
  // Only if nobody's changed it since he was shown the stills.
  await sql.query("update squad_film_scene set code = $3 where film_id = $1::uuid and n = $2 and code = $4", [f.id, n, c.code, it.code]);
  it.code = c.code;
  it.looks += 1;
  await learnFrom(sql, r.said, "saw");
  return { film: showFilm(f), better: true, said: "" };
}
/** It ran on a phone and fell over. Each scene gets two goes at being put right. */
export async function mendScene(sql: Sql, f: Whole, n: number, broke: string, go: Go = {}): Promise<Film | null> {
  if (n < 0) { await sql.query("update squad_film set score = 'return { draw() {}, sound() { return []; } };' where id = $1::uuid", [f.id]); return showFilm({ ...f, score: "" }); }
  const it = f.rows[n];
  if (!it?.code || !(await sql.query(`update squad_film_scene set mends = mends + 1 where film_id = $1::uuid and n = $2 and mends < ${MOST_MENDS} returning n`, [f.id, n])).length) return null;
  const r = await code(author(await readFilmMd(sql), f.plan?.skills ?? [], await study(sql, f.plan?.skills ?? [])), { plan: f.plan ?? { title: f.title, idea: f.brief }, scene: n, seconds: it.secs, shape: f.shape, previous: it.code, error: broke }, { effort: "low", ...go });
  await beat(sql, f.id, r.ticks);
  if (!r.ok) return null;
  await sql.query("update squad_film_scene set code = $3 where film_id = $1::uuid and n = $2", [f.id, n, r.code]);
  it.code = r.code;
  await learnFrom(sql, r.whole, "broke");
  return showFilm(f);
}
export async function fixBrief(sql: Sql, a: { idea: string; secs: number; shape: Shape; change: boolean }, send: typeof fetch = fetch): Promise<{ brief: string; ticks: number } | null> {
  const r = await ask(fixer(await readFilmMd(sql)), JSON.stringify({ idea: a.idea, seconds: a.secs, shape: a.shape, ...(a.change && { start: "change" }) }), { send, effort: "low", by: Date.now() + 60_000 });
  if (!r.ok) { console.error("[film fix]", r.said); return null; }
  const brief = readBrief(r.said.trim().replace(/^["\u201c]([^"\u201c\u201d]+)["\u201d]$/, "$1").replace(/\*\*?([^*]+)\*\*?/g, "$1").slice(0, MOST_BRIEF));
  return brief.length > 8 ? { brief, ticks: r.ticks } : null;
}
