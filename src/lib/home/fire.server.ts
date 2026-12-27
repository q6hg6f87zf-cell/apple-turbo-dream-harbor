import type { Sql } from "@/lib/db";
import { faceFor, type Account } from "./accounts.server";
import { readFire, summons, type Fire, type Mark, type Said } from "./fire";
import { readLook, readProfile, type Turn } from "./shape";

/** The campfire: one room where every member talks, and Tyrone joins in when somebody says his name. */
type Row = { id: string; rev: string; at: string; body: string; gone: boolean; thinking: boolean; mine: boolean; username: string | null; owner: boolean | null; profile: unknown; page: unknown; face: string | null; re: string | null; re_body: string | null; re_name: string | null; re_gone: boolean | null; marks: Record<string, [number, boolean]> | null };
const SELECT = `select s.id::text, s.rev::text, s.at::text, s.body, s.gone, (s.thinking and s.at > now() - interval '110 seconds') as thinking, coalesce(s.account_id = $1, false) as mine,
    a.username, a.is_owner as owner, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face,
    r.id::text as re, left(r.body, 140) as re_body, r.gone as re_gone, case when r.account_id is null and r.id is not null then 'Tyrone' else ra.profile ->> 'callName' end as re_name,
    (select jsonb_object_agg(m.mark, jsonb_build_array(m.n, m.me)) from (select mark, count(*) as n, bool_or(account_id = $1) as me from squad_say_mark where say_id = s.id group by mark) m) as marks
  from squad_say s left join squad_account a on a.id = s.account_id left join squad_say r on r.id = s.reply_to left join squad_account ra on ra.id = r.account_id
  where (a.id is null or not a.banned)`;
