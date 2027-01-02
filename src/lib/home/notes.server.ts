import type { Sql } from "@/lib/db";
import { allow, faceFor, memberCalled, visit, type Account } from "./accounts.server";
import { forBoth, mayHang, readBackdrop } from "./backdrop";
import { dayOf, type Arcade } from "./bag";
import { HERE } from "./dash";
import type { Mate } from "./friends";
import { readPack, type Media } from "./fire";
import { readGif, type Gif } from "./gifs";
import { PACK_JSON, theirsOf } from "./media.server";
import { ageOn, GIFTS_A_DAY, FIX_MINUTES, GROWN, isGame, isWhy, KEPT_DAYS, PAGE, readLetter, ringWords, type Box, type Chat, type Extra, type Gate, type Gift, type Letter, type Ring, type Sort, type Thread, type Way } from "./notes";
import { markAt, mayUse } from "./marks";
import { isAnswer, readKept, readPlan } from "./plans";
import { answerPlan, callOff, makePlan, movePlan, nextPlan, PLAN_JSON, ringChange } from "./plans.server";
import { doIt, EVER, giveTo, handOver, readPurse, splashFor } from "./purse.server";
import { tell } from "./push.server";
import { ringBell } from "./romp.server";
import { readSettings } from "./settings";
import { readLook, readProfile, tidy } from "./shape";

/**
 * Private messages. Every one of these asks the same three things first, on the server and every time: have both of them passed the age
 * check, are they friends, and has neither shut the other out. Nothing in here is ever given to Tyrone, or to anybody but the two of them.
 */
type P = { id: string; u: string; profile: unknown; page: unknown; face: string | null; settings: unknown };
const WHO = "a.id, a.username as u, a.profile, a.page, a.settings, (select f.stamp from squad_face f where f.account_id = a.id) as face";
const mate = (r: P): Mate => { const look = readLook(r.page); return { u: r.u, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face), ink: look.ink }; };
const PAIR = "least(l.from_id, l.to_id) = least($1::uuid, $2::uuid) and greatest(l.from_id, l.to_id) = greatest($1::uuid, $2::uuid)";
const ON = `coalesce((a.settings ->> 'glow')::boolean, true) and exists (select 1 from squad_here h where h.account_id = a.id and h.at > now() - interval '${HERE} milliseconds')`;
/** SQL for how things stand between $1 and `a`. */
const WAY = `case when exists (select 1 from squad_block k where k.by_id = $1 and k.who_id = a.id) then 'barred'
  when exists (select 1 from squad_block k where k.by_id = a.id and k.who_id = $1) or not exists (select 1 from squad_friend f where f.since is not null and ((f.from_id = $1 and f.to_id = a.id) or (f.to_id = $1 and f.from_id = a.id))) then 'shut'
  when a.grown_at is null or a.grown_no is not null or not coalesce((a.settings ->> 'pms')::boolean, true) then 'wait' else 'ready' end`;

// ---- the age check ----
export async function gateOf(sql: Sql, me: Account): Promise<Gate> {
  const [r] = await sql.query<{ yes: boolean; no: boolean }>("select grown_at is not null as yes, grown_no is not null as no from squad_account where id = $1", [me.id]);
  return r?.no ? "no" : r?.yes ? "in" : "new";
}
/**
 * A full date of birth, looked at once and dropped. Only whether they passed is kept. A no is a no until Brent says otherwise, so
 * trying a different year straight after gets nobody in.
 */
export async function checkAge(sql: Sql, me: Account, y: unknown, m: unknown, d: unknown, now = Date.now()): Promise<Gate | "date" | "differs" | "slow down"> {
  const gate = await gateOf(sql, me);
  if (gate !== "new") return gate;
  if (!(await allow(sql, `age:${me.id}`, 8, 1440))) return "slow down";
  const age = ageOn(y, m, d, now);
  if (age === null) return "date";
  const b = me.profile.birth;
  const known = b.year && b.month && b.day ? ageOn(b.year, b.month, b.day, now) : null;
  // Young either way they've told it is young. That comes first, so a different year can't be tried until one fits.
  if (age < GROWN || (known !== null && known < GROWN)) {
    await sql.query("update squad_account set grown_no = now(), grown_at = null where id = $1", [me.id]);
    return "no";
  }
  if ((b.month && b.month !== m) || (b.day && b.day !== d) || (b.year && b.year !== y)) return "differs";
  await sql.query("update squad_account set grown_at = now() where id = $1 and grown_no is null", [me.id]);
  return gateOf(sql, me);
}

