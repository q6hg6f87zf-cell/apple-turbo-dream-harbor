import type { Sql } from "@/lib/db";
import { allow, faceFor, type Account } from "./accounts.server";
import { mayHang, readBackdrop, type Backdrop } from "./backdrop";
import { HERE } from "./dash";
import { readFire, readPack, readPoll, WRITING_S, type Did, type Missed, type Nod, type Said, type Someone } from "./fire";
import { folkOn, said, someone, TALLY, WHO, type Row, type Who } from "./fire.server";
import { readGif } from "./gifs";
import { cardIn } from "./links";
import { LINK_JSON } from "./links.server";
import { markAt, mayUse, MOST_EACH, MOST_KINDS, type Mark } from "./marks";
import { letGo, PACK_JSON, theirsOf } from "./media.server";
import { KEPT_DAYS, ringWords } from "./notes";
import { fileReport, gateOf, tidyLetters, type Picked } from "./notes.server";
import { isAnswer, readPlan } from "./plans";
import { answerPlan, callOff, makePlan, movePlan, nextPlan, PLAN_JSON, ringChange } from "./plans.server";
import { readPurse } from "./purse.server";
import { everyPhone, tell } from "./push.server";
import { readWorn, WORN } from "./roles.server";
import { MOST_IN, MOST_NAME, MOST_NEWS, MOST_ROOMS, NEWS, REST_IN, roomBack, type NewsCard, type RoomCard, type RoomFire, type RoomInfo, type RoomMate } from "./rooms";
import { readSettings } from "./settings";
import { readLook, readProfile, tidy } from "./shape";

/**
 * Group chats. Everybody in one has passed the same age check as private messages, and was brought in by a friend. Every one of these
 * looks up the person's own place in the group first, on the server and every time, and nobody sees what was said before they came in.
 * None of it's ever given to Tyrone, and Brent only sees what somebody puts in a report.
 */
const GROWN = (a: string) => `not ${a}.banned and ${a}.grown_at is not null and ${a}.grown_no is null`;
const PMS = "coalesce((a.settings ->> 'pms')::boolean, true)";
const FRIENDS = "exists (select 1 from squad_friend f where f.since is not null and ((f.from_id = $1 and f.to_id = a.id) or (f.to_id = $1 and f.from_id = a.id)))";
/** Whoever started it, or whoever's been there longest once they've gone. `t` is a place in the group. */
const KEEPER = `(t.keeper or (not exists (select 1 from squad_room_seat k join squad_account ka on ka.id = k.account_id where k.room_id = t.room_id and k.out_at is null and k.keeper and ${GROWN("ka")})
  and t.account_id = (select k.account_id from squad_room_seat k join squad_account ka on ka.id = k.account_id where k.room_id = t.room_id and k.out_at is null and ${GROWN("ka")} order by k.in_at, k.account_id limit 1)))`;
type Seat = { room: string; name: string; /** Everybody's, and theirs alone. */ back: Backdrop | null; mine: Backdrop | null; /** The updates chat, rather than a group. */ news: boolean; /** Everybody can write in it. */ open: boolean; keeper: boolean; since: string; seen: string; muted: boolean };
/** Their place in it, or null if they haven't got one. */
async function seatIn(sql: Sql, me: Account, room: string): Promise<Seat | null> {
  if (room === NEWS) return newsSeat(sql, me);
  if ((await gateOf(sql, me)) !== "in") return null;
  const [r] = await sql.query<Omit<Seat, "back" | "mine"> & { back: unknown; mine: unknown }>(`select t.room_id::text as room, g.name, g.back, t.back as mine, false as news, false as open, ${KEEPER} as keeper, t.since::text, t.seen::text, t.muted from squad_room_seat t join squad_room g on g.id = t.room_id where t.room_id = $1 and t.account_id = $2 and t.out_at is null and g.kind = ''`, [room, me.id]);
  return r ? { ...r, back: readBackdrop(r.back), mine: readBackdrop(r.mine) } : null;
}
/** Where somebody starts in the updates chat: after anything from before they joined, or from more than a fortnight ago. `g` is it. */
const CAUGHT_UP = "coalesce((select max(o.id) from squad_room_say o where o.room_id = g.id and o.at < greatest((select z.met_at from squad_account z where z.id = $1), now() - interval '14 days')), 0)";
/**
 * Everybody's place in the updates chat, made the first time they open it. It needs no age check and no friends: it's read by the whole
 * squad, like the campfire. It's never on the list of groups, and nothing that's done to a group can be done to it.
 */
async function newsSeat(sql: Sql, me: Account): Promise<Seat | null> {
  const get = () => sql.query<Omit<Seat, "back" | "mine"> & { back: unknown; mine: unknown }>(`select t.room_id::text as room, g.name, g.back, t.back as mine, true as news, g.open, $2::boolean as keeper, '0' as since, t.seen::text, t.muted from squad_room_seat t join squad_room g on g.id = t.room_id where g.kind = 'news' and t.account_id = $1`, [me.id, me.owner]);
  let [r] = await get();
  if (!r) {
    await sql.query("insert into squad_room (kind, name) values ('news', 'Updates') on conflict do nothing");
    await sql.query(`insert into squad_room_seat (room_id, account_id, seen) select g.id, $1, ${CAUGHT_UP} from squad_room g where g.kind = 'news' on conflict do nothing`, [me.id]);
    [r] = await get();
  }
  return r ? { ...r, back: readBackdrop(r.back), mine: readBackdrop(r.mine) } : null;
}
/** Their place in a group, and never in the updates chat. For anything only a group has: people, a name, a way out. */
const groupIn = async (sql: Sql, me: Account, room: string) => (room === NEWS ? null : seatIn(sql, me, room));
/** Whether they can write in it: everybody in a group can, and in the updates chat it's Brent, or everybody once he's opened it up. */
const maySay = (me: Account, s: Seat) => !s.news || me.owner || s.open;
/** The words and everything else, the same shape as the campfire's. $1 is who's asking, $2 the group, $3 where they came in. */
const DID = "case when s.did is not null then jsonb_strip_nulls(jsonb_build_object('k', s.did -> 'k', 'what', s.did -> 'what', 'at', s.did -> 'at', 'say', s.did -> 'say', 'who', (select jsonb_agg(w.profile ->> 'callName' order by w.id) from squad_account w where w.id::text in (select jsonb_array_elements_text(s.did -> 'ids'))))) end";
const POLL = `(select jsonb_build_object('id', s.id::text, 'question', s.poll -> 'question', 'many', s.poll -> 'many', 'secret', s.poll -> 'secret', 'endsAt', s.poll -> 'ends', 'over', (s.poll ->> 'ends')::timestamptz <= now(),
        'voters', (select count(distinct v.account_id) from squad_room_vote v where v.say_id = s.id),
        'options', (select jsonb_agg(jsonb_build_object('text', o.text, 'votes', (select count(*) from squad_room_vote v where v.say_id = s.id and v.pick = o.i - 1), 'mine', exists (select 1 from squad_room_vote v where v.say_id = s.id and v.pick = o.i - 1 and v.account_id = $1)) order by o.i) from jsonb_array_elements_text(s.poll -> 'options') with ordinality as o (text, i))) where s.poll is not null)`;
