import type { Sql } from "@/lib/db";
import { faceFor } from "@/lib/home/accounts.server";
import { readDrop } from "@/lib/home/purse.server";
import { readLook } from "@/lib/home/shape";
import { gradesOn } from "@/lib/home/tiktok.server";
import { readSwitch } from "@/lib/home/push.server";
import { readEar } from "@/lib/live/ear.server";
import { PIC } from "@/lib/live/faces.server";
import type { Board, BoardRow, Category, Period, Pulse, SyncPayload } from "./contract";

/** Every squad query, in one place. Takes `sql` so the tests can run it on a real database. */

/** Tyrone checks in every 10 seconds during a LIVE. After this long without him, stop saying LIVE. */
const LIVE_STALE = "2 minutes";
const COLUMN: Record<Category, string> = { points: "points", comments: "comments", likes: "likes", shares: "shares", lives: "lives" };
const num = (v: unknown) => Number(v ?? 0);

export async function applySync(sql: Sql, payload: SyncPayload) {
  const rows = await sql.query<{ r: { applied: boolean; revision: number } }>("select squad_apply_sync($1::jsonb) as r", [JSON.stringify(payload)]);
  const all = payload.boards.find((b) => b.period === "all");
  if (rows[0].r.applied && all) {
    // The site counts LIVEs itself now. What Tyrone counted before that becomes the starting line for All time.
    await sql.query(
      `with gone as (delete from live_base where person_key not in (select r ->> 'key' from jsonb_array_elements($1::jsonb) r))
       insert into live_base (person_key, points, comments, likes, shares, lives, until)
       select r ->> 'key', (r ->> 'points')::numeric, (r ->> 'comments')::bigint, (r ->> 'likes')::bigint, (r ->> 'shares')::bigint, (r ->> 'lives')::integer, to_timestamp($2::double precision / 1000)
       from jsonb_array_elements($1::jsonb) r
       on conflict (person_key) do update set points = excluded.points, comments = excluded.comments, likes = excluded.likes, shares = excluded.shares, lives = excluded.lives, until = excluded.until`,
      [JSON.stringify(all.rows), payload.sentAt],
    );
    if ((await sql.query("select 1 from live_visit limit 1")).length) await sql.query("select live_boards()");
  }
  return rows[0].r;
}

export async function readPulse(sql: Sql): Promise<Pulse> {
  const [live, week, source, flipped, ear, drop] = await Promise.all([
    // (the last one asks whether anybody is listening to TikTok, and whether somebody should)
    sql.query<Record<string, unknown>>(
      `select started_at::text as started_at, viewers, peak_viewers, likes, comments, shares from squad_live
       where is_live and observed_at > now() - interval '${LIVE_STALE}' order by started_at desc limit 1`,
    ),
    sql.query<Record<string, unknown>>("select people, comments, likes, lives from squad_board where period = 'week'"),
    sql.query<{ at: string }>("select max(at)::text as at from (select received_at as at from squad_source union all select max(observed_at) from squad_live) x"),
    readSwitch(sql),
    readEar(sql),
    readDrop(sql),
  ]);
  const l = live[0];
  const w = week[0];
  return {
    live: l ? { startedAt: iso(l.started_at), viewers: num(l.viewers), peak: num(l.peak_viewers), likes: num(l.likes), comments: num(l.comments), shares: num(l.shares), counted: true }
      : flipped ? { startedAt: new Date(flipped.at).toISOString(), viewers: 0, peak: 0, likes: 0, comments: 0, shares: 0, counted: false } : null,
    week: w ? { people: num(w.people), comments: num(w.comments), likes: num(w.likes), lives: num(w.lives) } : null,
    updatedAt: source[0]?.at ? iso(source[0].at) : null,
    knock: ear.knock,
    drop,
  };
}

export async function readBoard(sql: Sql, personKey: string | null, period: Period, category: Category): Promise<Board | null> {
  const col = COLUMN[category];
  const meta = await sql.query<{ label: string; people: number; at: string }>(
    "select label, people, generated_at::text as at from squad_board where period = $1",
    [period],
  );
  if (!meta[0]) return null;
  // Days and weeks turn over even when nobody's LIVE.
  if (Date.now() - Date.parse(iso(meta[0].at)) > 15 * 60_000 && (await sql.query("select 1 from live_visit limit 1")).length) {
    await sql.query("select live_boards()");
    return readBoard(sql, personKey, period, category);
  }
  const grades = await gradesOn(sql);
  const rows = await sql.query<{ handle: string; grade: number | null; person_key: string; name: string; hidden: boolean; value: unknown; rank: unknown; movement: number | null; u: string | null; page: unknown; face: string | null; pic: string | null }>(
    `select * from (
       select r.person_key, p.name, p.handle, (select g.level from live_grade g where g.person_key = r.person_key) as grade, (coalesce(m.hidden, false) or coalesce(a.hidden, false)) as hidden, r.${col} as value, r.movement,
         case when a.met_at is not null and not a.banned then a.username end as u, a.page, (select x.stamp from squad_face x where x.account_id = a.id) as face, ${PIC("r.person_key")},
         rank() over (order by r.${col} desc) as rank
       from squad_board_row r
       join squad_person p on p.person_key = r.person_key
       left join squad_member m on m.person_key = r.person_key
       left join squad_account a on a.person_key = r.person_key
       where r.period = $1 and r.${col} > 0
     ) ranked where rank <= 100 or person_key = $2
     order by rank, person_key`,
    [period, personKey ?? ""],
  );
  const out = rows.map((r): BoardRow => {
    const me = r.person_key === personKey;
    const shown = me || !r.hidden;
    const look = r.u && shown ? readLook(r.page) : null;
    return { key: r.person_key, name: shown ? r.name : null, value: num(r.value), rank: num(r.rank), movement: category === "points" ? r.movement : null, me, ...(look && { u: r.u!, mini: look.mini, face: faceFor(look, r.face) }), ...(shown && !look && r.pic && { pic: r.pic }), ...(shown && !r.u && r.handle && { card: true as const }), ...(shown && grades && r.grade && { grade: r.grade }) };
  });
  return { period, category, label: meta[0].label, people: num(meta[0].people), updatedAt: iso(meta[0].at), rows: out.filter((r) => r.rank <= 100), me: out.find((r) => r.me) ?? null };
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