// ---- reading ----
type L = { plan?: unknown; id: string; from: string; body: string; pack: Media[] | null; gif: unknown; extra: unknown; mark_from: string | null; mark_to: string | null; big_from: string | null; big_to: string | null; edited: boolean; re: string | null; re_from: string; re_body: string; re_what: Sort | null; at: string; gone: boolean };
/** SQL for what a message was, when it had no words on it. */
const WHAT = (l: string) => `case when ${l}.gif is not null then 'gif' when ${l}.media <> '{}' then case when exists (select 1 from squad_media x where x.id = ${l}.media[1] and x.name <> '') then 'file' when cardinality(${l}.media) > 1 then 'photos' else 'photo' end when ${l}.extra is not null then 'play' end`;
const LETTER = `l.id::text, l.from_id::text as "from", case when l.gone_at is null then l.body else '' end as body, case when l.gone_at is null then l.extra end as extra, case when l.gone_at is null then ${PLAN_JSON("p.letter_id = l.id")} end as plan, case when l.gone_at is null and l.media <> '{}' then ${PACK_JSON("l.media")} end as pack, case when l.gone_at is null then l.gif end as gif, l.mark_from, l.mark_to, (extract(epoch from l.big_from) * 1000)::bigint::text as big_from, (extract(epoch from l.big_to) * 1000)::bigint::text as big_to, l.edited, l.at::text as at, l.gone_at is not null as gone,
  r.id::text as re, r.from_id::text as re_from, case when r.gone_at is null then left(r.body, 140) else '' end as re_body, case when r.gone_at is null then ${WHAT("r")} end as re_what`;