const SELECT = `select s.id::text, s.rev::text, s.at::text, s.body, s.gone, false as thinking, s.account_id = $1 as mine, a.username, a.is_owner as owner, a.profile, a.page, ${WORN} as roles, (select f.stamp from squad_face f where f.account_id = a.id) as face,
    r.id::text as re, left(r.body, 140) as re_body, r.gone as re_gone, ra.profile ->> 'callName' as re_name,
    ${TALLY("select km.mark, km.account_id, km.at, km.big from squad_room_mark km join squad_account ka on ka.id = km.account_id and not ka.banned where km.say_id = s.id")} as marks,
    (select jsonb_agg(f.u) from (select fa.username as u from squad_room_mark k join squad_account fa on fa.id = k.account_id and not fa.banned where k.say_id = s.id and k.account_id <> $1 group by 1 order by max(k.at) desc limit 3) f) as fans,
    (select count(*)::int from squad_room_say c join squad_account ca on ca.id = c.account_id where c.reply_to = s.id and not c.gone and not ca.banned) as kids,
    s.edited, false as pinned, null::jsonb as event, s.gif, ${LINK_JSON} as card, null::jsonb as media, case when s.media <> '{}' then ${PACK_JSON("s.media")} end as more,
    (select jsonb_build_object('id', k.id, 'media', k.media_id, 'name', k.name) from squad_sticker k where k.id = s.sticker_id and not k.gone) as sticker, ${POLL} as poll, ${PLAN_JSON("p.say_id = s.id")} as plan, ${DID} as did
  from squad_room_say s join squad_account a on a.id = s.account_id left join squad_room_say r on r.id = s.reply_to and r.id > $3::bigint left join squad_account ra on ra.id = r.account_id
  where s.room_id = $2 and s.id > $3::bigint and not a.banned`;
const mates = async (sql: Sql, me: Account, room: string): Promise<RoomMate[]> =>
  (await sql.query<Who & { on: boolean; keeper: boolean; you: boolean }>(
    `select ${WHO}, ${KEEPER} as keeper, a.id = $2 as you, a.id = $2 or (coalesce((a.settings ->> 'glow')::boolean, true) and exists (select 1 from squad_here h where h.account_id = a.id and h.at > now() - interval '${HERE} milliseconds')) as on
     from squad_room_seat t join squad_account a on a.id = t.account_id where t.room_id = $1 and t.out_at is null and ${GROWN("a")} order by a.id = $2 desc, "on" desc, lower(a.profile ->> 'callName') limit ${MOST_IN * 2}`, [room, me.id]))
    .map((h) => { const look = readLook(h.page); return { u: h.username, name: readProfile(h.profile).callName, mini: look.mini, face: faceFor(look, h.face), ink: look.ink, on: h.on, keeper: h.keeper, you: h.you }; });

// ---- the list ----
const FRESH = "s.account_id <> $1 and not s.gone and s.did is null and s.id > greatest(t.seen, t.since) and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id)";
export async function rooms(sql: Sql, me: Account): Promise<RoomCard[]> {
  if ((await gateOf(sql, me)) !== "in") return [];
  const rows = await sql.query<{ id: string; name: string; back: unknown; at: string; muted: boolean; fresh: number; n: number; faces: Who[] | null; l_id: string | null; l_at: string; l_mine: boolean; l_name: string; l_body: string; l_gone: boolean; l_what: string | null; l_did: Did | null }>(
    `select g.id::text, g.name, g.back, t.in_at::text as at, t.muted,
       (select count(*)::int from squad_room_say s join squad_account a on a.id = s.account_id and not a.banned where s.room_id = g.id and ${FRESH}) as fresh,
       (select count(*)::int from squad_room_seat o join squad_account a on a.id = o.account_id where o.room_id = g.id and o.out_at is null and ${GROWN("a")}) as n,
       (select jsonb_agg(to_jsonb(x)) from (select ${WHO} from squad_room_seat o join squad_account a on a.id = o.account_id where o.room_id = g.id and o.account_id <> $1 and o.out_at is null and ${GROWN("a")} order by o.seen desc, o.in_at limit 3) x) as faces, l.*
     from squad_room_seat t join squad_room g on g.id = t.room_id left join lateral (
       select s.id::text as l_id, s.at::text as l_at, s.account_id = $1 as l_mine, a.profile ->> 'callName' as l_name, case when s.gone then '' else left(s.body, 90) end as l_body, s.gone as l_gone, ${DID} as l_did,
         case when s.gone then null when s.poll is not null then 'poll' when s.gif is not null then 'gif' when s.sticker_id is not null then 'sticker' when s.media <> '{}' then (select case when x.name <> '' then 'file' when x.mime like 'audio/%' then 'voice' when cardinality(s.media) > 1 then 'photos' else 'photo' end from squad_media x where x.id = s.media[1]) end as l_what
       from squad_room_say s join squad_account a on a.id = s.account_id and not a.banned where s.room_id = g.id and s.id > t.since and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id) order by s.id desc limit 1) l on true
     where t.account_id = $1 and t.out_at is null and g.kind = '' order by l.l_id::bigint desc nulls last limit ${MOST_ROOMS * 2}`, [me.id]);
  return rows.map((r) => ({ id: r.id, name: r.name, back: readBackdrop(r.back), n: Number(r.n), faces: (r.faces ?? []).map(someone), fresh: Number(r.fresh), muted: r.muted, at: new Date(r.l_id ? r.l_at : r.at).toISOString(),
    last: r.l_id ? { at: new Date(r.l_at).toISOString(), mine: r.l_mine, name: r.l_name, body: r.l_body, gone: r.l_gone, ...(r.l_what && { what: r.l_what as "photo" }), ...(r.l_did && { did: r.l_did }) } : null }));
}
/** For the badge: nothing from a group they've muted, or somebody they've blocked. */
export async function roomsUnread(sql: Sql, me: Account): Promise<number> {
  const [r] = await sql.query<{ n: number }>(`select count(*)::int as n from squad_room_seat t join squad_room g on g.id = t.room_id and g.kind = '' join squad_room_say s on s.room_id = t.room_id join squad_account a on a.id = s.account_id and not a.banned
    where t.account_id = $1 and t.out_at is null and not t.muted and ${FRESH} and exists (select 1 from squad_account x where x.id = $1 and x.grown_at is not null and x.grown_no is null)`, [me.id]);
  return Number(r?.n ?? 0);
}

