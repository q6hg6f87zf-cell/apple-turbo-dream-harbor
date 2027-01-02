import { randomBytes } from "node:crypto";
import type { Sql } from "@/lib/db";
import { holler } from "@/lib/home/push.server";
import { keepPics } from "./faces.server";
import { Room } from "./hear";

/**
 * Brent's LIVEs, watched by the site itself.
 *
 * Vercel lets one job run for five minutes, so listeners work in shifts: each holds a lease, listens for about four
 * minutes and lets the next one start before it stops. Three things can start the next one, and one is enough: the shift
 * that's ending calls `/api/live/relay` itself, any member with the site open (see `knock` in the pulse), or an outside
 * timer pointed at the same address. Vercel stops a job that keeps calling itself after a few rounds, which is why the
 * first alone won't do. Message ids are remembered, so the overlap is never counted twice.
 */
const SHIFT = 262_000;
const CALL_NEXT = 215_000;
const FLUSH = 5_000;
const LEASE = "25 seconds";
/** How long to wait before looking again when he wasn't on. */
const REST = 100;
/** Seconds between looks for a member's LIVE, for each member who's switched on. Keeps the whole squad to about 700 looks a day. */
const LOOK = 125;

export const liveKey = () => (process.env.TIKTOK_SIGN_API_KEY || process.env.SIGN_API_KEY || process.env.EULER_API_KEY || "").trim();
export const liveHost = () => (process.env.TIKTOK_HANDLE || "fancybannock_").trim().replace(/^@/, "").toLowerCase();

/** Whose LIVE. Brent's counts towards the Moon Standings; a member's is theirs alone. */
export type Desk = { id: string | null; host: string; /** False until they've typed their code in their own LIVE. Nothing is kept before that. */ proven: boolean };
const BRENT = (): Desk => ({ id: null, host: liveHost(), proven: true });
/** Switched on: for good once the TikTok's proven theirs, for six hours while it isn't. */
const ON = "(always or on_until > now())";
const at = (d: Desk) => (d.id ? { t: "room_ear", w: "account_id = $1::uuid", v: d.id } : { t: "live_ear", w: "id = $1::integer", v: "1" });
/** Every member LIVE costs the site a listener, so only a few run at once. */
export const roomsAtOnce = () => Math.max(0, Number(process.env.MEMBER_LIVES ?? 5) || 0);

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
     where ${e.w} and (until < now() or state = 'next') and ($3 or state in ('next', 'shift') or tried_at < now() - make_interval(secs => $4::int))${d.id ? ` and ${ON}` : ""} returning holder`,
    [e.v, me, now, REST])).length > 0;
}
const say = (sql: Sql, d: Desk, me: string, state: string, note: string, hold: boolean) => {
  const e = at(d);
  return sql.query(`update ${e.t} set state = $3, note = $4, until = case when $5 then now() + interval '${LEASE}' else now() end where ${e.w} and holder = $2${d.id ? ` and ${ON}` : ""} returning holder`, [e.v, me, state, note.slice(0, 200), hold]);
};
/**
 * A member switches Tyrone on for their own LIVE, or off again. Once their TikTok's proven he stays on until they say otherwise:
 * a page of totals is no good if half the LIVEs are missing because somebody forgot a switch.
 */
export async function watchMe(sql: Sql, id: string, on: boolean): Promise<"ok" | "full"> {
  if (on && !roomsAtOnce()) return "full";
  await sql.query(`insert into room_ear (account_id, on_until, always) values ($1, case when $2 then now() + interval '6 hours' else now() end, $2 and exists (select 1 from squad_account where id = $1 and proven <> ''))
    on conflict (account_id) do update set on_until = excluded.on_until, always = excluded.always, tried_at = 'epoch', state = 'new'`, [id, on]);
  if (!on) await sql.query("update live_room set is_live = false, ended_at = coalesce(ended_at, now()) where account_id = $1 and is_live", [id]);
  return "ok";
}
export async function deskOf(sql: Sql, id: string): Promise<Desk | null> {
  const r = (await sql.query<{ proven: string; said: string | null; on: boolean }>("select a.proven, a.profile ->> 'tiktok' as said, (e.always or e.on_until > now()) as on from squad_account a join room_ear e on e.account_id = a.id where a.id = $1 and not a.banned", [id]))[0];
  const host = (r?.proven || r?.said || "").toLowerCase();
  // Brent's own LIVE already has somebody listening. Two at once would only count it twice.
  return r?.on && host && host !== liveHost() ? { id, host, proven: Boolean(r.proven) } : null;
}
/** Every member who's switched on. */
export async function desks(sql: Sql): Promise<Desk[]> {
  return (await sql.query<{ id: string; proven: string; said: string | null }>("select a.id, a.proven, a.profile ->> 'tiktok' as said from squad_account a join room_ear e on e.account_id = a.id where (e.always or e.on_until > now()) and not a.banned limit 500"))
    .map((r) => ({ id: r.id, host: (r.proven || r.said || "").toLowerCase(), proven: Boolean(r.proven) })).filter((d) => d.host !== liveHost());
}
/** Whoever's turn it is. Safe for anybody to call as often as they like: the leases decide, and an idle look waits `idle` seconds. */
export async function relay(sql: Sql, idle = 240): Promise<Desk[]> {
  if (!liveKey()) return [];
  const due: Desk[] = [];
  const e = (await sql.query<{ ok: boolean }>("select (until < now() or state = 'next') and (state in ('next', 'shift', 'lost') or tried_at < now() - make_interval(secs => $1::int)) as ok from live_ear where id = 1", [idle]))[0];
  if (e?.ok) due.push(BRENT());
  for (const id of await roomKnocks(sql)) { const d = await deskOf(sql, id); if (d) due.push(d); }
  return due;
}
/** Asks the site for the next shift. It's a favour, not a promise: if nothing comes of it, a visitor's browser does the same job. */
async function callNextShift() {
  const at = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (at && process.env.VERCEL_ENV === "production") await fetch(`https://${at}/api/live/relay`, { method: "POST", signal: AbortSignal.timeout(8_000) }).catch(() => undefined);
}
/**
 * Member LIVEs that need somebody to go and listen. One that's already under way always gets its next shift. The rest wait their turn:
 * only so many at once, and each look costs one of the day's connections, so the more people there are the longer between looks.
 */