/** Where they come from. What somebody cleared isn't quoted back at them: $3 is where they cleared up to. */
const FROM = "squad_letter l left join squad_letter r on r.id = l.reply_to and r.id > $3::bigint";
const letter = (l: L, me: string): Letter => {
  const mine = l.from === me;
  const gif = readGif(l.gif);
  const [mark, theirs, big, boom] = mine ? [l.mark_from, l.mark_to, l.big_from, l.big_to] : [l.mark_to, l.mark_from, l.big_to, l.big_from];
  return { id: Number(l.id), mine, body: l.body, at: new Date(l.at).toISOString(), gone: l.gone, ...(l.extra ? { extra: l.extra as Extra } : {}), ...(l.plan ? { plan: readKept(l.plan) } : {}), ...(l.pack?.length ? { pack: l.pack } : {}), ...(gif ? { gif } : {}), ...(!l.gone && mark ? { mark, ...(big && { big: true as const }) } : {}), ...(!l.gone && theirs ? { theirs, ...(boom && { boom: Number(boom) }) } : {}),
    ...(!l.gone && l.re ? { re: { id: Number(l.re), mine: l.re_from === me, body: l.re_body, ...(l.re_what && !l.re_body && { what: l.re_what }) } } : {}), ...(l.edited && !l.gone ? { edited: true as const } : {}) };
};
/** SQL for whether one's something somebody said. A line about a new background, or a plan being moved, isn't. */
const COUNTS = (l: string) => `coalesce(${l}.extra ->> 'k', '') not in ('back', 'moved')`;
/** Everybody they could talk to: friends, and anybody they've talked to before. */
export async function box(sql: Sql, me: Account): Promise<Box> {
  const gate = await gateOf(sql, me);
  if (gate !== "in") return { gate, off: !me.settings.pms, chats: [] };
  const rows = await sql.query<P & { on: boolean; way: Way; fresh: number; muted: boolean | null; l_what: string | null } & { [K in keyof L as `l_${K}`]: L[K] | null }>(
    `with mine as (
       select case when f.from_id = $1 then f.to_id else f.from_id end as id from squad_friend f where f.since is not null and $1 in (f.from_id, f.to_id)
       union select l.to_id from squad_letter l where l.from_id = $1 union select l.from_id from squad_letter l where l.to_id = $1)
     select ${WHO}, ${ON} as on, ${WAY} as way, s.muted, l.*,
       (select count(*)::int from squad_letter n where n.to_id = $1 and n.from_id = a.id and n.id > greatest(coalesce(s.seen, 0), coalesce(s.cleared, 0)) and n.gone_at is null and ${COUNTS("n")}) as fresh
     from mine m join squad_account a on a.id = m.id left join squad_letter_seat s on s.account_id = $1 and s.other_id = a.id
       left join lateral (select l.id::text as l_id, l.from_id::text as l_from, case when l.gone_at is null then left(l.body, 90) else '' end as l_body, case when l.gone_at is null then l.extra end as l_extra, l.at::text as l_at, l.gone_at is not null as l_gone,
           case when l.gone_at is not null then null when l.gif is not null then 'gif' when l.media <> '{}' then case when exists (select 1 from squad_media x where x.id = l.media[1] and x.name <> '') then 'file' when cardinality(l.media) > 1 then 'photos' else 'photo' end end as l_what
         from squad_letter l where least(l.from_id, l.to_id) = least($1::uuid, a.id) and greatest(l.from_id, l.to_id) = greatest($1::uuid, a.id) and l.id > coalesce(s.cleared, 0) order by l.id desc limit 1) l on true
     where not a.banned and a.met_at is not null order by l.l_id::bigint desc nulls last, "on" desc, lower(a.profile ->> 'callName') limit 600`, [me.id]);
  return { gate, off: !me.settings.pms, chats: rows.filter((r) => r.l_id || r.way === "ready" || r.way === "wait").map((r): Chat => ({ ...mate(r), on: r.on && r.way !== "shut" && r.way !== "barred", way: r.way, fresh: r.way === "barred" ? 0 : Number(r.fresh), muted: Boolean(r.muted),
    last: r.l_id ? { at: new Date(r.l_at!).toISOString(), mine: r.l_from === me.id, body: r.l_body ?? "", ...(r.l_extra ? { extra: r.l_extra as Extra } : {}), gone: Boolean(r.l_gone), ...(r.l_what ? { what: r.l_what as "photo" } : {}) } : null })) };
}
/** For the badge. Nothing from somebody they've blocked, or before they've passed. */
export async function unread(sql: Sql, me: Account): Promise<number> {
  const [r] = await sql.query<{ n: number }>(
    `select count(*)::int as n from squad_letter l join squad_account a on a.id = l.from_id left join squad_letter_seat s on s.account_id = $1 and s.other_id = l.from_id
     where l.to_id = $1 and l.gone_at is null and l.id > greatest(coalesce(s.seen, 0), coalesce(s.cleared, 0)) and not coalesce(s.muted, false) and not a.banned and ${COUNTS("l")}
       and not exists (select 1 from squad_block k where k.by_id = $1 and k.who_id = l.from_id) and exists (select 1 from squad_account x where x.id = $1 and x.grown_at is not null and x.grown_no is null)`, [me.id]);
  return Number(r?.n ?? 0);
}
type Them = P & { on: boolean; way: Way; owner: boolean };
/** Who they're talking to, and whether they may. Null if they've never been friends and there's nothing between them. */
async function other(sql: Sql, me: Account, username: string): Promise<Them | null> {
  const [r] = await sql.query<Them & { any: boolean }>(
    `select ${WHO}, a.is_owner as owner, ${ON} as on, ${WAY} as way, exists (select 1 from squad_letter l where (l.from_id = $1 and l.to_id = a.id) or (l.to_id = $1 and l.from_id = a.id)) as any
     from squad_account a where a.username = $2 and a.id <> $1 and a.met_at is not null and not a.banned`, [me.id, username]);
  return r && (r.any || r.way === "ready" || r.way === "wait") ? r : null;
}
/** One conversation. `after` brings only what's changed; `before` goes further back. Looking at it is reading it. */
export async function thread(sql: Sql, me: Account, username: string, { after = -1, before = 0, writing = false } = {}): Promise<Thread | null> {
  if ((await gateOf(sql, me)) !== "in") return null;
  const a = await other(sql, me, username);
  if (!a) return null;
  // Which rev it's up to is read first: anything that lands while the rest is being fetched comes next time.
  const [top] = await sql.query<{ rev: string | null }>(`select max(l.rev)::text as rev from squad_letter l where ${PAIR}`, [me.id, a.id]);
  const [seat] = await sql.query<{ cleared: string; muted: boolean; back: unknown; shared: unknown }>(
    "insert into squad_letter_seat as s (account_id, other_id, open_at, writing_at) values ($1, $2, now(), case when $3 then now() end) on conflict (account_id, other_id) do update set open_at = now(), writing_at = case when $3 then now() end returning s.cleared::text, s.muted, s.back, (select w.back from squad_letter_look w where w.low_id = least($1::uuid, $2::uuid) and w.high_id = greatest($1::uuid, $2::uuid)) as shared", [me.id, a.id, writing]);
  const cleared = Number(seat.cleared);
  const rows = await sql.query<L>(
    after >= 0 ? `select ${LETTER} from ${FROM} where ${PAIR} and l.id > $3::bigint and l.rev > $4::bigint order by l.id desc limit 200`
      : `select ${LETTER} from ${FROM} where ${PAIR} and l.id > $3::bigint and ($4::bigint = 0 or l.id < $4::bigint) order by l.id desc limit ${PAGE + 1}`, [me.id, a.id, cleared, after >= 0 ? after : before]);
  const more = after < 0 && rows.length > PAGE;
  const all = (more ? rows.slice(0, PAGE) : rows).reverse();
  const [[theirs], [day], next] = await Promise.all([
    sql.query<{ seen: string; writing: boolean }>("select seen::text, coalesce(writing_at > now() - interval '7 seconds', false) as writing from squad_letter_seat where account_id = $1 and other_id = $2", [a.id, me.id]),
    sql.query<{ gifts: number; water: boolean; visit: boolean }>(
      `select count(*) filter (where l.extra ->> 'k' = 'gift')::int as gifts, coalesce(bool_or(l.extra ->> 'k' = 'water' and l.to_id = $2), false) as water,
         exists (select 1 from squad_visit v where v.guest_id = $1 and v.day = $3) as visit from squad_letter l where l.from_id = $1 and l.at > now() - interval '24 hours' and l.extra is not null`, [me.id, a.id, dayOf(Date.now())]),
    a.way === "ready" ? nextPlan(sql, me, { other: a.id, cleared }) : null,
  ]);
  if (!before) await sql.query("update squad_letter_seat set seen = greatest(seen, coalesce((select max(id) from squad_letter where from_id = $2 and to_id = $1), 0)) where account_id = $1 and other_id = $2", [me.id, a.id]);
  const open = a.way === "ready";
  return { who: { ...mate(a), on: a.on && (open || a.way === "wait"), owner: a.owner }, way: a.way, muted: seat.muted, back: a.way === "barred" ? null : readBackdrop(seat.shared), own: readBackdrop(seat.back), letters: all.map((l) => letter(l, me.id)), rev: Number(top?.rev ?? 0), more,
    read: open && readSettings(a.settings).receipts && me.settings.receipts ? Number(theirs?.seen ?? 0) : 0, writing: open && Boolean(theirs?.writing), did: [...(day.water ? ["water" as const] : []), ...(day.visit ? ["visit" as const] : [])], gifts: Math.max(0, GIFTS_A_DAY - Number(day.gifts)), next };
}