/** The updates chat on the list. It's looked at without sitting down in it, so somebody who's never opened it still sees what's new. */
export async function newsCard(sql: Sql, me: Account): Promise<NewsCard> {
  const [r] = await sql.query<{ muted: boolean | null; fresh: number; at: string | null; mine: boolean; name: string; body: string; what: string | null }>(
    `select t.muted, (select count(*)::int from squad_room_say s join squad_account a on a.id = s.account_id and not a.banned where s.room_id = g.id and s.account_id <> $1 and not s.gone and s.did is null and s.id > coalesce(t.seen, ${CAUGHT_UP}) and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id)) as fresh, l.*
     from squad_room g left join squad_room_seat t on t.room_id = g.id and t.account_id = $1 left join lateral (
       select s.at::text as at, s.account_id = $1 as mine, a.profile ->> 'callName' as name, left(s.body, 120) as body,
         case when s.poll is not null then 'poll' when s.gif is not null then 'gif' when s.sticker_id is not null then 'sticker' when s.media <> '{}' then (select case when x.name <> '' then 'file' when x.mime like 'audio/%' then 'voice' when cardinality(s.media) > 1 then 'photos' else 'photo' end from squad_media x where x.id = s.media[1]) end as what
       from squad_room_say s join squad_account a on a.id = s.account_id and not a.banned where s.room_id = g.id and not s.gone and s.did is null and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id) order by s.id desc limit 1) l on true
     where g.kind = 'news'`, [me.id]);
  return { fresh: Number(r?.fresh ?? 0), muted: Boolean(r?.muted), last: r?.at ? { at: new Date(r.at).toISOString(), mine: r.mine, name: r.name, body: r.body, ...(r.what && { what: r.what }) } : null };
}
/** Brent letting everybody write in it, or keeping it to himself again. */
export const openNews = async (sql: Sql, me: Account, on: boolean) => { const s = me.owner ? await newsSeat(sql, me) : null; return s ? (await sql.query("update squad_room set open = $2 where id = $1 returning 1", [s.room, on])).length > 0 : false; };

