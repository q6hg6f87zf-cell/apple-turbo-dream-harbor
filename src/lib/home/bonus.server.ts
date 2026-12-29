import type { Sql } from "@/lib/db";
import { everybody, faceFor, type Account } from "./accounts.server";
import { readBag, START_BAG } from "./bag";
import { bonusWords, bundle, type Bonus, type Friend, type Given, type Handing } from "./bonus";
import { tell } from "./push.server";
import { readSettings } from "./settings";

export type Got = { id: string; username: string; lang: string };
/**
 * Brent hands some out. It all happens in one go or not at all: the note's written, and only whoever got a new note gets paid, so
 * sending the same tap twice pays once. Whatever their purse is in the middle of starts over with the new number.
 */
export async function handOut(sql: Sql, h: Handing): Promise<Got[]> {
  const rows = await sql.query<{ id: string; username: string; settings: unknown }>(
    `with them as (select id from squad_account where username = any($2::text[]) and met_at is not null and not banned),
     fresh as (insert into squad_bonus (batch, account_id, dust, why, eggs) select $1::uuid, id, $3::int, $4, $6::int from them on conflict (batch, account_id) do nothing returning account_id, dust, eggs),
     paid as (insert into squad_purse as p (account_id, bag) select account_id, jsonb_build_object('dust', $5::int + dust, 'eggs', $7::int + eggs) from fresh
       on conflict (account_id) do update set bag = p.bag || jsonb_build_object('dust', greatest(0, coalesce((p.bag ->> 'dust')::numeric, $5::int)) + $3::int, 'eggs', greatest(0, coalesce((p.bag ->> 'eggs')::numeric, $7::int)) + $6::int), rev = p.rev + 1, updated_at = now()
       returning account_id)
     select a.id, a.username, a.settings from paid join squad_account a on a.id = paid.account_id`,
    [h.batch, h.who, h.dust, h.why, START_BAG.dust, h.eggs, START_BAG.eggs],
  );
  return rows.map((r) => ({ id: r.id, username: r.username, lang: readSettings(r.settings).lang }));
}
/** Tells the phones of whoever's asked for alerts. Everybody else finds it when they next open the site. */
export async function ring(sql: Sql, got: Got[], h: Pick<Handing, "dust" | "eggs" | "why">, send: typeof fetch = fetch): Promise<number> {
  let told = 0;
  for (let i = 0; i < got.length; i += 20) {
    const some = await Promise.all(got.slice(i, i + 20).map((g) => tell(sql, g.id, { title: "Moon Squad", body: bonusWords(h.dust, h.eggs, h.why, g.lang), url: "/" }, send).catch(() => 0)));
    told += some.filter((n) => n > 0).length;
  }
  return told;
}
const LOOK = "id::int as id, dust, eggs, why, at::text as at";
type Row = { id: number; dust: number; eggs: number; why: string; at: string };
const one = (r: Row): Bonus => ({ id: Number(r.id), dust: r.dust, eggs: r.eggs, why: r.why, at: new Date(r.at).toISOString() });
export const unopened = async (sql: Sql, me: Account): Promise<Bonus[]> => (await sql.query<Row>(`select ${LOOK} from squad_bonus where account_id = $1 and seen_at is null order by id limit 5`, [me.id])).map(one);
export const allMine = async (sql: Sql, me: Account): Promise<Bonus[]> => (await sql.query<Row>(`select ${LOOK} from squad_bonus where account_id = $1 order by id desc limit 30`, [me.id])).map(one);
/** For Tyrone's private chat with them: the last few, and whether one's still wrapped. */
export async function giftBrief(sql: Sql, me: Account): Promise<string> {
  const [all, shut] = await Promise.all([allMine(sql, me), unopened(sql, me)]);
  if (!all.length) return "";
  return `PRESENTS BRENT'S GIVEN THEM HIMSELF, newest first: ${all.slice(0, 4).map((g) => `${bundle(g.dust, g.eggs, "en")} on ${g.at.slice(0, 10)}, for "${g.why}"${shut.some((s) => s.id === g.id) ? " (they haven't opened it yet, so let it be a surprise)" : ""}`).join("; ")}. The dust's in their jar and any eggs are in the nest already.`;
}
/** They've opened it, and maybe said thanks. Only ever their own. */
export async function opened(sql: Sql, me: Account, id: number, thanks: boolean) {
  await sql.query("update squad_bonus set seen_at = coalesce(seen_at, now()), thanked = thanked or $3 where id = $1 and account_id = $2", [id, me.id, thanks]);
}
/** Everything the desk needs: who's here to give to, who made it to the last LIVE, and what he's given lately. */
export async function dustDesk(sql: Sql, me: Account): Promise<{ friends: Friend[]; given: Given[]; month: number }> {
  const [all, came, bags, given, month] = await Promise.all([
    everybody(sql),
    sql.query<{ k: string }>("select person_key as k from live_visit where session_id = (select session_id from squad_live order by started_at desc limit 1)"),
    sql.query<{ id: string; bag: unknown }>("select account_id as id, jsonb_build_object('dust', bag -> 'dust') as bag from squad_purse where bag ? 'dust'"),
    sql.query<{ batch: string; dust: number; eggs: number; why: string; at: string; n: number; seen: number; thanked: number; people: { u: string; name: string }[] }>(
      `select b.batch, max(b.dust) as dust, max(b.eggs) as eggs, max(b.why) as why, min(b.at)::text as at, count(*)::int as n, count(b.seen_at)::int as seen, count(*) filter (where b.thanked)::int as thanked,
         jsonb_path_query_array(jsonb_agg(jsonb_build_object('u', a.username, 'name', a.profile ->> 'callName') order by b.id), '$[0 to 11]') as people
       from squad_bonus b join squad_account a on a.id = b.account_id group by b.batch order by min(b.at) desc limit 30`),
    sql.query<{ n: unknown }>("select coalesce(sum(dust), 0) as n from squad_bonus where at > now() - interval '30 days'"),
  ]);
  const here = new Set(came.map((c) => c.k));
  const jar = new Map(bags.map((b) => [b.id, readBag(b.bag).dust]));
  return {
    friends: all.map((a) => ({ u: a.username, name: a.profile.callName, face: faceFor(a.look, a.face), mini: a.look.mini, came: Boolean(a.personKey && here.has(a.personKey)), dust: jar.get(a.id) ?? START_BAG.dust, me: a.id === me.id })),
    given: given.map((g) => ({ ...g, at: new Date(g.at).toISOString() })),
    month: Number(month[0]?.n ?? 0),
  };
}