// ---- saying things ----
export type Sent = { ok: true; id: number } | { ok: false; error: string };
/** Whether they may talk to somebody right now, and who it is. */
async function open(sql: Sql, me: Account, username: string): Promise<{ to: Account; them: Them } | string> {
  if ((await gateOf(sql, me)) !== "in") return "age";
  if (!me.settings.pms) return "off";
  const them = await other(sql, me, username);
  if (!them) return "nobody";
  if (them.way !== "ready") return them.way;
  const to = await memberCalled(sql, username);
  return to ? { to, them } : "nobody";
}
/** Rings their phone, unless they're looking at it, have it muted, or it rang a moment ago. */
async function ring(sql: Sql, me: Account, to: Account, id: string, how: Ring, send: typeof fetch) {
  const got = await sql.query(
    `insert into squad_letter_seat as s (account_id, other_id, rung_at) values ($1, $2, now()) on conflict (account_id, other_id) do update set rung_at = now()
     where not s.muted and (s.open_at is null or s.open_at < now() - interval '12 seconds') and (s.rung_at is null or s.rung_at < now() - interval '2 minutes' or s.seen >= coalesce((select max(id) from squad_letter l where l.from_id = $2 and l.to_id = $1 and l.id < $3::bigint), 0)) returning 1`, [to.id, me.id, id]);
  if (got.length) await tell(sql, to.id, { title: "Moon Squad", body: ringWords(me.profile.callName, to.settings.lang, how), url: "/#letters" }, send).catch(() => 0);
}
async function put(sql: Sql, me: Account, to: Account, body: string, extra: Extra | null, nonce: string | null, send: typeof fetch, media: string[] = [], gif: unknown = null, re: string | null = null): Promise<number> {
  const [row] = await sql.query<{ id: string }>("insert into squad_letter (from_id, to_id, body, extra, nonce, media, gif, reply_to) values ($1, $2, $3, $4::jsonb, $5, $6::uuid[], $7::jsonb, $8) on conflict (from_id, nonce) where nonce is not null do nothing returning id::text", [me.id, to.id, body, extra && JSON.stringify(extra), nonce, media, gif ? JSON.stringify(gif) : null, re]);
  if (!row) return Number((await sql.query<{ id: string }>("select id::text from squad_letter where from_id = $1 and nonce = $2", [me.id, nonce]))[0].id);
  await sql.query("update squad_letter_seat set writing_at = null where account_id = $1 and other_id = $2", [me.id, to.id]);
  await ring(sql, me, to, row.id, !extra || extra.k === "back" || extra.k === "moved" ? "say" : extra.k, send);
  return Number(row.id);
}
export async function say(sql: Sql, me: Account, username: string, raw: unknown, nonce: string | null, send: typeof fetch = fetch, more: { media?: unknown; gif?: unknown; to?: unknown } = {}): Promise<Sent> {
  const o = await open(sql, me, username);
  if (typeof o === "string") return { ok: false, error: o };
  const body = readLetter(raw);
  const media = await theirsOf(sql, me, readPack(more.media ?? []), true);
  const gif = media.length ? null : readGif(more.gif);
  // Words that aren't allowed stop it, but no words at all is fine when there's something to look at.
  if (!body && !(typeof raw === "string" && !raw.trim() && (media.length || gif))) return { ok: false, error: "text" };
  if (!(await allow(sql, `letter:${me.id}`, 40, 1)) || !(await allow(sql, `letters:${me.id}`, 1500, 1440))) return { ok: false, error: "slow down" };
  // Only something between the two of them, that's still there.
  const re = typeof more.to === "number" && Number.isSafeInteger(more.to) ? (await sql.query<{ id: string }>(`select l.id::text from squad_letter l where ${PAIR} and l.id = $3 and l.gone_at is null and ${COUNTS("l")}`, [me.id, o.to.id, more.to]))[0]?.id ?? null : null;
  return { ok: true, id: await put(sql, me, o.to, body, null, nonce, send, media, gif, re) };
}
/** Something for the two of them to do, and when. */
export async function planWith(sql: Sql, me: Account, username: string, raw: Record<string, unknown>, send: typeof fetch = fetch): Promise<Sent> {
  const o = await open(sql, me, username);
  if (typeof o === "string") return { ok: false, error: o };
  const p = readPlan(raw);
  if (!p) return { ok: false, error: "plan" };
  const r = await makePlan(sql, me, { to: o.to.id }, p);
  if (r.ok) await ring(sql, me, o.to, String(r.id), "plan", send);
  return r;
}
/** Whether they're coming. Only the two of them can say, and only while they can still talk. */
export async function answerWith(sql: Sql, me: Account, id: number, pick: unknown): Promise<boolean> {
  if (!isAnswer(pick) || !me.settings.pms || !(await sql.query(`select 1 from squad_letter l where l.id = $1 and $2::uuid in (l.from_id, l.to_id) and l.gone_at is null and ${STILL}`, [id, me.id])).length) return false;
  return (await answerPlan(sql, me, "letter_id", id, pick)) && (await stir(sql, id));
}
const stir = async (sql: Sql, id: number) => (await sql.query("update squad_letter set rev = nextval('squad_letter_rev') where id = $1 returning id", [id])).length > 0;
/** Whoever made it giving it another name or time, or calling it off when there's no `raw`. It leaves a line, and the other one's phone hears about it. */
export async function changePlanWith(sql: Sql, me: Account, id: number, raw: Record<string, unknown> | null, send: typeof fetch = fetch): Promise<"ok" | "plan" | "nobody"> {
  const [l] = me.settings.pms ? await sql.query<{ to: string }>(`select l.to_id::text as "to" from squad_letter l where l.id = $1 and l.from_id = $2 and l.gone_at is null and ${STILL}`, [id, me.id]) : [];
  const p = raw && readPlan(raw);
  if (!l || (raw && !p)) return l ? "plan" : "nobody";
  const r = p ? await movePlan(sql, "letter_id", id, p) : await callOff(sql, "letter_id", id);
  if (!r) return "nobody";
  if (p) await sql.query("update squad_letter set was = case when body <> $2 then coalesce(was, body) else was end, body = $2 where id = $1", [id, p.what]);
  await stir(sql, id);
  if (r === true || r.moved) {
    await sql.query("insert into squad_letter (from_id, to_id, extra) values ($1, $2, $3::jsonb)", [me.id, l.to, JSON.stringify({ k: "moved", id, ...(p ? { at: new Date(p.at).toISOString() } : { off: true }) })]);
    if (await allow(sql, `plan-ring:${me.id}`, 10, 60)) await ringChange(sql, me, "letter_id", id, p ? "moved" : "off", send);
  }
  return "ok";
}
/** One of the game buttons. The thing itself happens first; the message only says it did. */
export async function playWith(sql: Sql, me: Account, username: string, b: { k?: unknown; what?: unknown; id?: unknown; game?: unknown }, send: typeof fetch = fetch): Promise<Sent> {
  const o = await open(sql, me, username);
  if (typeof o === "string") return { ok: false, error: o };
  if (!(await allow(sql, `letter:${me.id}`, 40, 1))) return { ok: false, error: "slow down" };
  const { to } = o, done = async (extra: Extra) => ({ ok: true as const, id: await put(sql, me, to, "", extra, null, send) });
  if (b.k === "water") {
    const r = await splashFor(sql, me, username);
    return r.ok ? done({ k: "water" }) : { ok: false, error: r.error };
  }
  if (b.k === "visit") {
    const r = await visit(sql, me, username, dayOf(Date.now()));
    if (r !== "ok") return { ok: false, error: r };
    // The bell for a visit is its own; the message doesn't ring on top of it.
    await doIt(sql, me, { do: "visit" });
    await ringBell(sql, me, username, send).catch(() => 0);
    const [row] = await sql.query<{ id: string }>("insert into squad_letter (from_id, to_id, extra) values ($1, $2, '{\"k\":\"visit\"}') returning id::text", [me.id, to.id]);
    return { ok: true, id: Number(row.id) };
  }
  if (b.k === "gift" && (b.what === "seed" || b.what === "fruit" || b.what === "flower") && typeof b.id === "string") {
    const what: Gift = b.what, id = b.id.slice(0, 40);
    const [n] = await sql.query<{ n: number }>("select count(*)::int as n from squad_letter where from_id = $1 and extra ->> 'k' = 'gift' and at > now() - interval '24 hours'", [me.id]);
    if (Number(n.n) >= GIFTS_A_DAY || !(await allow(sql, `gift:${me.id}`, GIFTS_A_DAY * 3, 1440))) return { ok: false, error: "enough" };
    const r = what === "flower" ? await giveTo(sql, me, username, id) : await handOver(sql, me, to, what, id);
    return r.ok ? done({ k: "gift", what, id }) : { ok: false, error: r.error };
  }
  if (b.k === "dare" && isGame(b.game)) {
    const game = b.game;
    const [best] = await sql.query<{ mine: number | null; theirs: number | null; open: boolean }>(
      `select (select score from squad_score where game = $1 and day = $4 and account_id = $2) as mine, (select score from squad_score where game = $1 and day = $5 and account_id = $3) as theirs,
         exists (select 1 from squad_letter l where l.from_id = $2 and l.to_id = $3 and l.gone_at is null and l.extra ->> 'k' = 'dare' and l.extra ->> 'game' = $1 and not l.extra ? 'won' and l.at > now() - interval '7 days') as open`, [game, me.id, to.id, EVER, dayOf(Date.now())]);
    if (!best.mine) return { ok: false, error: "unplayed" };
    if (best.open) return { ok: false, error: "waiting" };
    if (Number(best.theirs ?? 0) > Number(best.mine)) return { ok: false, error: "beaten" };
    return done({ k: "dare", game, score: Number(best.mine) });
  }
  return { ok: false, error: "nothing" };
}
/** They've just played. Anything a friend dared them to beat this week is settled, on both sides. */
export async function settleDares(sql: Sql, id: string, game: Arcade, score: number) {
  await sql.query("update squad_letter set extra = extra || jsonb_build_object('won', $3::int), rev = nextval('squad_letter_rev') where to_id = $1 and gone_at is null and extra ->> 'k' = 'dare' and extra ->> 'game' = $2 and not extra ? 'won' and (extra ->> 'score')::int < $3::int and at > now() - interval '7 days'", [id, game, score]);
}
/** Takes back one of theirs, for both of them. */
export const takeBack = async (sql: Sql, me: Account, id: number) => (await sql.query(`update squad_letter l set gone_at = now(), rev = nextval('squad_letter_rev') where l.id = $1 and l.from_id = $2 and l.gone_at is null and ${COUNTS("l")} returning l.id`, [id, me.id])).length > 0;
/** SQL for the two of them still being friends who can both talk. `l` is the message and $2 is whoever's asking. */
const STILL = `exists (select 1 from squad_friend f where f.since is not null and least(f.from_id, f.to_id) = least(l.from_id, l.to_id) and greatest(f.from_id, f.to_id) = greatest(l.from_id, l.to_id))
       and exists (select 1 from squad_account x where x.id = $2 and x.grown_at is not null and x.grown_no is null)`;
