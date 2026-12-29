import type { Sql } from "@/lib/db";
import { idOf, type Account } from "./accounts.server";
import { START_BAG } from "./bag";
import { habitsShown, readBond, readHabits } from "./habits";
import { tell } from "./push.server";
import { isRomp, knock, ROMP_DUST, type Caller, type Company, type Romp, type Romped } from "./romp";
import { readSettings } from "./settings";
import { readLook, readProfile } from "./shape";

/** Looking counts for this long after the last time their page asked. */
const LOOKING = "20 seconds";

/** Tells whoever just got a visitor, once. Only phones that asked for alerts ring; everybody else sees it on their home screen. */
export async function ringBell(sql: Sql, from: Account, username: string, send: typeof fetch = fetch): Promise<number> {
  const [host] = await sql.query<{ id: string; settings: unknown }>("select id, settings from squad_account where username = $1 and not banned", [username]);
  if (!host) return 0;
  return tell(sql, host.id, { title: "Moon Squad", body: knock(from.profile.callName, readSettings(host.settings).lang), url: "/#play" }, send);
}
/** Who's come over that they haven't been told about yet. */
export async function atTheDoor(sql: Sql, me: Account, day: string): Promise<Pick<Caller, "u" | "name" | "mini">[]> {
  const rows = await sql.query<{ username: string; profile: unknown; page: unknown }>("select g.username, g.profile, g.page from squad_visit v join squad_account g on g.id = v.guest_id where v.host_id = $1 and v.day = $2 and v.met_at is null and not g.banned order by v.at limit 5", [me.id, day]);
  return rows.map((g) => ({ u: g.username, name: readProfile(g.profile).callName, mini: readLook(g.page).mini }));
}
/**
 * Everybody who's over at one playground, and the last thing any of them did. `who` is empty for your own. Asking also says you're
 * looking, which is how each of them knows the other one's there.
 */
export async function company(sql: Sql, me: Account, who: string, day: string): Promise<Company | null> {
  const host = who && who !== me.username ? await idOf(sql, who) : me.id;
  if (!host) return null;
  await sql.query(host === me.id ? "update squad_visit set host_seen = now(), met_at = coalesce(met_at, now()) where host_id = $1 and day = $2" : "update squad_visit set guest_seen = now() where host_id = $1 and day = $2 and guest_id = $3", host === me.id ? [host, day] : [host, day, me.id]);
  const [rows, last] = await Promise.all([
    sql.query<{ username: string; profile: unknown; page: unknown; habits: unknown; bond: unknown; here: boolean; host: boolean; days: number; paid: boolean }>(
      `select g.username, g.profile, g.page, p.bag -> 'habits' as habits, p.bag -> 'bond' as bond, coalesce(v.guest_seen > now() - interval '${LOOKING}', false) as here, coalesce(v.host_seen > now() - interval '${LOOKING}', false) as host,
         (select count(distinct r.day)::int from squad_romp r where r.paid and ((r.host_id = v.host_id and r.guest_id = v.guest_id) or (r.host_id = v.guest_id and r.guest_id = v.host_id))) as days,
         exists (select 1 from squad_romp r where r.paid and r.host_id = v.host_id and r.guest_id = v.guest_id and r.day = v.day) as paid
       from squad_visit v join squad_account g on g.id = v.guest_id left join squad_purse p on p.account_id = g.id where v.host_id = $1 and v.day = $2 and not g.banned order by (g.id = $3) desc, v.at desc limit 12`, [host, day, me.id]),
    sql.query<{ id: number; kind: string; u: string; by: string; ago: number }>("select r.id::int as id, r.kind, g.username as u, b.username as by, (extract(epoch from now() - r.at) * 1000)::int as ago from squad_romp r join squad_account g on g.id = r.guest_id join squad_account b on b.id = r.by_id where r.host_id = $1 and r.at > now() - interval '1 hour' order by r.id desc limit 1", [host]),
  ]);
  const l = last[0];
  return {
    callers: rows.map((r): Caller => ({ u: r.username, name: readProfile(r.profile).callName, mini: readLook(r.page).mini, habits: habitsShown(readHabits(r.habits), readBond(r.bond), day), here: r.here, days: Number(r.days), paid: r.paid })),
    host: host === me.id || rows.some((r) => r.host),
    last: l && isRomp(l.kind) ? { id: Number(l.id), kind: l.kind, u: l.u, by: l.by, ago: Math.max(0, Number(l.ago)) } : null,
  };
}
/**
 * One of the two starts something. It has to be their playground or their Georgie, and he has to be over today. The first of the day
 * pays them both, in the same breath as it's written down, so tapping fast never pays twice.
 */
