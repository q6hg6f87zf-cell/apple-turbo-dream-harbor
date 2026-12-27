import type { Sql } from "@/lib/db";
import type { Board, BoardRow, Category, Me, Period, Pulse, SyncPayload } from "./contract";

/** Every squad query, in one place. Takes `sql` so the tests can run it on a real database. */

/** Tyrone checks in every 10 seconds during a LIVE. After this long without him, stop saying LIVE. */
const LIVE_STALE = "2 minutes";
const COLUMN: Record<Category, string> = { points: "points", comments: "comments", likes: "likes", shares: "shares", lives: "lives" };
const num = (v: unknown) => Number(v ?? 0);

export async function applySync(sql: Sql, payload: SyncPayload) {
  const rows = await sql.query<{ r: { applied: boolean; revision: number } }>("select squad_apply_sync($1::jsonb) as r", [JSON.stringify(payload)]);
  return rows[0].r;
}

export async function readPulse(sql: Sql): Promise<Pulse> {
  const [live, week, source] = await Promise.all([
    sql.query<Record<string, unknown>>(
      `select started_at::text as started_at, viewers, peak_viewers, likes, comments, shares from squad_live
       where is_live and observed_at > now() - interval '${LIVE_STALE}' order by started_at desc limit 1`,
    ),
    sql.query<Record<string, unknown>>("select people, comments, likes, lives from squad_board where period = 'week'"),
    sql.query<{ at: string }>("select received_at::text as at from squad_source where source = 'tyrone'"),
  ]);
  const l = live[0];
  const w = week[0];
  return {
    live: l ? { startedAt: iso(l.started_at), viewers: num(l.viewers), peak: num(l.peak_viewers), likes: num(l.likes), comments: num(l.comments), shares: num(l.shares) } : null,
    week: w ? { people: num(w.people), comments: num(w.comments), likes: num(w.likes), lives: num(w.lives) } : null,
    updatedAt: source[0] ? iso(source[0].at) : null,
  };
}

export type Member = { discordId: string; name: string; personKey: string | null; hidden: boolean };

/** The gate for anything with a name in it: Tyrone must list this Discord account as in the squad. */
export async function findMember(sql: Sql, discordId: string): Promise<Member | null> {
  const rows = await sql.query<{ name: string; person_key: string | null; hidden: boolean }>(
    "select name, person_key, hidden from squad_member where discord_id = $1 and active",
    [discordId],
  );
  return rows[0] ? { discordId, name: rows[0].name, personKey: rows[0].person_key, hidden: rows[0].hidden } : null;
}

export async function readBoard(sql: Sql, member: Member, period: Period, category: Category): Promise<Board | null> {
  const col = COLUMN[category];
  const meta = await sql.query<{ label: string; people: number; at: string }>(
    "select label, people, generated_at::text as at from squad_board where period = $1",
    [period],
  );
  if (!meta[0]) return null;
  const rows = await sql.query<{ person_key: string; name: string; hidden: boolean; value: unknown; rank: unknown; movement: number | null }>(
    `select * from (
       select r.person_key, p.name, coalesce(m.hidden, false) as hidden, r.${col} as value, r.movement,
         rank() over (order by r.${col} desc) as rank
       from squad_board_row r
       join squad_person p on p.person_key = r.person_key
       left join squad_member m on m.person_key = r.person_key
       where r.period = $1 and r.${col} > 0
     ) ranked where rank <= 100 or person_key = $2
     order by rank, person_key`,
    [period, member.personKey ?? ""],
  );
  const out = rows.map((r): BoardRow => {
    const me = r.person_key === member.personKey;
    return { key: r.person_key, name: r.hidden && !me ? null : r.name, value: num(r.value), rank: num(r.rank), movement: category === "points" ? r.movement : null, me };
  });
  return { period, category, label: meta[0].label, people: num(meta[0].people), updatedAt: iso(meta[0].at), rows: out.filter((r) => r.rank <= 100), me: out.find((r) => r.me) ?? null };
}

export async function readMe(sql: Sql, member: Member): Promise<Me> {
  const [ranks, memories, ahead] = await Promise.all([
    member.personKey
      ? sql.query<{ period: Period; points: unknown; lives: unknown; rank: unknown }>(
          `select * from (select period, person_key, points, lives, rank() over (partition by period order by points desc) as rank
             from squad_board_row where period in ('week', 'all') and points > 0) x where person_key = $1`,
          [member.personKey],
        )
      : Promise.resolve([]),
    sql.query<{ id: string; claim: string }>(
      "select id, claim from hollow_tyrone_memory where discord_id = $1 order by created_at desc limit 50",
      [member.discordId],
    ),
    member.personKey
      ? sql.query<{ n: unknown }>(
          `select count(*) as n from squad_board_row r join squad_member m on m.person_key = r.person_key
             where r.period = 'all' and r.points > coalesce((select points from squad_board_row where period = 'all' and person_key = $1), 0)`,
          [member.personKey],
        )
      : Promise.resolve([]),
  ]);
  const all = ranks.find((r) => r.period === "all");
  const week = ranks.find((r) => r.period === "week");
  return {
    state: "member",
    name: member.name,
    hidden: member.hidden,
    starKey: member.personKey,
    standing: all ? { points: num(all.points), lives: num(all.lives), rank: num(all.rank), squadRank: num(ahead[0]?.n ?? 0) + 1, week: week ? { points: num(week.points), rank: num(week.rank) } : null } : null,
    memories,
  };
}

export async function setHidden(sql: Sql, discordId: string, hidden: boolean) {
  await sql.query("update squad_member set hidden = $2, updated_at = now() where discord_id = $1", [discordId, hidden]);
}

/** Forget means everywhere the site kept it: the memory, the promise made from it, and the event that quoted it. */
export async function forgetMemory(sql: Sql, discordId: string, id: string) {
  const rows = await sql.query<{ id: string }>(
    `with gone as (delete from hollow_tyrone_memory where discord_id = $1 and id = $2 returning id),
       p as (delete from hollow_tyrone_promise where discord_id = $1 and related_memory_id in (select id from gone)),
       e as (delete from hollow_world_event where discord_id = $1 and idempotency_key in (select 'mem:' || id from gone))
     select id from gone`,
    [discordId, id],
  );
  return rows.length > 0;
}

function iso(v: unknown) {
  return new Date(String(v)).toISOString();
}