/** Puts right what they said, for an hour. What it said first is kept for thirty days, only ever for a report. */
export async function amendLetter(sql: Sql, me: Account, id: number, raw: unknown): Promise<boolean> {
  const body = readLetter(raw);
  return Boolean(body) && me.settings.pms && (await sql.query(`update squad_letter l set was = coalesce(l.was, l.body), body = $3, edited = true, rev = nextval('squad_letter_rev') where l.id = $1 and l.from_id = $2 and l.gone_at is null and l.extra is null and not exists (select 1 from squad_plan p where p.letter_id = l.id) and l.at > now() - interval '${FIX_MINUTES} minutes' and ${STILL} returning l.id`, [id, me.id, body])).length > 0;
}
/**
 * What's behind the chat. "me" is theirs alone, and can be anything they've got. "both" is what the two of them see, so it takes being able
 * to talk, and leaves a line saying who changed it. Hanging one for both takes down their own.
 */
export async function hangBack(sql: Sql, me: Account, username: string, v: unknown, both: boolean): Promise<string> {
  const back = v === null ? null : readBackdrop(v);
  if (v !== null && !back) return "check";
  if (both) {
    const o = await open(sql, me, username);
    if (typeof o === "string") return o;
    if (!forBoth(back)) return "check";
    const [had] = await sql.query<{ back: unknown }>("select back from squad_letter_look where low_id = least($1::uuid, $2::uuid) and high_id = greatest($1::uuid, $2::uuid)", [me.id, o.to.id]);
    const was = readBackdrop(had?.back);
    if (back?.photo && back.photo !== was?.photo && !(await theirsOf(sql, me, [back.photo], true)).length) return "check";
    await sql.query("insert into squad_letter_look (low_id, high_id, back, by_id) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid), $3::jsonb, $1) on conflict (low_id, high_id) do update set back = excluded.back, by_id = excluded.by_id, at = now()", [me.id, o.to.id, back && JSON.stringify(back)]);
    await sql.query("update squad_letter_seat set back = null where account_id = $1 and other_id = $2 and back is not null", [me.id, o.to.id]);
    // Trying a few on one after another is one change, not six. The picture's on the line too, so it can be reported like anything else.
    const line = JSON.stringify({ k: "back", ...(!back && { off: true }) }), pic = back?.photo ? [back.photo] : [];
    const again = await sql.query(`update squad_letter l set extra = $3::jsonb, media = $4::uuid[], rev = nextval('squad_letter_rev') where l.id = (select max(l.id) from squad_letter l where ${PAIR}) and l.from_id = $1 and l.extra ->> 'k' = 'back' and l.at > now() - interval '10 minutes' returning l.id`, [me.id, o.to.id, line, pic]);
    if (!again.length) await sql.query("insert into squad_letter (from_id, to_id, extra, media) values ($1, $2, $3::jsonb, $4::uuid[])", [me.id, o.to.id, line, pic]);
    return "ok";
  }
  if ((await gateOf(sql, me)) !== "in") return "age";
  const them = await other(sql, me, username);
  if (!them) return "nobody";
  if (back && !mayHang(back, (await readPurse(sql, me)).stats)) return "check";
  const seen = back?.photo ? await sql.query<{ a: unknown; b: unknown }>("select (select back from squad_letter_look where low_id = least($1::uuid, $2::uuid) and high_id = greatest($1::uuid, $2::uuid)) as a, (select back from squad_letter_seat where account_id = $1 and other_id = $2) as b", [me.id, them.id]) : [];
  if (back?.photo && ![readBackdrop(seen[0]?.a)?.photo, readBackdrop(seen[0]?.b)?.photo].includes(back.photo) && !(await theirsOf(sql, me, [back.photo], true)).length) return "check";
  await sql.query("insert into squad_letter_seat (account_id, other_id, back) values ($1, $2, $3::jsonb) on conflict (account_id, other_id) do update set back = excluded.back", [me.id, them.id, back && JSON.stringify(back)]);
  return "ok";
}
export async function markOn(sql: Sql, me: Account, id: number, k: unknown, big = false): Promise<boolean> {
  const mark = k === null || k === "" ? null : markAt(k)?.k;
  if (mark === undefined || (mark?.startsWith("c:") && !mayUse(mark, (await readPurse(sql, me)).bag.critters, me.owner))) return false;
  return (await sql.query(
    `update squad_letter l set mark_from = case when l.from_id = $2 then $3 else l.mark_from end, mark_to = case when l.to_id = $2 then $3 else l.mark_to end,
       big_from = case when l.from_id = $2 then case when $4 then now() end else l.big_from end, big_to = case when l.to_id = $2 then case when $4 then now() end else l.big_to end, rev = nextval('squad_letter_rev')
     where l.id = $1 and $2::uuid in (l.from_id, l.to_id) and l.gone_at is null and ${COUNTS("l")} and ${STILL} returning l.id`, [id, me.id, mark, big && Boolean(mark)])).length > 0;
}
const seatFor = async (sql: Sql, me: Account, username: string, set: string, extra: unknown[] = []) => (await sql.query(`insert into squad_letter_seat as s (account_id, other_id) select $1, a.id from squad_account a where a.username = $2 and a.id <> $1 on conflict (account_id, other_id) do update set ${set} returning 1`, [me.id, username, ...extra])).length > 0;
export async function mute(sql: Sql, me: Account, username: string, on: boolean) { await seatFor(sql, me, username, "muted = s.muted"); return seatFor(sql, me, username, "muted = $3::boolean", [on]); }
/** Empties their own side of it. The other one still has theirs. */
export async function clear(sql: Sql, me: Account, username: string) { await seatFor(sql, me, username, "muted = s.muted"); return seatFor(sql, me, username, "cleared = coalesce((select max(l.id) from squad_letter l where least(l.from_id, l.to_id) = least(s.account_id, s.other_id) and greatest(l.from_id, l.to_id) = greatest(s.account_id, s.other_id)), 0)"); }
/** Lets a friend who hasn't turned messages on know somebody'd like to talk. Once a day, and it says the same whatever's stopping them. */
export async function nudge(sql: Sql, me: Account, username: string, send: typeof fetch = fetch): Promise<string> {
  if ((await gateOf(sql, me)) !== "in") return "age";
  const them = await other(sql, me, username);
  if (them?.way !== "wait") return them?.way ?? "nobody";
  if (!(await allow(sql, `nudge:${me.id}:${them.id}`, 1, 1440))) return "already";
  const to = await memberCalled(sql, username);
  if (to && (await gateOf(sql, to)) === "new" && (await allow(sql, `nudged:${to.id}`, 3, 1440))) await tell(sql, to.id, { title: "Moon Squad", body: ringWords(me.profile.callName, to.settings.lang, "nudge"), url: "/#letters" }, send).catch(() => 0);
  return "ok";
}

