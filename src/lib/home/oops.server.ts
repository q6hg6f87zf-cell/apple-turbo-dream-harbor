import type { Sql } from "@/lib/db";
import { sha } from "./accounts.server";

/** What broke, for Brent's desk. The same thing happening again only makes the number go up. Nobody's words or name go in. */
export type Oops = { key: string; place: string; said: string; phone: string; n: number; last: string };
const plain = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").replace(/https?:\/\/\S+/g, (u) => u.split(/[?#]/)[0]).replace(/[\w.+-]+@[\w-]+\.\w+/g, "(email)").replace(/\s+/g, " ").trim().slice(0, n) : ""); // eslint-disable-line no-control-regex
export async function oops(sql: Sql, place: unknown, said: unknown, phone: unknown = "") {
  const [p, s, d] = [plain(place, 60), plain(said, 400), plain(phone, 60)];
  if (!s) return;
  await sql.query("insert into squad_oops as o (key, place, said, phone) values ($1, $2, $3, $4) on conflict (key) do update set n = o.n + 1, last_at = now(), phone = excluded.phone", [sha(`${p}:${s.replace(/\d+/g, "0")}`).slice(0, 32), p, s, d]);
  if (Math.random() < 0.05) await sql.query("delete from squad_oops where last_at < now() - interval '30 days'");
}
export const readOops = async (sql: Sql): Promise<Oops[]> => (await sql.query<{ key: string; place: string; said: string; phone: string; n: unknown; t: string }>("select key, place, said, phone, n, last_at::text as t from squad_oops order by last_at desc limit 30")).map((o) => ({ key: o.key, place: o.place, said: o.said, phone: o.phone, n: Number(o.n), last: new Date(o.t).toISOString() }));
export const clearOops = (sql: Sql) => sql.query("delete from squad_oops where last_at <= now()");
