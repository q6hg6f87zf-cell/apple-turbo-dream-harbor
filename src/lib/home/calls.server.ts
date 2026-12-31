import type { Sql } from "@/lib/db";
import { allow, type Account } from "./accounts.server";
import { ALL_NAMES, atsIn, callWords, peopleIn } from "./doors";
import { NOT_SHUT } from "./friends.server";
import { tell } from "./push.server";
import { readSettings } from "./settings";

/**
 * Somebody's been called over at the campfire with an @. Their phone hears about it if they asked for alerts and aren't sat there already.
 * Brent can call everybody. Anybody else doing it is only words. `answered` is whoever's message this was a reply to: they hear about it too.
 */
export async function callOver(sql: Sql, me: Account, body: string, send: typeof fetch = fetch, answered?: string): Promise<string[]> {
  const all = me.owner && atsIn(body).some((n) => ALL_NAMES.includes(n));
  const who = peopleIn(body);
  if (!all && !who.length && !answered) return [];
  // Enough for a lively evening, not enough to be a nuisance.
  if (!(await allow(sql, all ? "call:everybody" : `call:${me.id}`, all ? 6 : 40, all ? 1440 : 60))) return [];
  const rows = await sql.query<{ id: string; username: string; settings: unknown }>(
    `select a.id, a.username, a.settings from squad_account a where a.id <> $1 and not a.banned and a.met_at is not null and ($3 or a.username = any($2::text[]) or a.id = $4::uuid)
       and ${NOT_SHUT("$1", "a.id")} and (a.fire_at is null or a.fire_at < now() - interval '50 seconds') and exists (select 1 from squad_push p where p.account_id = a.id) limit 5000`, [me.id, who, all, answered ?? null]);
  for (let i = 0; i < rows.length; i += 20) await Promise.all(rows.slice(i, i + 20).map((r) => tell(sql, r.id, { ...callWords(me.profile.callName, body, readSettings(r.settings).lang, all ? "all" : who.includes(r.username) ? "one" : "re"), url: "/#fire" }, send).catch(() => 0)));
  return rows.map((r) => r.username);
}