// ---- telling Brent ----
/** One message somebody ticked, as Brent sees it. */
export type Picked = { by: string; body: string; /** What it said before they changed it. */ was?: string; extra: Extra | null; /** Pictures and files that were on it. */ pics?: Media[]; gif?: Gif; at: string; gone: boolean };
/** Puts a report on his desk and rings him. `room` is the group it came from, if it was one. */
export async function fileReport(sql: Sql, me: Account, about: string, why: unknown, note: unknown, picked: Picked[], room = "", send: typeof fetch = fetch): Promise<"ok" | "check" | "slow down"> {
  if (!isWhy(why)) return "check";
  if (!(await allow(sql, `tell:${me.id}`, 10, 1440))) return "slow down";
  await sql.query("insert into squad_letter_report (by_id, about_id, why, note, picked, room) values ($1, $2, $3, $4, $5::jsonb, $6)", [me.id, about, why, tidy(note, 500), JSON.stringify(picked), room]);
  if (await allow(sql, `tell-ring:${why === "young"}`, 1, why === "young" ? 5 : 30)) for (const o of await sql.query<{ id: string; settings: unknown }>("select id, settings from squad_account where is_owner")) await tell(sql, o.id, { title: "Moon Squad", body: ringWords("", readSettings(o.settings).lang, why === "young" ? "young" : "desk"), url: "/#you" }, send).catch(() => 0);
  return "ok";
}
/** What they picked is copied out for him, with who said it. He never sees the rest. */
export async function report(sql: Sql, me: Account, username: string, why: unknown, note: unknown, ids: unknown, send: typeof fetch = fetch): Promise<"ok" | "nobody" | "check" | "slow down"> {
  if (!isWhy(why)) return "check";
  const [a] = await sql.query<{ id: string }>("select a.id from squad_account a where a.username = $1 and a.id <> $2 and exists (select 1 from squad_letter l where (l.from_id = a.id and l.to_id = $2) or (l.to_id = a.id and l.from_id = $2))", [username, me.id]);
  if (!a) return "nobody";
  const want = (Array.isArray(ids) ? ids : []).filter((n): n is number => typeof n === "number" && Number.isSafeInteger(n)).slice(0, 50);
  const picked = await sql.query<{ id: string; mine: boolean; body: string; was: string | null; extra: unknown; pics: Media[] | null; gif: unknown; at: string; gone: boolean }>(
    `select l.id::text, l.from_id = $1 as mine, l.body, l.was, l.extra, l.gif, case when l.media <> '{}' then ${PACK_JSON("l.media")} end as pics, l.at::text as at, l.gone_at is not null as gone from squad_letter l where ${PAIR} and l.id = any($3::bigint[]) order by l.id`, [me.id, a.id, want]);
  return fileReport(sql, me, a.id, why, note, picked.map((p): Picked => ({ by: p.mine ? me.username : username, body: p.body, ...(p.was && p.was !== p.body && { was: p.was }), extra: (p.extra as Extra) ?? null, ...(p.pics?.length ? { pics: p.pics } : {}), ...(readGif(p.gif) ? { gif: readGif(p.gif)! } : {}), at: new Date(p.at).toISOString(), gone: p.gone })), "", send);
}
export type Told = { id: number; by: string; about: string; name: string; why: string; note: string; at: string; done: boolean; /** Their messages are switched off. */ off: boolean; picked: Picked[]; /** The group it came from, if it was one. */ room?: string };
/** For Brent's desk: what's been reported, and who didn't pass the age check. */
export async function letterDesk(sql: Sql): Promise<{ told: Told[]; young: { u: string; name: string; at: string }[] }> {
  const [told, young] = await Promise.all([
    sql.query<{ id: string; by: string | null; about: string; profile: unknown; why: string; note: string; at: string; done: boolean; off: boolean; picked: unknown; room: string }>("select r.id::text, r.room, b.username as by, a.username as about, a.profile, r.why, r.note, r.at::text as at, r.done_at is not null as done, a.grown_no is not null as off, r.picked from squad_letter_report r join squad_account a on a.id = r.about_id left join squad_account b on b.id = r.by_id where r.done_at is null or r.done_at > now() - interval '30 days' order by r.done_at is not null, r.why = 'young' desc, r.id desc limit 60"),
    sql.query<{ u: string; profile: unknown; at: string }>("select username as u, profile, grown_no::text as at from squad_account where grown_no is not null and not banned order by grown_no desc limit 100"),
  ]);
  return { told: told.map((r) => ({ id: Number(r.id), by: r.by ?? "", about: r.about, name: readProfile(r.profile).callName, why: r.why, note: r.note, at: new Date(r.at).toISOString(), done: r.done, off: r.off, ...(r.room ? { room: r.room } : {}), picked: (typeof r.picked === "string" ? JSON.parse(r.picked) : r.picked) as Told["picked"] })), young: young.map((y) => ({ u: y.u, name: readProfile(y.profile).callName, at: new Date(y.at).toISOString() })) };
}
/** Brent switching somebody's messages off, or letting them take the age check again. */
export const setGate = async (sql: Sql, username: string, off: boolean) => (await sql.query("update squad_account set grown_no = case when $2 then now() end, grown_at = null where username = $1 and not is_owner returning id", [username, off])).length > 0;
export const settled = async (sql: Sql, id: number) => (await sql.query("update squad_letter_report set done_at = now() where id = $1 and done_at is null returning id", [id])).length > 0;
/** The words in anything taken back go for good after a while, and so does anything both of them have cleared. */
export async function tidyLetters(sql: Sql) {
  await sql.query(`update squad_letter set body = '', was = null, extra = null, media = '{}', gif = null where gone_at < now() - interval '${KEPT_DAYS} days' and (body <> '' or extra is not null or media <> '{}' or gif is not null)`);
  await sql.query(`update squad_letter set was = null where was is not null and at < now() - interval '${KEPT_DAYS} days'`);
  await sql.query(`delete from squad_letter l using squad_letter_seat x, squad_letter_seat y where l.at < now() - interval '${KEPT_DAYS} days' and x.account_id = l.from_id and x.other_id = l.to_id and y.account_id = l.to_id and y.other_id = l.from_id and l.id <= least(x.cleared, y.cleared)`);
  await sql.query("delete from squad_letter_report where done_at < now() - interval '180 days'");
}