// ---- inside one ----
async function whatTheyMissed(sql: Sql, me: Account, s: Seat): Promise<Missed> {
  const since = Math.max(Number(s.seen), Number(s.since));
  const rows = await sql.query<{ id: string; call: boolean }>(`select s.id::text, coalesce(r.account_id = $1, false) or s.body ~* $4 as call from squad_room_say s join squad_account a on a.id = s.account_id left join squad_room_say r on r.id = s.reply_to
    where s.room_id = $2 and s.id > $3::bigint and s.account_id <> $1 and not s.gone and s.did is null and not a.banned and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id) order by s.id desc limit 3000`, [me.id, s.room, since, CALLS(me.username)]);
  return { since, n: rows.length, calls: rows.filter((r) => r.call).map((r) => Number(r.id)).reverse().slice(-20), loved: [] };
}
const CALLS = (u: string) => `(^|[^a-z0-9@._-])@${u}($|[^a-z0-9_])`;
/** The same as listening at the campfire, for one group. Null if it isn't theirs to open. */
export async function openRoom(sql: Sql, me: Account, room: string, { after = null, before = null, around = null, open = false, writing = false }: { after?: number | null; before?: number | null; around?: number | null; open?: boolean; writing?: boolean } = {}): Promise<RoomFire | null> {
  const s = await seatIn(sql, me, room);
  if (!s) return null;
  const missed = open && before === null && around === null ? await whatTheyMissed(sql, me, s) : undefined;
  const at = [me.id, s.room, s.since];
  const rows = around !== null ? await sql.query<Row>(`${SELECT} and s.id between $4::bigint - 200 and $4::bigint + 200 order by abs(s.id - $4::bigint) limit 50`, [...at, around])
    : after !== null ? await sql.query<Row>(`${SELECT} and s.rev > $4::bigint - 12 order by s.rev desc limit 150`, [...at, after])
    : await sql.query<Row>(`${SELECT} and ($4::bigint is null or s.id < $4::bigint) order by s.id desc limit 50`, [...at, before]);
  const now = before === null && around === null;
  const newest = now ? Math.max(0, ...rows.map((r) => Number(r.id))) : 0;
  if (before === null) await sql.query("update squad_room_seat set open_at = now(), seen = greatest(seen, $3::bigint), writing_at = case when $4 then now() end where room_id = $1 and account_id = $2", [s.room, me.id, newest, writing]);
  // Who's reading the updates is nobody's business, so it's never sent.
  const people = s.news ? [] : await mates(sql, me, s.room);
  const typing = now && !s.news ? new Set((await sql.query<{ u: string }>(`select a.username as u from squad_room_seat t join squad_account a on a.id = t.account_id where t.room_id = $1 and t.account_id <> $2 and t.out_at is null and t.writing_at > now() - interval '${WRITING_S} seconds' and ${GROWN("a")} limit 4`, [s.room, me.id])).map((r) => r.u)) : new Set<string>();
  const all = rows.map(said).sort((a, b) => a.id - b.id);
  const others = people.filter((p) => !p.you);
  const room2: RoomInfo = { id: s.news ? NEWS : s.room, name: s.news ? "" : s.name, back: s.back, mine: s.mine, next: s.news ? null : await nextPlan(sql, me, { room: s.room, since: s.since }), ...(s.news && { kind: "news" as const, open: s.open }), may: maySay(me, s), muted: s.muted, keeper: s.keeper, people };
  return { back: s.mine ?? s.back, auto: false, pinned: null, said: all, rev: Math.max(after ?? 0, ...rows.map((r) => Number(r.rev))), here: { n: people.length, faces: others.slice(0, 8) }, folk: await folkOn(sql, all), writing: others.filter((p) => typing.has(p.u)), ...(missed && { missed }), room: room2 };
}
export async function roomFans(sql: Sql, me: Account, room: string, id: number): Promise<Nod[]> {
  const s = await seatIn(sql, me, room);
  if (!s) return [];
  return (await sql.query<Who & { mark: string; me: boolean; owner: boolean; roles: unknown }>(
    `select k.mark, k.account_id = $1 as me, a.is_owner as owner, ${WHO}, ${WORN} as roles from squad_room_mark k join squad_room_say s on s.id = k.say_id join squad_account a on a.id = k.account_id
     where s.room_id = $2 and s.id > $3::bigint and s.id = $4 and not s.gone and not a.banned order by k.at desc limit 300`, [me.id, s.room, s.since, id]))
    .filter((r) => markAt(r.mark)).map((r): Nod => ({ ...someone(r), mark: r.mark, ink: readLook(r.page).ink, ...(r.me && { me: true }), ...(r.owner && { owner: true }), ...(readWorn(r.roles)[0] && { role: readWorn(r.roles)[0] }) }));
}
export async function roomThread(sql: Sql, me: Account, room: string, id: number): Promise<{ said: Said[]; folk: Record<string, Someone> }> {
  const s = await seatIn(sql, me, room);
  const top = s ? Number((await sql.query<{ id: string }>("with recursive up as (select id, reply_to, 0 as n from squad_room_say where id = $1 and room_id = $2 and id > $3::bigint union all select p.id, p.reply_to, up.n + 1 from squad_room_say p join up on p.id = up.reply_to and p.id > $3::bigint where up.n < 40) select id::text from up order by n desc limit 1", [id, s.room, s.since]))[0]?.id ?? 0) : 0;
  if (!s || !top) return { said: [], folk: {} };
  const all = (await sql.query<Row>(`with recursive down as (select id, 0 as n from squad_room_say where id = $4::bigint union all select c.id, down.n + 1 from squad_room_say c join down on c.reply_to = down.id where down.n < 40) ${SELECT} and s.id in (select id from down) order by s.id limit 200`, [me.id, s.room, s.since, top])).map(said);
  return { said: all, folk: await folkOn(sql, all) };
}
export async function roomShared(sql: Sql, me: Account, room: string, before: number | null): Promise<Said[]> {
  const s = await seatIn(sql, me, room);
  return s ? (await sql.query<Row>(`${SELECT} and s.media <> '{}' and not s.gone and ($4::bigint is null or s.id < $4::bigint) and exists (select 1 from squad_media x where x.id = any(s.media) and (x.mime like 'image/%' or x.mime like 'video/%' or x.name <> '')) order by s.id desc limit 60`, [me.id, s.room, s.since, before])).map(said) : [];
}
export async function roomSearch(sql: Sql, me: Account, room: string, words: string): Promise<Said[]> {
  const q = words.replace(/[%_\\]/g, "").trim().slice(0, 60);
  const s = q ? await seatIn(sql, me, room) : null;
  return s ? (await sql.query<Row>(`${SELECT} and not s.gone and s.did is null and (s.body ilike '%' || $4 || '%' or a.profile ->> 'callName' ilike $4 || '%' or a.username ilike $4 || '%' or s.poll ->> 'question' ilike '%' || $4 || '%') order by s.id desc limit 40`, [me.id, s.room, s.since, q])).map(said) : [];
}

