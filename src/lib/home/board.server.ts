import { shut } from "./friends.server";
import type { Sql } from "@/lib/db";
import { allow, memberCalled, type Account } from "./accounts.server";
import { statsOf } from "./bag";
import { drawerOf, isStamp, liveOf, picsOn, readBoard, type Board, type Live, type Stuck } from "./board";
import type { Made } from "./crafts";
import { readPurse } from "./purse.server";
import { readProfile, type Mini } from "./shape";

/** Everything it takes to paint somebody's board. */
export type Wall = { u: string; name: string; me: boolean; board: Board; /** Nobody's touched it yet. */ fresh: boolean; rev: number; made: Made[]; live: Live; mini: Mini; stuck: Stuck[]; /** The one I left. */ mine: string };
const MOST_STUCK = 40;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const whose = (sql: Sql, me: Account, username: string) => (username && username !== me.username ? memberCalled(sql, username) : Promise.resolve(me));

export async function readWall(sql: Sql, me: Account, username = ""): Promise<Wall | null> {
  const a = await whose(sql, me, username);
  if (!a) return null;
  const [{ bag, facts }, rows, stuck] = await Promise.all([
    readPurse(sql, a),
    sql.query<{ doc: unknown; rev: number }>("select doc, rev from squad_wall where account_id = $1", [a.id]),
    sql.query<{ u: string; profile: unknown; k: string; at: string }>("select f.username as u, f.profile, s.kind as k, s.at::text as at from squad_wall_stamp s join squad_account f on f.id = s.from_id where s.account_id = $1 and not f.banned order by s.at desc limit $2", [a.id, MOST_STUCK]),
  ]);
  const board = readBoard(rows[0]?.doc, drawerOf(bag, statsOf(bag, facts)));
  const up = new Set(board.all.flatMap((p) => (p.k === "bit" && p.g.startsWith("made:") ? [Number(p.g.slice(5))] : [])));
  const mine = a.id === me.id;
  return {
    u: a.username, name: a.profile.callName, me: mine, board, fresh: !rows[0], rev: rows[0]?.rev ?? 0,
    // Visitors get what's up, not everything in the drawer.
    made: mine ? bag.made : bag.made.filter((m) => up.has(m.id)), live: liveOf(bag, facts.lives), mini: a.look.mini,
    stuck: stuck.flatMap((s) => (isStamp(s.k) ? [{ u: s.u, name: readProfile(s.profile).callName, k: s.k, at: Date.parse(s.at) }] : [])), mine: stuck.find((s) => s.u === me.username)?.k ?? "",
  };
}
/** Puts the whole page back. Two phones open at once: whoever's working from an old copy is told, and nothing's written over. */
export async function saveWall(sql: Sql, me: Account, v: unknown, rev: number): Promise<{ ok: true; rev: number; board: Board } | { ok: false; error: "slow down" | "old" | "too much" }> {
  if (!(await allow(sql, `wall:${me.id}`, 300, 60))) return { ok: false, error: "slow down" };
  const { bag, facts } = await readPurse(sql, me);
  const b = readBoard(v && typeof v === "object" ? v : { all: [] }, drawerOf(bag, statsOf(bag, facts)));
  // Only pictures of their own go up, and only pictures.
  const ask = picsOn(b).filter((m) => UUID.test(m));
  const good = new Set(ask.length ? (await sql.query<{ id: string }>("select id from squad_media where id = any($1::uuid[]) and account_id = $2 and mime like 'image/%'", [ask, me.id])).map((r) => r.id) : []);
  const board: Board = { ...b, all: b.all.filter((p) => p.k !== "pic" || good.has(p.m)) };
  const doc = JSON.stringify(board);
  if (Buffer.byteLength(doc) > 250_000) return { ok: false, error: "too much" };
  const done = await sql.query<{ rev: number }>(
    `insert into squad_wall as b (account_id, doc, pics) select $1, $2::jsonb, $3::uuid[] where $4 = 0
     on conflict (account_id) do nothing returning rev`, [me.id, doc, picsOn(board), rev]);
  if (done[0]) return { ok: true, rev: done[0].rev, board };
  const next = await sql.query<{ rev: number }>("update squad_wall set doc = $2::jsonb, pics = $3::uuid[], rev = rev + 1, updated_at = now() where account_id = $1 and rev = $4 returning rev", [me.id, doc, picsOn(board), rev]);
  return next[0] ? { ok: true, rev: next[0].rev, board } : { ok: false, error: "old" };
}
/** Leaves a sticker, swaps it, or takes it back. Nobody puts one on their own. */
export async function stickOn(sql: Sql, me: Account, username: string, k: unknown): Promise<"ok" | "nobody" | "slow down" | "nothing"> {
  const a = await whose(sql, me, username);
  if (!a || a.id === me.id || (k !== "" && (await shut(sql, me.id, a.id)))) return "nobody";
  if (k === "") { await sql.query("delete from squad_wall_stamp where account_id = $1 and from_id = $2", [a.id, me.id]); return "ok"; }
  if (!isStamp(k)) return "nothing";
  if (!(await allow(sql, `stamp:${me.id}`, 60, 60))) return "slow down";
  await sql.query("insert into squad_wall_stamp (account_id, from_id, kind) values ($1, $2, $3) on conflict (account_id, from_id) do update set kind = excluded.kind, at = now()", [a.id, me.id, k]);
  return "ok";
}
/** Brent can take one thing down off anybody's board. They can take a visitor's sticker off their own. */
export async function takeDown(sql: Sql, me: Account, username: string, id: number): Promise<boolean> {
  const a = me.owner ? await whose(sql, me, username) : null;
  if (!a || !Number.isInteger(id)) return false;
  const gone = await sql.query<{ m: string | null }>(
    `update squad_wall b set rev = b.rev + 1, updated_at = now(),
       doc = jsonb_set(b.doc, '{all}', coalesce((select jsonb_agg(x order by n) from jsonb_array_elements(b.doc->'all') with ordinality as t(x, n) where (x->>'id')::bigint <> $2), '[]'::jsonb)),
       pics = coalesce((select array_agg((x->>'m')::uuid) from jsonb_array_elements(b.doc->'all') as t(x) where x->>'k' = 'pic' and (x->>'id')::bigint <> $2), '{}')
     where b.account_id = $1 and exists (select 1 from jsonb_array_elements(b.doc->'all') as t(x) where (x->>'id')::bigint = $2) returning b.account_id as m`, [a.id, id]);
  return gone.length > 0;
}
export async function unstick(sql: Sql, me: Account, from: string): Promise<boolean> {
  return (await sql.query("delete from squad_wall_stamp s using squad_account f where s.account_id = $1 and f.id = s.from_id and f.username = $2 returning s.from_id", [me.id, from])).length > 0;
}