const said = (r: Row): Said => {
  const look = readLook(r.page);
  return {
    id: Number(r.id), at: new Date(r.at).toISOString(), body: r.gone ? "" : r.body, gone: r.gone || (!r.username && !r.body && !r.thinking), thinking: r.thinking, mine: r.mine,
    from: r.username ? { u: r.username, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face), ink: look.ink, owner: Boolean(r.owner) } : null,
    re: r.re ? { id: Number(r.re), name: r.re_name ?? "", body: r.re_gone ? "" : (r.re_body ?? "") } : null,
    marks: (r.gone ? {} : (r.marks ?? {})) as Said["marks"],
  };
};
/** `after` is the last `rev` they've seen; none means the latest page. `before` reads further back. */
export async function listen(sql: Sql, me: Account, { after = null, before = null }: { after?: number | null; before?: number | null } = {}): Promise<Fire> {
  const rows = after !== null
    // A little overlap, so one that was still being written when they last looked isn't missed. The page sorts it out by id.
    ? await sql.query<Row>(`${SELECT} and s.rev > $2 - 12 order by s.rev desc limit 150`, [me.id, after])
    : await sql.query<Row>(`${SELECT} and ($2::bigint is null or s.id < $2::bigint) order by s.id desc limit 50`, [me.id, before]);
  if (before === null) await sql.query("update squad_account set fire_at = now() where id = $1 and (fire_at is null or fire_at < now() - interval '15 seconds')", [me.id]);
  const here = before === null ? await sql.query<{ username: string; profile: unknown; page: unknown; face: string | null; n: unknown }>(
    `select a.username, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face, count(*) over () as n from squad_account a where a.fire_at > now() - interval '50 seconds' and not a.banned and a.id <> $1 order by a.fire_at desc limit 8`, [me.id]) : [];
  return {
    said: rows.map(said).sort((a, b) => a.id - b.id),
    rev: Math.max(after ?? 0, ...rows.map((r) => Number(r.rev))),
    here: { n: Number(here[0]?.n ?? 0) + 1, faces: here.map((h) => { const look = readLook(h.page); return { u: h.username, name: readProfile(h.profile).callName, mini: look.mini, face: faceFor(look, h.face) }; }) },
  };
}
/** Adds a message. `woke` is true when Tyrone should answer it. */
export async function speak(sql: Sql, me: Account, raw: unknown, to: unknown): Promise<{ id: number; woke: boolean } | null> {
  const body = readFire(raw);
  if (!body) return null;
  const re = typeof to === "number" && Number.isInteger(to) ? (await sql.query<{ id: string; tyrone: boolean }>("select id::text, account_id is null as tyrone from squad_say where id = $1 and not gone", [to]))[0] : undefined;
  // He keeps listening to whoever he just answered, as long as nobody else has spoken since.
  const last = (await sql.query<{ tyrone: boolean; to: string | null; fresh: boolean }>(
    "select s.account_id is null as tyrone, (select q.account_id::text from squad_say q where q.id = s.answers) as to, s.at > now() - interval '3 minutes' as fresh from squad_say s where not s.gone order by s.id desc limit 1"))[0];
  const talking = Boolean(last?.tyrone && last.fresh && last.to === me.id && !re);
  const row = (await sql.query<{ id: string }>("insert into squad_say (account_id, body, reply_to) values ($1, $2, $3) returning id::text", [me.id, body, re ? Number(re.id) : null]))[0];
  if (Math.random() < 0.01) await sql.query("delete from squad_say where id < (select max(id) - 5000 from squad_say)");
  return { id: Number(row.id), woke: summons(body, { toTyrone: Boolean(re?.tyrone), talking }) };
}
/** Saves him a seat. Null if that message isn't theirs, is old, or he's already on it. */
export async function seat(sql: Sql, me: Account, id: number): Promise<{ id: number; asked: string; before: { name: string; tyrone: boolean; body: string }[] } | null> {
  const q = (await sql.query<{ body: string }>("select body from squad_say where id = $1 and account_id = $2 and not gone and at > now() - interval '2 minutes'", [id, me.id]))[0];
  if (!q) return null;
  const row = (await sql.query<{ id: string }>("insert into squad_say (account_id, reply_to, answers, thinking) values (null, $1, $1, true) on conflict do nothing returning id::text", [id]))[0];
  if (!row) return null;
  const before = await sql.query<{ name: string | null; body: string }>(
    "select a.profile ->> 'callName' as name, s.body from squad_say s left join squad_account a on a.id = s.account_id where s.id < $1 and not s.gone and s.body <> '' and (a.id is null or not a.banned) order by s.id desc limit 18", [id]);
  return { id: Number(row.id), asked: q.body, before: before.reverse().map((b) => ({ name: b.name ?? "Tyrone", tyrone: b.name === null, body: b.body })) };
}
/** The room as he hears it: his own words are his, everyone else's come with a name on. */
export function hear(before: { name: string; tyrone: boolean; body: string }[], asker: string, asked: string): Turn[] {
  const out: Turn[] = [];
  for (const b of [...before, { name: asker, tyrone: false, body: asked }]) {
    const who = b.tyrone ? "tyrone" : "me";
    const text = b.tyrone ? b.body : `${b.name}: ${b.body}`;
    const last = out.at(-1);
    if (last?.who === who) last.text += `\n${text}`;
    else out.push({ who, text });
  }
  return out[0]?.who === "tyrone" ? out.slice(1) : out;
}
export async function settle(sql: Sql, id: number, body: string) {
  await sql.query("update squad_say set body = $2, thinking = false, gone = ($2 = ''), rev = nextval('squad_say_rev') where id = $1", [id, body.slice(0, 4000)]);
}
export async function mark(sql: Sql, me: Account, id: number, m: Mark, on: boolean) {
  const did = on
    ? await sql.query("insert into squad_say_mark (say_id, account_id, mark) select id, $2, $3 from squad_say where id = $1 and not gone on conflict do nothing returning say_id", [id, me.id, m])
    : await sql.query("delete from squad_say_mark where say_id = $1 and account_id = $2 and mark = $3 returning say_id", [id, me.id, m]);
  if (did.length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where id = $1", [id]);
}
/** The writer or Brent. Tyrone's own lines are Brent's to take down, or whoever asked him. */
export async function hush(sql: Sql, me: Account, id: number) {
  return (await sql.query(
    "update squad_say s set gone = true, body = '', flagged = false, rev = nextval('squad_say_rev') where s.id = $1 and (s.account_id = $2 or $3 or (s.account_id is null and exists (select 1 from squad_say q where q.id = s.answers and q.account_id = $2))) returning id",
    [id, me.id, me.owner])).length > 0;
}
export async function report(sql: Sql, id: number) {
  await sql.query("update squad_say set flagged = true where id = $1 and not gone", [id]);
}
export const newest = async (sql: Sql) => Number((await sql.query<{ n: unknown }>("select max(id) as n from squad_say where not gone"))[0]?.n ?? 0);
