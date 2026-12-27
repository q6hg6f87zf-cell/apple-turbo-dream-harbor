import { randomBytes, randomInt } from "node:crypto";
import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import { readDraw, readEntries, run, tidyEntries, type Draw, type Entry, type Result, type Rule } from "./draws";
import { cheer } from "./fire.server";
import { tidy } from "./shape";

/** Draws anybody can run. The official ones are Brent's, and their winners are celebrated at the campfire. */
type Row = { id: string; account_id: string; username: string; host: string; owner: boolean; title: string; about: string; prize: string; style: Draw["style"]; knockout: boolean; winners: number; official: boolean; rule: Rule | null; o: string; c: string | null; result: Result | null };
const COLS = "d.id, d.account_id, a.username, a.profile ->> 'callName' as host, a.is_owner as owner, d.title, d.about, d.prize, d.style, d.knockout, d.winners, d.official, d.rule, d.opened_at::text as o, d.closed_at::text as c, d.result from squad_draw d join squad_account a on a.id = d.account_id";
const iso = (v: string) => new Date(v).toISOString();
const draw = (r: Row, me: Account): Draw => ({ id: r.id, u: r.username, host: r.host, title: r.title, about: r.about, prize: r.prize, style: r.style, knockout: r.knockout, winners: r.winners, official: r.official, rule: r.rule, openedAt: iso(r.o), closedAt: r.c ? iso(r.c) : null, result: r.result, mine: r.account_id === me.id });
export type Typed = Entry & { id: string };

export async function draws(sql: Sql, me: Account): Promise<Draw[]> {
  return (await sql.query<Row>(`select ${COLS} where not d.gone and not a.banned and (d.account_id = $1 or d.official) order by d.closed_at is not null, d.opened_at desc limit 60`, [me.id])).map((r) => draw(r, me));
}
const one = async (sql: Sql, id: string) => (await sql.query<Row>(`select ${COLS} where d.id = $1 and not d.gone`, [id]))[0];
/**
 * Entries that came from gifts. Worked out from the receipts every time, so nothing can be missed or counted twice:
 * each LIVE stands on its own, and gifts to other people in the room don't count.
 */
