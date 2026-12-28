import type { Sql } from "@/lib/db";
import { isHex, MOST_ROLES, MOST_WORN, readBackdrop, season, seasonOn, type Backdrop, type Badge, type Role } from "./backdrop";
import { setting, putSetting, type Account } from "./accounts.server";
import { homeDay } from "./zone";

/** Two things only Brent decides: who wears which role, and what the campfire looks like. */

// ---- roles ----
/** Everybody's roles as json, for any query with a squad_account called `a` in it. */
export const WORN = "(select jsonb_agg(jsonb_build_object('n', r.name, 'c', r.color) order by r.place, r.id) from squad_role_who w join squad_role r on r.id = w.role_id where w.account_id = a.id)";
export const readWorn = (v: unknown): Badge[] => (Array.isArray(v) ? v : []).flatMap((x: Partial<Badge>) => (x && typeof x.n === "string" && isHex(x.c) ? [{ n: x.n, c: x.c }] : [])).slice(0, MOST_WORN);
// eslint-disable-next-line no-control-regex
const named = (v: unknown) => (typeof v === "string" ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>]/g, " ").replace(/\s+/g, " ").trim()].slice(0, 20).join("") : "");
export async function readRoles(sql: Sql): Promise<(Role & { who: { u: string; name: string }[] })[]> {
  const rows = await sql.query<{ id: string; name: string; color: string; who: { u: string; name: string }[] | null }>(
    `select r.id::text, r.name, r.color, (select jsonb_agg(jsonb_build_object('u', a.username, 'name', coalesce(a.profile ->> 'callName', a.username)) order by w.at) from squad_role_who w join squad_account a on a.id = w.account_id and not a.banned where w.role_id = r.id) as who from squad_role r order by r.place, r.id`);
  return rows.map((r) => ({ id: Number(r.id), name: r.name, color: r.color, who: r.who ?? [] }));
}
/** Makes one, or changes it when there's an `id`. */
export async function saveRole(sql: Sql, b: { id?: unknown; name?: unknown; color?: unknown }): Promise<"ok" | "name" | "taken" | "full"> {
  const name = named(b.name);
  const color = isHex(b.color) ? b.color.toLowerCase() : "";
  if (!name || !color) return "name";
  const id = typeof b.id === "number" ? b.id : 0;
  if ((await sql.query("select 1 from squad_role where lower(name) = lower($1) and id <> $2", [name, id])).length) return "taken";
  if (id) return (await sql.query("update squad_role set name = $2, color = $3 where id = $1 returning id", [id, name, color])).length ? "ok" : "name";
  const n = Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_role"))[0].n);
  if (n >= MOST_ROLES) return "full";
  await sql.query("insert into squad_role (name, color, place) values ($1, $2, $3)", [name, color, n]);
  return "ok";
}
/** Puts it first, so it's the one people see at the campfire. */
export async function firstRole(sql: Sql, id: number) {
  await sql.query("update squad_role r set place = x.n from (select id, row_number() over (order by (id = $1) desc, place, id) as n from squad_role) x where x.id = r.id", [id]);
}
export const dropRole = async (sql: Sql, id: number) => (await sql.query("delete from squad_role where id = $1 returning id", [id])).length > 0;
export async function giveRole(sql: Sql, id: number, username: string, on: boolean): Promise<"ok" | "nobody" | "enough"> {
  const who = (await sql.query<{ id: string; n: unknown }>("select a.id, (select count(*) from squad_role_who w where w.account_id = a.id and w.role_id <> $2) as n from squad_account a where a.username = $1 and a.met_at is not null and not a.banned", [username, id]))[0];
  if (!who || !(await sql.query("select 1 from squad_role where id = $1", [id])).length) return "nobody";
  if (!on) await sql.query("delete from squad_role_who where role_id = $1 and account_id = $2", [id, who.id]);
  else if (Number(who.n) >= MOST_WORN) return "enough";
  else await sql.query("insert into squad_role_who (role_id, account_id) values ($1, $2) on conflict do nothing", [id, who.id]);
  return "ok";
}
export const rolesFor = async (sql: Sql, accountId: string) => readWorn((await sql.query<{ r: unknown }>(`select ${WORN} as r from squad_account a where a.id = $1`, [accountId]))[0]?.r);

// ---- what the campfire looks like ----
const KEY = "fire-back";
export type FireBack = { /** What everybody sees, unless they've hung their own. Null is just the fire. */ back: Backdrop | null; /** True while it follows the calendar. */ auto: boolean };
let kept: { at: number; day: string; is: FireBack } | null = null;
export const forgetBack = () => { kept = null; };
/** Asked for with every look at the campfire, so it's kept for half a minute. */
export async function fireBack(sql: Sql, now = Date.now()): Promise<FireBack> {
  const day = homeDay(now);
  if (kept && kept.day === day && now - kept.at < 30_000 && now >= kept.at) return kept.is;
  const v = await setting<{ auto?: boolean; back?: unknown }>(sql, KEY);
  const auto = !v || v.auto !== false;
  const s = auto ? seasonOn(day) : "";
  const is: FireBack = { auto, back: auto ? (s ? { k: `season:${s}` } : null) : readBackdrop(v?.back) };
  kept = { at: now, day, is };
  return is;
}
/** `null` is the plain fire, "calendar" goes back to following the year. */
export async function setFireBack(sql: Sql, me: Account, v: unknown): Promise<boolean> {
  const back = v === null || v === "calendar" ? null : readBackdrop(v);
  if (!me.owner || (v !== null && v !== "calendar" && !back)) return false;
  if (back?.photo && !(await sql.query("select 1 from squad_media where id = $1 and account_id = $2 and mime like 'image/%'", [back.photo, me.id])).length) return false;
  await putSetting(sql, KEY, v === "calendar" ? { auto: true } : { auto: false, back });
  forgetBack();
  return true;
}
/** Tyrone's line about how the campfire looks today, and why. */
export async function backLine(sql: Sql): Promise<string> {
  const f = await fireBack(sql);
  const s = f.back && season(f.back.k);
  return !f.back ? "The campfire has its everyday look today." : s ? `The campfire's dressed as "${s.name}" (${s.when})${f.auto ? ", which the calendar put up by itself" : ", which Brent put up himself"}.` : "Brent has put up a background of his own at the campfire.";
}