export async function romp(sql: Sql, me: Account, host: string, guest: string, kind: Romp, day: string): Promise<{ last: Romped; dust: number } | null> {
  const [v] = await sql.query<{ h: string; g: string }>("select v.host_id as h, v.guest_id as g from squad_visit v join squad_account h on h.id = v.host_id join squad_account g on g.id = v.guest_id where h.username = $1 and g.username = $2 and v.day = $3 and not h.banned and not g.banned", [host || me.username, guest || me.username, day]);
  if (!v || (v.h !== me.id && v.g !== me.id)) return null;
  const write = (first: boolean) => sql.query<{ id: number; paid: boolean }>(
    `with r as (insert into squad_romp (host_id, guest_id, by_id, kind, day, paid) values ($1, $2, $3, $4, $5, $6) on conflict (host_id, guest_id, day) where paid do nothing returning id, paid),
     paid as (insert into squad_purse as p (account_id, bag) select x, jsonb_build_object('dust', $7::int + $8::int) from r, unnest(array[$1, $2]::uuid[]) x where r.paid
       on conflict (account_id) do update set bag = jsonb_set(p.bag, '{dust}', to_jsonb(greatest(0, coalesce((p.bag ->> 'dust')::numeric, $7::int)) + $8::int)), rev = p.rev + 1, updated_at = now() returning account_id)
     select r.id::int as id, r.paid from r`, [v.h, v.g, me.id, kind, day, first, START_BAG.dust, ROMP_DUST]);
  const had = await sql.query("select 1 from squad_romp where host_id = $1 and guest_id = $2 and day = $3 and paid", [v.h, v.g, day]);
  let [r] = had.length ? [] : await write(true);
  r ??= (await write(false))[0];
  return { last: { id: Number(r.id), kind, u: guest || me.username, by: me.username, ago: 0 }, dust: r.paid ? ROMP_DUST : 0 };
}
/** For Tyrone's private chat: whose Georgie is over, and whose they've played with most. */
export async function companyBrief(sql: Sql, me: Account, day: string): Promise<string> {
  const [over, out, pals] = await Promise.all([
    sql.query<{ name: string }>("select g.profile ->> 'callName' as name from squad_visit v join squad_account g on g.id = v.guest_id where v.host_id = $1 and v.day = $2 and not g.banned limit 8", [me.id, day]),
    sql.query<{ name: string }>("select h.profile ->> 'callName' as name from squad_visit v join squad_account h on h.id = v.host_id where v.guest_id = $1 and v.day = $2", [me.id, day]),
    sql.query<{ name: string; n: number }>("select a.profile ->> 'callName' as name, count(distinct r.day)::int as n from squad_romp r join squad_account a on a.id = case when r.host_id = $1 then r.guest_id else r.host_id end where r.paid and $1 in (r.host_id, r.guest_id) and not a.banned group by 1 order by 2 desc limit 3", [me.id]),
  ]);
  if (!over.length && !out.length && !pals.length) return "";
  return ["GEORGIE'S COMPANY:", over.length ? `over at theirs today: ${over.map((x) => `${x.name}'s Georgie`).join(", ")}.` : "", out[0] ? `Their own Georgie's visiting ${out[0].name} today.` : "", pals.length ? `Plays most with: ${pals.map((p) => `${p.name}'s (${p.n} day${Number(p.n) === 1 ? "" : "s"})`).join(", ")}.` : ""].filter(Boolean).join(" ");
}