// ---- saying things ----
export type Sent = { ok: true; id: number; again?: boolean } | { ok: false; error: string };
/** Whether they can talk in it right now. */
async function mayTalk(sql: Sql, me: Account, room: string): Promise<Seat | string> {
  if (room !== NEWS && !me.settings.pms) return "off";
  const s = await seatIn(sql, me, room);
  return !s ? "nobody" : maySay(me, s) ? s : "quiet";
}
const mayChange = async (sql: Sql, me: Account, room: string): Promise<Seat | string> => (room === NEWS ? "nobody" : mayTalk(sql, me, room));
export async function sayIn(sql: Sql, me: Account, room: string, raw: unknown, to: unknown, nonce: string | null, more: { media?: unknown; sticker?: string | null; gif?: unknown } = {}): Promise<Sent> {
  const s = await mayTalk(sql, me, room);
  if (typeof s === "string") return { ok: false, error: s };
  const body = readFire(raw, s.news && me.owner ? MOST_NEWS : undefined);
  const media = await theirsOf(sql, me, readPack(more.media ?? []), true);
  const sticker = !media.length && more.sticker ? ((await sql.query<{ id: string }>("update squad_sticker set used = used + 1 where id = $1 and not gone returning id", [more.sticker]))[0]?.id ?? null) : null;
  const gif = media.length || sticker ? null : readGif(more.gif);
  if (!body && !(typeof raw === "string" && !raw.trim() && (media.length || sticker || gif))) return { ok: false, error: "text" };
  if (!(await allow(sql, `room:${me.id}`, 30, 1)) || !(await allow(sql, `room-day:${me.id}`, 1500, 1440))) return { ok: false, error: "slow down" };
  const re = typeof to === "number" && Number.isSafeInteger(to) ? (await sql.query<{ id: string }>("select id::text from squad_room_say where id = $1 and room_id = $2 and id > $3::bigint and not gone and did is null", [to, s.room, s.since]))[0]?.id ?? null : null;
  const [row] = await sql.query<{ id: string }>("insert into squad_room_say (room_id, account_id, body, reply_to, media, sticker_id, gif, nonce, link) values ($1, $2, $3, $4, $5::uuid[], $6, $7::jsonb, $8, $9) on conflict (account_id, nonce) where nonce is not null do nothing returning id::text",
    [s.room, me.id, body, re, media, sticker, gif && JSON.stringify(gif), nonce, cardIn(body)?.key ?? null]);
  if (!row) return { ok: true, again: true, id: Number((await sql.query<{ id: string }>("select id::text from squad_room_say where account_id = $1 and nonce = $2", [me.id, nonce]))[0].id) };
  await sql.query("update squad_room_seat set writing_at = null, seen = greatest(seen, $3::bigint) where room_id = $1 and account_id = $2", [s.room, me.id, row.id]);
  return { ok: true, id: Number(row.id) };
}
/**
 * Rings everybody else's phone about one message, except anybody who's looking at it, has it muted, has messages off, or has blocked
 * whoever said it. Once, and then not again for a while unless they've caught up. Being called by name, or answered, comes round sooner.
 */
