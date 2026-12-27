import { randomBytes } from "node:crypto";
import type { Sql } from "@/lib/db";
import { holler } from "@/lib/home/push.server";
import { Room } from "./hear";

/**
 * Brent's LIVEs, watched by the site itself.
 *
 * Vercel lets one job run for five minutes, so listeners work in shifts: each holds a lease, listens for about four
 * minutes and lets the next one start before it stops. Any member with the site open calls the next shift (see `knock`
 * in the pulse). Message ids are remembered, so the overlap is never counted twice.
 */
const SHIFT = 262_000;
const CALL_NEXT = 215_000;
const FLUSH = 5_000;
const LEASE = "25 seconds";
/** How long to wait before looking again when he wasn't on. */
const REST = 100;

export const liveKey = () => (process.env.TIKTOK_SIGN_API_KEY || process.env.SIGN_API_KEY || process.env.EULER_API_KEY || "").trim();
export const liveHost = () => (process.env.TIKTOK_HANDLE || "fancybannock_").trim().replace(/^@/, "").toLowerCase();

/** Whose LIVE. Brent's counts towards the Moon Standings; a member's is theirs alone. */
export type Desk = { id: string | null; host: string; /** False until they've typed their code in their own LIVE. Nothing is kept before that. */ proven: boolean };
const BRENT = (): Desk => ({ id: null, host: liveHost(), proven: true });
const at = (d: Desk) => (d.id ? { t: "room_ear", w: "account_id = $1::uuid", v: d.id } : { t: "live_ear", w: "id = $1::integer", v: "1" });
/** Every member LIVE costs the site a listener, so only a few run at once. */
export const roomsAtOnce = () => Math.max(0, Number(process.env.MEMBER_LIVES ?? 3) || 0);

export type EarState = { on: boolean; state: string; triedAt: string | null; note: string };
export async function readEar(sql: Sql, d: Desk = BRENT()): Promise<EarState & { knock: boolean }> {
  if (!liveKey()) return { on: false, state: "nokey", triedAt: null, note: "", knock: false };
  const e = at(d);
  const r = (await sql.query<{ state: string; note: string; tried: string; held: boolean; rested: boolean }>(
    `select state, note, tried_at::text as tried, until > now() as held, tried_at < now() - make_interval(secs => $2::int) as rested from ${e.t} where ${e.w}`, [e.v, REST]))[0];
  if (!r) return { on: false, state: "new", triedAt: null, note: "", knock: false };
  const free = !r.held || r.state === "next";
  // Mid-LIVE the next shift starts at once. Otherwise it's worth a look every minute and a half or so.
  return { on: r.held, state: r.state, triedAt: new Date(r.tried).toISOString(), note: r.note, knock: free && (r.state === "next" || r.state === "shift" || r.rested) };
}