export async function roomKnocks(sql: Sql): Promise<string[]> {
  if (!liveKey()) return [];
  return (await sql.query<{ id: string }>(
    `with on_ as (select * from room_ear where ${ON}), n as (select count(*) as all_, count(*) filter (where until > now()) as busy from on_)
     select account_id::text as id from on_, n where (until < now() or state = 'next') and (state in ('next', 'shift', 'new') or (n.busy < $1 and tried_at < now() - make_interval(secs => greatest(600, n.all_ * $2)::int)))
     order by state in ('next', 'shift') desc, tried_at limit 5`, [roomsAtOnce(), LOOK])).map((r) => r.id);
}

type Close = { code: number; reason: string };
type Opts = { desk?: Desk; now?: boolean; open?: (url: string) => WebSocket; /** Called once, when it's time for somebody else to take over. */ hand?: () => Promise<void>; shift?: number; callNext?: number; flush?: number };

/** Resolves when the shift is over. Returns how it ended, or null if somebody else already had the job. */
export async function listen(sql: Sql, { desk = BRENT(), now = false, open = (u) => new WebSocket(u), hand = callNextShift, shift = SHIFT, callNext = CALL_NEXT, flush = FLUSH }: Opts = {}): Promise<string | null> {
  const key = liveKey();
  if (!key) return null;
  const me = randomBytes(8).toString("hex");
  if (!(await clockIn(sql, desk, me, now))) return null;
  const started = Date.now();
  const left = () => shift - (Date.now() - started);
  let heard = false;
  let end = "shift";
  let handed = false;
  const calling = () => {
    const yes = Date.now() - started > callNext;
    if (yes && !handed) { handed = true; setTimeout(() => void hand(), 300); }
    return yes;
  };
  try {
    for (let tries = 0; left() > 8_000 || tries === 0; tries += 1) {
      const room = new Room(desk.host);
      const close = await sit(sql, desk, me, room, open(address(key, desk.host)), { left, flush, calling, onFirst: async (id, at) => {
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
    const line = randomBytes(3).toString("hex");
    /** Heard but not written down yet. If the database hiccups they wait here, so nothing's lost, and writing one twice is harmless. */
    const waiting: ReturnType<Room["take"]>[] = [];
    let misses = 0;
    const save = async () => {
      const now = room.take();
      if (now.events.length || now.moments.length || now.gifts.length || now.ties.length || now.claims.length || now.fans.length || now.rules.length || now.grades.length || !waiting.length) waiting.push(now);
      if (!room.id) return;
      while (waiting.length) { await write(waiting[0]); waiting.shift(); }
      misses = 0;
    };
    const write = async (got: ReturnType<Room["take"]>) => {
      const id = `tt_${room.id}`;
      await knowThem(sql, got);
      const startedAt = room.startedAt || began;
      const all = { session: id, startedAt, viewers: room.viewers, likes: room.likes };
      if (!desk.id) await sql.query("select live_take($1::jsonb)", [JSON.stringify({ ...all, events: got.events, ties: got.ties })]);
      for (const c of got.claims) await claim(sql, c);
      // Same as the Fan Club: it never holds up the counting.
      if (!desk.id && got.grades.length) await sql.query("select grade_take($1::jsonb)", [JSON.stringify(got.grades)]).catch((e: unknown) => console.error("[gifter]", e instanceof Error ? e.message : "failed"));
      // Only ever his own LIVEs. What somebody's on in another creator's club is none of the site's business.
      if (!desk.id && (got.fans.length || got.rules.length)) await sql.query("select fan_take($1::jsonb)", [JSON.stringify({ fans: got.fans, rules: got.rules })]).catch((e: unknown) => console.error("[fan club]", e instanceof Error ? e.message : "failed")); // It never holds up the counting.
      if (!proven) proven = await deskOf(sql, desk.id!).then((d) => Boolean(d?.proven && d.host === desk.host));
      // Nobody can point Tyrone at a stranger: a member's LIVE isn't kept until they've proved it's theirs.
      if (proven) await sql.query("select room_take($1::jsonb)", [JSON.stringify({ ...all, account: desk.id, host: desk.host, events: got.moments })]);
      if (proven && (got.gifts.length || room.theirs)) await sql.query("select gift_take($1::jsonb)", [JSON.stringify({ session: id, ours: !desk.id, theirs: room.theirs, gifts: got.gifts })]);
      if (proven) {
        // What came down the line, by kind, so "why isn't she in here?" has an answer. Shifts overlap, so each one writes its own column.
        await sql.query("update live_room set heard = heard || jsonb_build_object($2::text, $3::jsonb), fans = case when $5 then fans || jsonb_build_object($2::text, $4::jsonb) else fans end where session_id = $1", [id, line, JSON.stringify(room.heard), JSON.stringify(room.fanHeard), !desk.id]);
        if (got.shut.length) await sql.query("update live_guest set shut = true where session_id = $1 and person_key = any($2::text[])", [id, got.shut]);
        // Pictures are nice to have. They never hold up the counting.
        void keepPics(sql, got.pics).catch(() => 0);
      }
      if (proven) { kept = true; await fight(); }
      if (first) {
        first = false;
        await o.onFirst(id, startedAt);
      }
      if (!desk.id && Date.now() - boards > 30_000) {
        boards = Date.now();
        await sql.query("select live_boards()");
      }
    };
    /** The LIVE itself has been written down, so there's something for a battle to belong to. */
    let kept = false;
    /** Battles that didn't get written the first time. They only ever move forward, so a late one can't undo a newer one. */
    let owed: ReturnType<Room["battles"]>[] = [];
    const fight = async () => {
      if (!room.fights.news && !owed.length) return;
      const now = room.battles();
      if (now.fights.length || now.rally.length) owed = [...owed, now].slice(-20);
      // A battle that can't be stored mustn't cost anybody their points.
      try { while (owed.length) { await sql.query("select battle_take($1::jsonb)", [JSON.stringify({ session: `tt_${room.id}`, ...owed[0] })]); owed.shift(); } }
      catch (e) { console.error("[battle]", e instanceof Error ? e.message : "failed"); }
    };
    /** People are watching the score, so it goes down every couple of seconds while one's on and not every five. */
    const quick = async () => { if (busy || over || !kept || !room.fights.news) return; busy = true; try { await fight(); } finally { busy = false; } };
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
          clearInterval(fast);
          await save();
          try {
            ws.close(1000);
          } catch {
            // Already shut.
          }
          done(over);
        }
      } catch (error) {
        misses += 1;
        // One bad write is worth another go in a few seconds. A database that's really gone isn't.
        if (misses < 8 && !over) return;
        if (misses < 8) { setTimeout(() => void tick(), 1_000); return; }
        clearInterval(timer);
        clearInterval(fast);
        fail(error);
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => void tick(), o.flush);
    const fast = setInterval(() => void quick(), Math.min(o.flush, 1_800));
    ws.onmessage = (e: MessageEvent) => typeof e.data === "string" && room.hear(e.data);
    ws.onerror = () => undefined; // A close always follows.
    ws.onclose = (e: CloseEvent) => {
      over ??= { code: e.code, reason: e.reason };
      void tick();
    };
  });
}

/** Somebody TikTok sent without their number this time may well be somebody we know by it. If so they get their own key back. */
async function knowThem(sql: Sql, got: ReturnType<Room["take"]>) {
  if (!got.loose.size) return;
  const known = await sql.query<{ handle: string; person_key: string }>("select distinct on (handle) handle, person_key from squad_person where handle = any($1::text[]) order by handle, updated_at desc", [[...got.loose.keys()]]);
  const swap = new Map(known.flatMap((r) => { const was = got.loose.get(r.handle); return was && was !== r.person_key ? [[was, r.person_key] as const] : []; }));
  got.loose.clear();
  if (!swap.size) return;
  const to = (k: string) => swap.get(k) ?? k;
  for (const c of got.moments) c.k = to(c.k);
  for (const g of got.gifts) g.k = to(g.k);
  for (const t of got.ties) { t.a = to(t.a); t.b = to(t.b); }
  for (const c of got.claims) c.key = to(c.key);
  for (const f of got.fans) f.k = to(f.k);
  for (const g of got.grades) g.k = to(g.k);
  for (const p of got.pics) p.k = to(p.k);
  got.shut = got.shut.map(to);
}

/** They typed their code in the LIVE, so that TikTok really is theirs. */
export async function claim(sql: Sql, c: { code: string; key: string; handle: string }) {
  const who = await sql.query<{ id: string }>("select id from squad_account where claim = $1 and not banned", [c.code]);
  if (who.length !== 1) return false;
  await sql.query("insert into squad_person (person_key, name, handle) values ($1, $2, $2) on conflict (person_key) do update set handle = excluded.handle", [c.key, c.handle]);
  // One star, one page. Whoever proves it last holds it.
  await sql.query("update squad_account set person_key = null where person_key = $1 and id <> $2", [c.key, who[0].id]);
  await sql.query(
    `update squad_account set person_key = $1, proven = $3::text, claim = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
       profile = profile || jsonb_build_object('tiktok', $3::text, 'noTiktok', false) where id = $2`, [c.key, who[0].id, c.handle]);
  await sql.query("update room_ear set always = true where account_id = $1 and on_until > now()", [who[0].id]);
  return true;
}

/** Lets the reply go out while the listening carries on. */
export function inBackground(job: Promise<unknown>) {
  const quiet = job.catch((e: unknown) => console.error("[ear]", e instanceof Error ? e.message : "failed"));
  const ctx = (globalThis as Record<symbol, { get?(): { waitUntil?(p: Promise<unknown>): void } } | undefined>)[Symbol.for("@vercel/request-context")]?.get?.();
  if (ctx?.waitUntil) ctx.waitUntil(quiet);
  return quiet;
}