export async function ringRoom(sql: Sql, me: Account, room: string, id: number, send: typeof fetch = fetch, how: "room" | "plan" = "room"): Promise<number> {
  const got = await sql.query<{ id: string; settings: unknown; call: boolean }>(
    `with m as (select s.id, s.body, r.account_id as re from squad_room_say s left join squad_room_say r on r.id = s.reply_to where s.id = $3::bigint and s.room_id = $1),
       w as (select t.account_id, a.settings, coalesce(m.re = t.account_id, false) or m.body ~* ('(^|[^a-z0-9@._-])@' || a.username || '($|[^a-z0-9_])') as call from squad_room_seat t join squad_account a on a.id = t.account_id cross join m
         where t.room_id = $1 and t.account_id <> $2 and t.out_at is null and not t.muted and ${GROWN("a")} and ${PMS} and not exists (select 1 from squad_block b where (b.by_id = a.id and b.who_id = $2) or (b.by_id = $2 and b.who_id = a.id)))
     update squad_room_seat t set rung_at = now() from w where t.room_id = $1 and t.account_id = w.account_id and (t.open_at is null or t.open_at < now() - interval '12 seconds')
       and (t.rung_at is null or t.rung_at < now() - case when w.call then interval '1 minute' else interval '20 minutes' end or t.seen >= coalesce((select max(l.id) from squad_room_say l where l.room_id = $1 and l.account_id <> t.account_id and l.did is null and l.id < $3::bigint), 0))
     returning t.account_id::text as id, w.settings, w.call`, [room, me.id, id]);
  await Promise.all(got.map((g) => tell(sql, g.id, { title: "Moon Squad", body: ringWords(me.profile.callName, readSettings(g.settings).lang, g.call ? "called" : how), url: "/#letters" }, send).catch(() => 0)));
  return got.length;
}
/** Every phone that's asked for alerts, about something new in the updates chat. Only Brent, only when he asks for it, and three times a day at most. */
export async function ringNews(sql: Sql, me: Account, send: typeof fetch = fetch): Promise<number> {
  if (!me.owner || !(await allow(sql, "ring-news", 3, 1440))) return 0;
  const quiet = new Set((await sql.query<{ id: string }>("select t.account_id::text as id from squad_room_seat t join squad_room g on g.id = t.room_id where g.kind = 'news' and t.muted")).map((r) => r.id));
  return everyPhone(sql, me.id, (lang) => ({ title: "Moon Squad", body: ringWords(me.profile.callName, lang, "news"), url: "/#updates" }), send, quiet);
}
/** A line in the group about something that's just happened to it. */
const note = (sql: Sql, me: Account, room: string, did: { k: Did["k"]; ids?: string[]; what?: string; at?: string; say?: number }) => sql.query("insert into squad_room_say (room_id, account_id, did) values ($1, $2, $3::jsonb)", [room, me.id, JSON.stringify(did)]);
export async function pollIn(sql: Sql, me: Account, room: string, raw: Record<string, unknown>): Promise<Sent> {
  const s = await mayTalk(sql, me, room);
  if (typeof s === "string") return { ok: false, error: s };
  const p = readPoll(raw);
  if (!p) return { ok: false, error: "poll" };
  if (!(await allow(sql, `poll:${me.id}`, 10, 1440))) return { ok: false, error: "slow down" };
  const poll = { question: p.question, options: p.options, many: p.many, secret: p.secret, ends: new Date(Date.now() + p.minutes * 60_000).toISOString() };
  return { ok: true, id: Number((await sql.query<{ id: string }>("insert into squad_room_say (room_id, account_id, poll) values ($1, $2, $3::jsonb) returning id::text", [s.room, me.id, JSON.stringify(poll)]))[0].id) };
}
/** Something to do and when, for everybody in a group. There are none in the updates chat: the calendar's for that. */
export async function planIn(sql: Sql, me: Account, room: string, raw: Record<string, unknown>): Promise<Sent> {
  const s = await mayChange(sql, me, room);
  if (typeof s === "string") return { ok: false, error: s };
  const p = readPlan(raw);
  return p ? makePlan(sql, me, { room: s.room }, p) : { ok: false, error: "plan" };
}
export async function answerIn(sql: Sql, me: Account, room: string, id: number, pick: unknown): Promise<boolean> {
  if (!isAnswer(pick) || !me.settings.pms || !(await theirs(sql, me, room, id)) || !(await answerPlan(sql, me, "say_id", id, pick))) return false;
  await stir(sql, id);
  return true;
}
/** Whoever made it giving it another name or time, or calling it off when there's no `raw`. It leaves a line, and everybody who was coming hears about it. */
export async function changePlanIn(sql: Sql, me: Account, room: string, id: number, raw: Record<string, unknown> | null, send: typeof fetch = fetch): Promise<"ok" | "plan" | "nobody"> {
  const s = await mayChange(sql, me, room);
  if (typeof s === "string" || !(await theirs(sql, me, room, id, "and s.account_id = $4", [me.id]))) return "nobody";
  const p = raw && readPlan(raw);
  if (raw && !p) return "plan";
  const r = p ? await movePlan(sql, "say_id", id, p) : await callOff(sql, "say_id", id);
  if (!r) return "nobody";
  if (p) await sql.query("update squad_room_say set was = case when body <> $2 then coalesce(was, body) else was end, body = $2 where id = $1", [id, p.what]);
  await stir(sql, id);
  if (r === true || r.moved) {
    await note(sql, me, s.room, p ? { k: "moved", at: new Date(p.at).toISOString(), say: id } : { k: "off", say: id });
    if (await allow(sql, `plan-ring:${me.id}`, 10, 60)) await ringChange(sql, me, "say_id", id, p ? "moved" : "off", send);
  }
  return "ok";
}
const stir = (sql: Sql, id: number) => sql.query("update squad_room_say set rev = nextval('squad_room_rev') where id = $1", [id]);
/** One they can see that's still up. */
const theirs = async (sql: Sql, me: Account, room: string, id: number, more = "", with2: unknown[] = []) => { const s = await seatIn(sql, me, room); return s ? (await sql.query<{ poll: { options: string[]; many: boolean } | null }>(`select s.poll from squad_room_say s where s.id = $1 and s.room_id = $2 and s.id > $3::bigint and not s.gone and s.did is null ${more}`, [id, s.room, s.since, ...with2]))[0] ?? null : null; };
export async function voteIn(sql: Sql, me: Account, room: string, id: number, pick: unknown): Promise<boolean> {
  const m = await theirs(sql, me, room, id, "and s.poll is not null and (s.poll ->> 'ends')::timestamptz > now()");
  if (!m?.poll || typeof pick !== "number" || !Number.isInteger(pick) || pick < 0 || pick >= m.poll.options.length) return false;
  if (!(await sql.query("delete from squad_room_vote where say_id = $1 and account_id = $2 and pick = $3 returning pick", [id, me.id, pick])).length) {
    if (!m.poll.many) await sql.query("delete from squad_room_vote where say_id = $1 and account_id = $2", [id, me.id]);
    await sql.query("insert into squad_room_vote (say_id, account_id, pick) values ($1, $2, $3) on conflict do nothing", [id, me.id, pick]);
  }
  await stir(sql, id);
  return true;
}
export const endPollIn = async (sql: Sql, me: Account, id: number) => (await sql.query("update squad_room_say set poll = poll || jsonb_build_object('ends', to_char(now() at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"')), rev = nextval('squad_room_rev') where id = $1 and account_id = $2 and poll is not null and (poll ->> 'ends')::timestamptz > now() returning id", [id, me.id])).length > 0;
export async function markIn(sql: Sql, me: Account, room: string, id: number, m: Mark, on: boolean, big = false): Promise<boolean> {
  if (!markAt(m) || !(await theirs(sql, me, room, id))) return false;
  if (!on) { if ((await sql.query("delete from squad_room_mark where say_id = $1 and account_id = $2 and mark = $3 returning say_id", [id, me.id, m])).length) await stir(sql, id); return true; }
  const has = await sql.query<{ mark: string; mine: boolean }>("select mark, bool_or(account_id = $2) as mine from squad_room_mark where say_id = $1 group by mark", [id, me.id]);
  if (has.some((h) => h.mark === m && h.mine)) { if (big) { await sql.query("update squad_room_mark set big = now() where say_id = $1 and account_id = $2 and mark = $3", [id, me.id, m]); await stir(sql, id); } return true; }
  if (!has.some((h) => h.mark === m) && (has.length >= MOST_KINDS || (m.startsWith("c:") && !mayUse(m, (await readPurse(sql, me)).bag.critters, me.owner)))) return false;
  if (has.filter((h) => h.mine).length >= MOST_EACH) return false;
  await sql.query("insert into squad_room_mark (say_id, account_id, mark, big) values ($1, $2, $3, case when $4 then now() end) on conflict do nothing", [id, me.id, m, big]);
  await stir(sql, id);
  return true;
}
/** Only ever their own, except in the updates chat, which Brent looks after. What it says is kept for thirty days in case it's reported, and nobody can read it. */
export const dropIn = async (sql: Sql, me: Account, id: number) => (await sql.query("update squad_room_say s set gone = true, gone_at = now(), rev = nextval('squad_room_rev') where s.id = $1 and (s.account_id = $2 or ($3 and exists (select 1 from squad_room g where g.id = s.room_id and g.kind = 'news'))) and not s.gone and s.did is null returning s.id", [id, me.id, me.owner])).length > 0;
export async function amendIn(sql: Sql, me: Account, room: string, id: number, raw: unknown): Promise<boolean> {
  const body = readFire(raw, room === NEWS && me.owner ? MOST_NEWS : undefined);
  // An update can be put right for a day. Anything else, for an hour.
  return Boolean(body) && Boolean(await theirs(sql, me, room, id)) && (await sql.query("update squad_room_say set was = coalesce(was, body), body = $3, link = $4, edited = true, rev = nextval('squad_room_rev') where id = $1 and account_id = $2 and not gone and did is null and not exists (select 1 from squad_plan p where p.say_id = squad_room_say.id) and at > now() - $5::interval returning id", [id, me.id, body, cardIn(body)?.key ?? null, room === NEWS && me.owner ? "1 day" : "1 hour"])).length > 0;
}

// ---- who's in it ----
type Coming = { id: string; u: string; settings: unknown };
/**
 * Of the people picked, the ones who can come in: friends of whoever's asking, through the age check, with messages on, and with nobody
 * in there they've shut out or been shut out by. Why somebody can't is never said.
 */
async function comers(sql: Sql, me: Account, names: unknown, already: string[]): Promise<{ yes: Coming[]; no: string[] }> {
  const want = [...new Set((Array.isArray(names) ? names : []).filter((n): n is string => typeof n === "string" && /^[a-z0-9_]{3,20}$/.test(n)))].slice(0, MOST_IN);
  const ok = want.length ? await sql.query<Coming>(`select a.id::text, a.username as u, a.settings from squad_account a where a.username = any($2::text[]) and a.id <> $1 and a.met_at is not null and ${GROWN("a")} and ${PMS} and ${FRIENDS}`, [me.id, want]) : [];
  const all = [...already, me.id, ...ok.map((o) => o.id)];
  const shut = ok.length ? await sql.query<{ a: string; b: string }>("select by_id::text as a, who_id::text as b from squad_block where by_id = any($1::uuid[]) and who_id = any($1::uuid[])", [all]) : [];
  const inside = new Set([...already, me.id]);
  const yes: Coming[] = [];
  for (const u of want) {
    const c = ok.find((o) => o.u === u);
    if (!c || inside.has(c.id) || shut.some((s) => (s.a === c.id && inside.has(s.b)) || (s.b === c.id && inside.has(s.a)))) continue;
    inside.add(c.id);
    yes.push(c);
  }
  return { yes, no: want.filter((u) => !yes.some((y) => y.u === u)) };
}
const welcome = (sql: Sql, me: Account, who: Coming[], send: typeof fetch) => Promise.all(who.map(async (w) => ((await allow(sql, `room-in:${w.id}`, 5, 1440)) ? tell(sql, w.id, { title: "Moon Squad", body: ringWords(me.profile.callName, readSettings(w.settings).lang, "in"), url: "/#letters" }, send).catch(() => 0) : 0)));
export type Made = { ok: true; id: string; /** Anybody who couldn't come. */ no: string[] } | { ok: false; error: string; no?: string[] };
export async function makeRoom(sql: Sql, me: Account, raw: { name?: unknown; who?: unknown }, send: typeof fetch = fetch): Promise<Made> {
  const gate = await gateOf(sql, me);
  if (gate !== "in") return { ok: false, error: "age" };
  if (!me.settings.pms) return { ok: false, error: "off" };
  const { yes, no } = await comers(sql, me, raw.who, []);
  if (yes.length < 2) return { ok: false, error: "few", no };
  if (Number((await sql.query<{ n: number }>("select count(*)::int as n from squad_room_seat where account_id = $1 and out_at is null", [me.id]))[0].n) >= MOST_ROOMS) return { ok: false, error: "enough" };
  if (!(await allow(sql, `room-make:${me.id}`, 10, 1440))) return { ok: false, error: "slow down" };
  const [{ id }] = await sql.query<{ id: string }>("insert into squad_room (name, by_id) values ($1, $2) returning id::text", [tidy(raw.name, MOST_NAME), me.id]);
  await sql.query("insert into squad_room_seat (room_id, account_id, keeper) select $1, x, x = $2 from unnest($3::uuid[]) x", [id, me.id, [me.id, ...yes.map((y) => y.id)]]);
  await note(sql, me, id, { k: "made" });
  await welcome(sql, me, yes, send);
  return { ok: true, id, no };
}
/** Anybody in it can bring a friend. They start from now: what was said before isn't theirs to read. */
export async function addTo(sql: Sql, me: Account, room: string, names: unknown, send: typeof fetch = fetch): Promise<Made> {
  const s = await mayChange(sql, me, room);
  if (typeof s === "string") return { ok: false, error: s };
  const had = (await sql.query<{ id: string }>("select account_id::text as id from squad_room_seat where room_id = $1 and out_at is null", [s.room])).map((r) => r.id);
  const { yes, no } = await comers(sql, me, names, had);
  if (had.length + yes.length > MOST_IN) return { ok: false, error: "full" };
  if (!(await allow(sql, `room-add:${me.id}`, 60, 1440))) return { ok: false, error: "slow down" };
  const got = yes.length ? (await sql.query<{ id: string }>(
    `insert into squad_room_seat as t (room_id, account_id, since, seen) select $1, x, m.top, m.top from unnest($2::uuid[]) x cross join (select coalesce(max(id), 0) as top from squad_room_say where room_id = $1) m
     on conflict (room_id, account_id) do update set out_at = null, put_out = false, keeper = false, muted = false, in_at = now(), since = excluded.since, seen = excluded.seen, open_at = null, rung_at = null
       where t.out_at is not null and case when t.put_out then $3::boolean else t.out_at < now() - interval '${REST_IN} days' end returning t.account_id::text as id`, [s.room, yes.map((y) => y.id), s.keeper])).map((r) => r.id) : [];
  const came = yes.filter((y) => got.includes(y.id));
  const missed = [...no, ...yes.filter((y) => !got.includes(y.id)).map((y) => y.u)];
  if (!came.length) return { ok: false, error: "none", no: missed };
  await note(sql, me, s.room, { k: "in", ids: came.map((c) => c.id) });
  await welcome(sql, me, came, send);
  return { ok: true, id: s.room, no: missed };
}
export async function leaveRoom(sql: Sql, me: Account, room: string): Promise<boolean> {
  const s = await groupIn(sql, me, room);
  if (!s) return false;
  await note(sql, me, s.room, { k: "left" });
  return (await sql.query("update squad_room_seat set out_at = now(), keeper = false, writing_at = null where room_id = $1 and account_id = $2 and out_at is null returning 1", [s.room, me.id])).length > 0;
}
/** Only whoever looks after it can, and never themselves. */
export async function takeOut(sql: Sql, me: Account, room: string, username: string): Promise<boolean> {
  const s = await groupIn(sql, me, room);
  if (!s?.keeper || username === me.username) return false;
  const [r] = await sql.query<{ id: string }>("update squad_room_seat t set out_at = now(), put_out = true, keeper = false, writing_at = null from squad_account a where a.username = $2 and t.room_id = $1 and t.account_id = a.id and t.out_at is null returning t.account_id::text as id", [s.room, username]);
  if (r) await note(sql, me, s.room, { k: "out", ids: [r.id] });
  return Boolean(r);
}
export async function nameRoom(sql: Sql, me: Account, room: string, raw: unknown): Promise<boolean> {
  const s = await mayChange(sql, me, room);
  const name = tidy(raw, MOST_NAME);
  if (typeof s === "string" || name === s.name) return typeof s !== "string";
  await sql.query("update squad_room set name = $2 where id = $1", [s.room, name]);
  await note(sql, me, s.room, { k: "name", what: name });
  return true;
}
/**
 * What's behind it. `alone` is for them and nobody else, and can be anything that's theirs to hang. Everybody's is one of the free ones or a
 * picture; anybody in a group can change that, and only Brent can in the updates chat. Hanging one for everybody takes down their own.
 */
export async function backRoom(sql: Sql, me: Account, room: string, v: unknown, alone = false): Promise<boolean> {
  const s = await seatIn(sql, me, room);
  const back = v === null ? null : readBackdrop(v);
  if (!s || (v !== null && !back)) return false;
  if (back?.photo && ![s.back?.photo, s.mine?.photo].includes(back.photo) && !(await theirsOf(sql, me, [back.photo], true)).length) return false;
  if (alone) {
    if (back && !mayHang(back, (await readPurse(sql, me)).stats)) return false;
    await sql.query("update squad_room_seat set back = $3::jsonb where room_id = $1 and account_id = $2", [s.room, me.id, back && JSON.stringify(back)]);
    return true;
  }
  if (!roomBack(back) || (s.news ? !me.owner : !me.settings.pms)) return false;
  // Somebody else's private picture of this chat can't be turned into everybody's.
  if (back?.photo && back.photo !== s.back?.photo && !(await theirsOf(sql, me, [back.photo], true)).length) return false;
  await sql.query("update squad_room set back = $2::jsonb where id = $1", [s.room, back && JSON.stringify(back)]);
  await sql.query("update squad_room_seat set back = null where room_id = $1 and account_id = $2 and back is not null", [s.room, me.id]);
  // Trying a few on one after another is one change, not six.
  const [last] = await sql.query<{ same: boolean }>("select s.account_id = $2 and s.did ->> 'k' = 'back' and s.at > now() - interval '10 minutes' as same from squad_room_say s where s.room_id = $1 order by s.id desc limit 1", [s.room, me.id]);
  if (!s.news && !last?.same) await note(sql, me, s.room, { k: "back" });
  return true;
}
export async function muteRoom(sql: Sql, me: Account, room: string, on: boolean): Promise<boolean> {
  const id = room === NEWS ? (await newsSeat(sql, me))?.room : room;
  return Boolean(id) && (await sql.query("update squad_room_seat set muted = $3 where room_id = $1 and account_id = $2 and out_at is null returning 1", [id, me.id, on])).length > 0;
}
/** What they tick is copied out for Brent with who said it, even if it's been taken down since. He never sees the rest of the group. */
export async function reportIn(sql: Sql, me: Account, room: string, username: string, why: unknown, words: unknown, ids: unknown, send: typeof fetch = fetch): Promise<"ok" | "nobody" | "check" | "slow down"> {
  const s = await seatIn(sql, me, room);
  const want = (Array.isArray(ids) ? ids : []).filter((n): n is number => typeof n === "number" && Number.isSafeInteger(n)).slice(0, 50);
  const [about] = s ? await sql.query<{ id: string }>("select a.id::text from squad_account a join squad_room_seat t on t.account_id = a.id and t.room_id = $1 where a.username = $2 and a.id <> $3", [s.room, username, me.id]) : [];
  if (!s || !about) return "nobody";
  const picked = (await sql.query<{ by: string; body: string; was: string | null; pics: Picked["pics"] | null; gif: unknown; at: string; gone: boolean; poll: { question: string } | null }>(
    `select a.username as by, s.body, s.was, s.gif, s.poll, case when s.media <> '{}' then ${PACK_JSON("s.media")} end as pics, s.at::text as at, s.gone from squad_room_say s join squad_account a on a.id = s.account_id where s.room_id = $1 and s.id > $2::bigint and s.id = any($3::bigint[]) and s.did is null order by s.id`, [s.room, s.since, want]))
    .map((p): Picked => ({ by: p.by, body: p.body || p.poll?.question || "", ...(p.was && p.was !== p.body && { was: p.was }), extra: null, ...(p.pics?.length ? { pics: p.pics } : {}), ...(readGif(p.gif) ? { gif: readGif(p.gif)! } : {}), at: new Date(p.at).toISOString(), gone: p.gone }));
  return fileReport(sql, me, about.id, why, words, picked, s.name || "A group", send);
}
/** Whatever's been taken down goes for good after a while, and so does a group with nobody left in it. Private messages are done with it. */
export async function tidyChats(sql: Sql) {
  await tidyLetters(sql);
  await sql.query(`update squad_room_say set body = '', media = '{}', gif = null, poll = null, sticker_id = null, link = null, was = null where gone and coalesce(gone_at, at) < now() - interval '${KEPT_DAYS} days' and (body <> '' or media <> '{}' or gif is not null or poll is not null)`);
  await sql.query(`update squad_room_say set was = null where was is not null and at < now() - interval '${KEPT_DAYS} days'`);
  await sql.query(`delete from squad_room g where g.kind = '' and g.at < now() - interval '1 day' and not exists (select 1 from squad_room_seat t where t.room_id = g.id and (t.out_at is null or t.out_at > now() - interval '${KEPT_DAYS} days'))`);
  await letGo(sql);
}