/** Takes the job if nobody has it. Only one caller ever wins. */
async function clockIn(sql: Sql, d: Desk, me: string, now: boolean) {
  const e = at(d);
  return (await sql.query(
    `update ${e.t} set holder = $2, until = now() + interval '${LEASE}', tried_at = now(), state = 'listening', note = ''
     where ${e.w} and (until < now() or state = 'next') and ($3 or state in ('next', 'shift') or tried_at < now() - make_interval(secs => $4::int))${d.id ? " and on_until > now()" : ""} returning holder`,
    [e.v, me, now, REST])).length > 0;
}
const say = (sql: Sql, d: Desk, me: string, state: string, note: string, hold: boolean) => {
  const e = at(d);
  return sql.query(`update ${e.t} set state = $3, note = $4, until = case when $5 then now() + interval '${LEASE}' else now() end where ${e.w} and holder = $2${d.id ? " and on_until > now()" : ""} returning holder`, [e.v, me, state, note.slice(0, 200), hold]);
};
/** A member switches Tyrone on for their own LIVE, or off again. It turns itself off after six hours. */
export async function watchMe(sql: Sql, id: string, on: boolean): Promise<"ok" | "full"> {
  if (on) {
    const others = Number((await sql.query<{ n: unknown }>("select count(*) as n from room_ear where on_until > now() and account_id <> $1", [id]))[0].n);
    if (others >= roomsAtOnce()) return "full";
  }
  await sql.query("insert into room_ear (account_id, on_until) values ($1, case when $2 then now() + interval '6 hours' else now() end) on conflict (account_id) do update set on_until = excluded.on_until, tried_at = 'epoch', state = 'new'", [id, on]);
  if (!on) await sql.query("update live_room set is_live = false, ended_at = coalesce(ended_at, now()) where account_id = $1 and is_live", [id]);
  return "ok";
}
export async function deskOf(sql: Sql, id: string): Promise<Desk | null> {
  const r = (await sql.query<{ proven: string; said: string | null; on: boolean }>("select a.proven, a.profile ->> 'tiktok' as said, e.on_until > now() as on from squad_account a join room_ear e on e.account_id = a.id where a.id = $1 and not a.banned", [id]))[0];
  const host = (r?.proven || r?.said || "").toLowerCase();
  return r?.on && host ? { id, host, proven: Boolean(r.proven) } : null;
}
/** Member LIVEs that need somebody to start the next shift. */
export async function roomKnocks(sql: Sql): Promise<string[]> {
  if (!liveKey()) return [];
  return (await sql.query<{ id: string }>(
    "select account_id::text as id from room_ear where on_until > now() and (until < now() or state = 'next') and (state in ('next', 'shift') or tried_at < now() - make_interval(secs => $1::int)) limit 5", [REST])).map((r) => r.id);
}

type Close = { code: number; reason: string };
type Opts = { desk?: Desk; now?: boolean; open?: (url: string) => WebSocket; shift?: number; callNext?: number; flush?: number };

/** Resolves when the shift is over. Returns how it ended, or null if somebody else already had the job. */
export async function listen(sql: Sql, { desk = BRENT(), now = false, open = (u) => new WebSocket(u), shift = SHIFT, callNext = CALL_NEXT, flush = FLUSH }: Opts = {}): Promise<string | null> {
  const key = liveKey();
  if (!key) return null;
  const me = randomBytes(8).toString("hex");
  if (!(await clockIn(sql, desk, me, now))) return null;
  const started = Date.now();
  const left = () => shift - (Date.now() - started);
  let heard = false;
  let end = "shift";
  try {
    for (let tries = 0; left() > 8_000 || tries === 0; tries += 1) {
      const room = new Room(desk.host);
      const close = await sit(sql, desk, me, room, open(address(key, desk.host)), { left, flush, calling: () => Date.now() - started > callNext, onFirst: async (id, at) => {
        heard = true;
        if (!desk.id && Date.now() - at < 30 * 60_000) await holler(sql, id).catch(() => 0);
      } });
      if (close === "over" || close === "relieved") {
        end = close === "over" ? "shift" : "relieved";
        break;
      }
      if (room.ended || close.code === 4005) { end = "ended"; break; }
      if (close.code === 4404) { end = heard ? "ended" : "off"; break; }
      if ([4400, 4401, 4403].includes(close.code)) { end = "badkey"; break; }
      if (close.code === 4429) { end = "busy"; break; }
      if (tries >= 4) { end = "lost"; break; }
      await new Promise((ok) => setTimeout(ok, Math.min(2_000 * (tries + 1), Math.max(0, left()))));
    }
  } catch (error) {
    end = "lost";
    console.error("[ear]", error instanceof Error ? error.message : "failed");
  }
  if (end === "ended") await sql.query("update live_room set is_live = false, ended_at = coalesce(ended_at, now()) where is_live and account_id is not distinct from $1::uuid", [desk.id]);
  if (end === "ended" && !desk.id) await sql.query("update squad_live set is_live = false, ended_at = coalesce(ended_at, now()) where is_live");
  if (heard && !desk.id) await sql.query("select live_boards()");
  if (end !== "relieved") await say(sql, desk, me, end, "", false);
  await sql.query("delete from live_seen where at < now() - interval '2 days'");
  return end;
}
const address = (key: string, host: string) => `wss://ws.eulerstream.com?${new URLSearchParams({ uniqueId: host, apiKey: key, "features.bundleEvents": "true", "features.schemaVersion": "v2" })}`;