async function fromLives(sql: Sql, r: Row): Promise<Entry[]> {
  if (!r.rule) return [];
  const rows = await sql.query<{ name: string; coins: unknown }>(
    `select max(m.name) as name, sum(m.coins) as coins from live_moment m join live_room l on l.session_id = m.session_id
     where m.kind = 'g' and m.coins > 0 and not m.host and ${r.owner ? "l.account_id is null and $1::uuid is not null" : "l.account_id = $1"} and m.at >= $2::timestamptz and m.at < coalesce($3::timestamptz, now() + interval '1 minute') and ($4 = '' or lower(m.body) = lower($4))
     group by m.session_id, m.person_key having sum(m.coins) >= $5`,
    [r.account_id, r.o, r.c, r.rule.gift, r.rule.min]);
  return tidyEntries(rows.map((x) => ({ name: x.name, tickets: r.rule!.each ? Math.floor(Number(x.coins) / r.rule!.min) : 1 })));
}
export async function entriesOf(sql: Sql, me: Account, id: string): Promise<{ draw: Draw; typed: Typed[]; live: Entry[] } | null> {
  const r = await one(sql, id);
  if (!r || (r.account_id !== me.id && !r.official)) return null;
  const typed = (await sql.query<{ id: string; name: string; tickets: number }>("select id::text, name, tickets from squad_entry where draw_id = $1 order by id", [id]));
  return { draw: draw(r, me), typed, live: r.result ? [] : await fromLives(sql, r) };
}
export async function newDraw(sql: Sql, me: Account, raw: Record<string, unknown>): Promise<string | null> {
  const d = readDraw(raw);
  if (!d) return null;
  return (await sql.query<{ id: string }>("insert into squad_draw (account_id, title, about, prize, style, knockout, winners, official, rule) values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb) returning id",
    [me.id, d.title, d.about, d.prize, d.style, d.knockout, d.winners, d.official && me.owner, d.rule ? JSON.stringify(d.rule) : null]))[0].id;
}
const mineOpen = async (sql: Sql, me: Account, id: string) => { const r = await one(sql, id); return r && r.account_id === me.id && !r.result ? r : null; };
export async function editDraw(sql: Sql, me: Account, id: string, raw: Record<string, unknown>) {
  const r = await mineOpen(sql, me, id);
  const d = r && readDraw({ ...r, ...raw });
  if (!d) return false;
  await sql.query("update squad_draw set title = $2, about = $3, prize = $4, style = $5, knockout = $6, winners = $7, official = $8, rule = $9::jsonb where id = $1", [id, d.title, d.about, d.prize, d.style, d.knockout, d.winners, d.official && me.owner, d.rule ? JSON.stringify(d.rule) : null]);
  return true;
}
export async function addEntries(sql: Sql, me: Account, id: string, text: unknown) {
  if (!(await mineOpen(sql, me, id))) return false;
  const list = readEntries(text);
  if (!list.length) return false;
  await sql.query("insert into squad_entry (draw_id, name, tickets) select $1, x.name, x.tickets from jsonb_to_recordset($2::jsonb) as x (name text, tickets integer)", [id, JSON.stringify(list)]);
  return true;
}
export async function setEntry(sql: Sql, me: Account, id: string, entry: string, tickets: unknown) {
  if (!(await mineOpen(sql, me, id)) || !/^\d{1,15}$/.test(entry)) return false;
  const n = typeof tickets === "number" && tickets >= 1 && tickets <= 10_000 ? Math.trunc(tickets) : 0;
  await (n ? sql.query("update squad_entry set tickets = $3 where draw_id = $1 and id = $2", [id, entry, n]) : sql.query("delete from squad_entry where draw_id = $1 and id = $2", [id, entry]));
  return true;
}
export async function runDraw(sql: Sql, me: Account, id: string): Promise<Draw | "empty" | "many" | null> {
  const r = await mineOpen(sql, me, id);
  if (!r) return null;
  const all = await entriesOf(sql, me, id);
  const res = run(r, [...all!.typed, ...all!.live], (n) => randomInt(n), randomBytes(8).toString("hex"));
  if (typeof res === "string") return res;
  // Drawn once. Two taps can't make two winners.
  await sql.query("update squad_draw set result = $2::jsonb, closed_at = now() where id = $1 and result is null", [id, JSON.stringify(res)]);
  return draw((await one(sql, id))!, me);
}
/**
 * The winner goes up at the campfire once the wheel has stopped, not while it's still spinning. The page asks for it at the end
 * of the show; if that page was closed early, the regular round (town.server.ts) does it a couple of minutes later.
 */
export async function tellDraw(sql: Sql, id: string) {
  const r = await one(sql, id);
  if (!r?.official || !r.result) return false;
  const who = r.result.winners.join(", ");
  await cheer(sql, `draw:${id}`, { kind: "draw", name: who, what: r.title, more: r.prize }, `${r.title}: the winner is ${who}!${r.prize ? ` The prize: ${r.prize}.` : ""}`);
  return true;
}
/** Official draws that finished a while ago. `tellDraw` never says one twice. */
export const untold = async (sql: Sql) => (await sql.query<{ id: string }>("select id from squad_draw where official and not gone and closed_at between now() - interval '2 days' and now() - interval '2 minutes' and not exists (select 1 from squad_cheer c where c.key = 'draw:' || squad_draw.id)")).map((r) => r.id);
export async function dropDraw(sql: Sql, me: Account, id: string) {
  return (await sql.query("update squad_draw set gone = true where id = $1 and account_id = $2 returning id", [id, me.id])).length > 0;
}
/** Gifts seen lately, so a rule can be picked from a list instead of typed. */
export async function giftNames(sql: Sql, me: Account): Promise<string[]> {
  return (await sql.query<{ g: string }>(`select m.body as g from live_moment m join live_room l on l.session_id = m.session_id where m.kind = 'g' and m.coins > 0 and ${me.owner ? "l.account_id is null and $1::uuid is not null" : "l.account_id = $1"} group by m.body order by count(*) desc limit 60`, [me.id])).map((r) => tidy(r.g, 40));
}