function sit(sql: Sql, desk: Desk, me: string, room: Room, ws: WebSocket, o: { left(): number; flush: number; calling(): boolean; onFirst(id: string, at: number): Promise<void> }): Promise<Close | "over" | "relieved"> {
  return new Promise((done, fail) => {
    let over: Close | "over" | "relieved" | null = null;
    let busy = false;
    let first = true;
    let boards = 0;
    const began = Date.now();
    let proven = desk.proven;
    const save = async () => {
      const got = room.take();
      if (!room.id) return;
      const id = `tt_${room.id}`;
      const startedAt = room.startedAt || began;
      const all = { session: id, startedAt, viewers: room.viewers, likes: room.likes };
      if (!desk.id) await sql.query("select live_take($1::jsonb)", [JSON.stringify({ ...all, events: got.events, ties: got.ties })]);
      for (const c of got.claims) await claim(sql, c);
      if (!proven) proven = await deskOf(sql, desk.id!).then((d) => Boolean(d?.proven && d.host === desk.host));
      // Nobody can point Tyrone at a stranger: a member's LIVE isn't kept until they've proved it's theirs.
      if (proven) await sql.query("select room_take($1::jsonb)", [JSON.stringify({ ...all, account: desk.id, host: desk.host, events: got.moments })]);
      if (first) {
        first = false;
        await o.onFirst(id, startedAt);
      }
      if (!desk.id && Date.now() - boards > 30_000) {
        boards = Date.now();
        await sql.query("select live_boards()");
      }
    };
    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        await save();
        // Somebody took over, or Brent switched accounts: stop quietly.
        if (!over && !(await say(sql, desk, me, o.calling() ? "next" : "listening", "", true)).length) over = "relieved";
        if (!over && o.left() <= 0) over = "over";
        if (!over && room.ended) over = { code: 4005, reason: "" };
        if (over) {
          clearInterval(timer);
          await save();
          try {
            ws.close(1000);
          } catch {
            // Already shut.
          }
          done(over);
        }
      } catch (error) {
        clearInterval(timer);
        fail(error);
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => void tick(), o.flush);
    ws.onmessage = (e: MessageEvent) => typeof e.data === "string" && room.hear(e.data);
    ws.onerror = () => undefined; // A close always follows.
    ws.onclose = (e: CloseEvent) => {
      over ??= { code: e.code, reason: e.reason };
      void tick();
    };
  });
}

/** They typed their code in the LIVE, so that TikTok really is theirs. */
export async function claim(sql: Sql, c: { code: string; key: string; handle: string }) {
  const who = await sql.query<{ id: string }>("select id from squad_account where claim = $1 and not banned", [c.code]);
  if (who.length !== 1) return false;
  await sql.query("insert into squad_person (person_key, name) values ($1, $2) on conflict do nothing", [c.key, c.handle]);
  // One star, one page. Whoever proves it last holds it.
  await sql.query("update squad_account set person_key = null where person_key = $1 and id <> $2", [c.key, who[0].id]);
  await sql.query(
    `update squad_account set person_key = $1, proven = $3::text, claim = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
       profile = profile || jsonb_build_object('tiktok', $3::text, 'noTiktok', false) where id = $2`, [c.key, who[0].id, c.handle]);
  return true;
}

/** Lets the reply go out while the listening carries on. */
export function inBackground(job: Promise<unknown>) {
  const quiet = job.catch((e: unknown) => console.error("[ear]", e instanceof Error ? e.message : "failed"));
  const ctx = (globalThis as Record<symbol, { get?(): { waitUntil?(p: Promise<unknown>): void } } | undefined>)[Symbol.for("@vercel/request-context")]?.get?.();
  if (ctx?.waitUntil) ctx.waitUntil(quiet);
  return quiet;
}
