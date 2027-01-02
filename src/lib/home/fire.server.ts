import type { Sql } from "@/lib/db";
import { allow, faceFor, type Account } from "./accounts.server";
import { readFire, readPack, readPoll, summons, WRITING_S, type Cheer, type Did, type Fire, type Media, type Missed, type Nod, type Peek, type Poll, type Said, type Someone, type Sticker } from "./fire";
import { gifTitle, pullGif, readGif } from "./gifs";
import { welcome } from "./hello";
import { cardIn } from "./links";
import { LINK_JSON, readCard } from "./links.server";
import { pullLooked } from "./look";
import { MEDIA_JSON, PACK_JSON, theirsOf } from "./media.server";
import { fireBack, readWorn, WORN } from "./roles.server";
import { BIG, markAt, mayUse, MOST_EACH, MOST_KINDS, type Mark, type Tally } from "./marks";
import { readKept } from "./plans";
import { readPurse } from "./purse.server";
import { readLook, readProfile, type Turn } from "./shape";

/** The campfire: one room where every member talks, and Tyrone joins in when somebody says his name. */
export type Row = { did?: Did | null; more: Media[] | null; card: unknown; roles: unknown; gif: unknown; id: string; rev: string; at: string; body: string; gone: boolean; thinking: boolean; mine: boolean; username: string | null; owner: boolean | null; profile: unknown; page: unknown; face: string | null; re: string | null; re_body: string | null; re_name: string | null; re_gone: boolean | null; marks: Tally | null; fans: string[] | null; kids: number; edited: boolean; pinned: boolean; event: Cheer | null; media: Media | null; sticker: Said["sticker"] | null; poll: Poll | null; plan?: unknown };
/** Everything on a message: what people put there, and Tyrone's own. */
const ON = "select km.mark, km.account_id, km.at, km.big from squad_say_mark km join squad_account ka on ka.id = km.account_id and not ka.banned where km.say_id = s.id union all select s.nod, null::uuid, s.at, null::timestamptz where s.nod is not null";
/** SQL for what's on a message, as a Tally. `rows` are its marks as `k`, and $1 is who's looking: a big one from somebody they've blocked isn't played to them. */
export const TALLY = (rows: string) => `(select jsonb_object_agg(m.mark, case when m.b > 0 then jsonb_build_array(m.n, m.me, m.o, m.b, coalesce(m.l, 0), m.mb) else jsonb_build_array(m.n, m.me, m.o) end) from (
    select k.mark, count(*) as n, coalesce(bool_or(k.account_id = $1), false) as me, (extract(epoch from min(k.at)) * 1000000)::bigint as o, count(k.big) as b, coalesce(bool_or(k.account_id = $1 and k.big is not null), false) as mb,
      (extract(epoch from max(k.big) filter (where k.account_id <> $1 and not exists (select 1 from squad_block x where x.by_id = $1 and x.who_id = k.account_id))) * 1000)::bigint as l from (${rows}) k group by k.mark) m)`;
const SELECT = `select s.id::text, s.rev::text, s.at::text, s.body, s.gone, (s.thinking and s.at > now() - interval '110 seconds') as thinking, coalesce(s.account_id = $1, false) as mine,
    a.username, a.is_owner as owner, a.profile, a.page, ${WORN} as roles, (select f.stamp from squad_face f where f.account_id = a.id) as face,
    r.id::text as re, left(r.body, 140) as re_body, r.gone as re_gone, case when r.account_id is null and r.id is not null then 'Tyrone' else ra.profile ->> 'callName' end as re_name,
    ${TALLY(ON)} as marks,
    (select jsonb_agg(f.u) from (select coalesce(fa.username, 'tyrone') as u from (${ON}) k left join squad_account fa on fa.id = k.account_id where k.account_id is distinct from $1 group by 1 order by max(k.at) desc limit 3) f) as fans,
    (select count(*)::int from squad_say c left join squad_account ca on ca.id = c.account_id where c.reply_to = s.id and not c.gone and not c.thinking and (ca.id is null or not ca.banned)) as kids,
    s.edited, s.pinned_at is not null as pinned, s.event, s.gif, ${LINK_JSON} as card,
    (select ${MEDIA_JSON} from squad_media x where x.id = s.media_id) as media, case when s.more <> '{}' then ${PACK_JSON("s.more")} end as more,
    (select jsonb_build_object('id', k.id, 'media', k.media_id, 'name', k.name) from squad_sticker k where k.id = s.sticker_id and not k.gone) as sticker,
    (select jsonb_build_object('id', p.id, 'question', p.question, 'many', p.many, 'secret', p.secret, 'endsAt', to_char(p.ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'over', p.ends_at <= now(),
        'voters', (select count(distinct account_id) from squad_vote v where v.poll_id = p.id),
        'options', (select jsonb_agg(jsonb_build_object('text', o.text, 'votes', (select count(*) from squad_vote v where v.poll_id = p.id and v.pick = o.i - 1), 'mine', exists (select 1 from squad_vote v where v.poll_id = p.id and v.pick = o.i - 1 and v.account_id = $1)) order by o.i) from jsonb_array_elements_text(p.options) with ordinality as o (text, i))) from squad_poll p where p.id = s.poll_id) as poll
  from squad_say s left join squad_account a on a.id = s.account_id left join squad_say r on r.id = s.reply_to left join squad_account ra on ra.id = r.account_id
  where (a.id is null or not a.banned)`;
export const said = (r: Row): Said => {
  const look = readLook(r.page);
  // Only his own messages can say where they came from. Somebody typing the same line gets it shown as typed.
  const pack = r.gone ? [] : [...(r.media ? [r.media] : []), ...(r.more ?? [])];
  const mine = r.username || r.gone ? { said: r.body, from: [] } : pullLooked(r.body);
  return {
    id: Number(r.id), at: new Date(r.at).toISOString(), body: r.gone ? "" : mine.said, gone: r.gone || (!r.username && !r.body && !r.thinking && !r.event && !r.gif), thinking: r.thinking, mine: r.mine,
    from: r.username ? { u: r.username, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face), ink: look.ink, owner: Boolean(r.owner), ...(look.bubble && { bubble: look.bubble }), ...(readWorn(r.roles)[0] && { role: readWorn(r.roles)[0] }) } : null,
    re: r.re ? { id: Number(r.re), name: r.re_name ?? "", body: r.re_gone ? "" : (r.re_body ?? "").replace(/\s*\n::looked[\s\S]*$/, "") } : null,
    ...(mine.from.length && { places: mine.from }),
    ...(r.edited && !r.gone && { edited: true }), ...(r.pinned && !r.gone && { pinned: true }), ...(r.event && { event: r.event }),
    ...(pack[0] && { media: pack[0] }), ...(pack.length > 1 && { pack }), ...(r.did && { did: r.did }), ...(!r.gone && r.sticker && { sticker: r.sticker }), ...(!r.gone && r.poll && { poll: r.poll }), ...(!r.gone && r.plan ? { plan: readKept(r.plan) } : {}), ...(!r.gone && r.card ? { link: readCard(r.card) } : {}), ...(!r.gone && readGif(r.gif) && { gif: readGif(r.gif)! }),
    marks: r.gone ? {} : (r.marks ?? {}), ...(!r.gone && r.fans?.length && { fans: r.fans }), ...(r.kids && { kids: Number(r.kids) }),
  };
};
export type Who = { username: string; profile: unknown; page: unknown; face: string | null };
export const WHO = "a.username, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face";
export const someone = (h: Who): Someone => { const look = readLook(h.page); return { u: h.username, name: readProfile(h.profile).callName, mini: look.mini, face: faceFor(look, h.face) }; };
/** The faces that go beside the reactions, and the ones who've answered a plan, once each however many messages they're on. */
export async function folkOn(sql: Sql, all: Said[]): Promise<Record<string, Someone>> {
  const us = [...new Set(all.flatMap((s) => [...(s.fans ?? []), ...(s.plan?.who.map((w) => w[0]) ?? [])]))].filter((u) => u !== "tyrone");
  return us.length ? Object.fromEntries((await sql.query<Who>(`select ${WHO} from squad_account a where a.username = any($1::text[]) and not a.banned`, [us])).map((h) => [h.username, someone(h)])) : {};
}
/** How far back it's worth adding up what somebody missed. */
const FAR = 5000;
/** What's gone on since they were last here: how much was said, what was said to them, and who liked what they'd said. */
async function whatTheyMissed(sql: Sql, me: Account): Promise<Missed | undefined> {
  const was = (await sql.query<{ seen: string | null; at: string | null }>("select fire_seen::text as seen, fire_at::text as at from squad_account where id = $1", [me.id]))[0];
  if (!was?.seen || !was.at) return undefined;
  const since = Number(was.seen);
  const [said, loved] = await Promise.all([
    sql.query<{ id: string; call: boolean }>(`select s.id::text, coalesce(r.account_id = $1, false) or (position($3 in lower(s.body)) > 0 and s.body ~* $4) as call
      from squad_say s left join squad_account a on a.id = s.account_id left join squad_say r on r.id = s.reply_to
      where s.id > $2::bigint and s.id > (select coalesce(max(id), 0) - ${FAR} from squad_say) and s.account_id is distinct from $1 and not s.gone and not s.thinking and (a.id is null or not a.banned) and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id) order by s.id`,
      [me.id, since, `@${me.username}`, `(^|[^a-z0-9@._-])@${me.username}($|[^a-z0-9_])`]),
    sql.query<{ id: string; body: string; n: unknown; marks: string[]; fans: string[] }>(`select s.id::text, left(s.body, 90) as body, count(distinct k.account_id) as n, array_agg(k.mark order by k.at desc) as marks, array_agg(a.username order by k.at desc) as fans
      from squad_say_mark k join squad_say s on s.id = k.say_id join squad_account a on a.id = k.account_id
      where k.at > $2::timestamptz and s.account_id = $1 and k.account_id <> $1 and not s.gone and not a.banned group by s.id order by count(distinct k.account_id) desc, s.id desc limit 3`, [me.id, was.at]),
  ]);
  const us = [...new Set(loved.flatMap((l) => l.fans))];
  const folk = us.length ? new Map((await sql.query<Who>(`select ${WHO} from squad_account a where a.username = any($1::text[])`, [us.slice(0, 40)])).map((h) => [h.username, someone(h)])) : new Map<string, Someone>();
  return { since, n: said.length, calls: said.filter((s) => s.call).map((s) => Number(s.id)).slice(-20), loved: loved.map((l) => ({ id: Number(l.id), body: l.body, n: Number(l.n), marks: [...new Set(l.marks)].filter(markAt).slice(0, 4), fans: [...new Set(l.fans)].flatMap((u) => folk.get(u) ?? []).slice(0, 3) })) };
}
/** `after` is the last `rev` they've seen; none means the latest page. `before` reads further back. `open` is them walking up to it, and `writing` that they're typing. */
export async function listen(sql: Sql, me: Account, { after = null, before = null, around = null, open = false, writing = false }: { after?: number | null; before?: number | null; around?: number | null; open?: boolean; writing?: boolean } = {}): Promise<Fire> {
  // Before anything's marked as seen.
  const missed = open && before === null && around === null ? await whatTheyMissed(sql, me) : undefined;
  const rows = around !== null
    ? await sql.query<Row>(`${SELECT} and s.id between $2::bigint - 25 and $2::bigint + 25 order by s.id`, [me.id, around])
    : after !== null
    // A little overlap, so one that was still being written when they last looked isn't missed. The page sorts it out by id.
    ? await sql.query<Row>(`${SELECT} and s.rev > $2 - 12 order by s.rev desc limit 150`, [me.id, after])
    : await sql.query<Row>(`${SELECT} and ($2::bigint is null or s.id < $2::bigint) order by s.id desc limit 50`, [me.id, before]);
  const newest = around === null && before === null ? Math.max(0, ...rows.map((r) => Number(r.id))) : 0;
  if (before === null) await sql.query(
    `update squad_account set fire_at = now(), fire_seen = greatest(coalesce(fire_seen, 0), $2::bigint), writing_at = case when $3 then now() end
     where id = $1 and (fire_at is null or fire_at < now() - interval '15 seconds' or coalesce(fire_seen, 0) < $2::bigint or $3 or writing_at is not null)`, [me.id, newest, writing]);
  const here = before === null ? await sql.query<Who & { n: unknown; writing: boolean | null }>(
    `select ${WHO}, count(*) over () as n, a.writing_at > now() - interval '${WRITING_S} seconds' as writing from squad_account a where a.fire_at > now() - interval '50 seconds' and not a.banned and a.id <> $1 order by (a.writing_at > now() - interval '${WRITING_S} seconds') desc nulls last, a.fire_at desc limit 8`, [me.id]) : [];
  const pin = before === null ? (await sql.query<Row>(`${SELECT} and s.pinned_at is not null and not s.gone order by s.pinned_at desc limit 1`, [me.id]))[0] : undefined;
  const all = rows.map(said).sort((a, b) => a.id - b.id);
  return {
    ...(await fireBack(sql)),
    pinned: pin ? said(pin) : null,
    said: all,
    rev: Math.max(after ?? 0, ...rows.map((r) => Number(r.rev))),
    here: { n: Number(here[0]?.n ?? 0) + 1, faces: here.map(someone) },
    folk: await folkOn(sql, all),
    writing: here.filter((h) => h.writing).slice(0, 4).map(someone),
    ...(missed && { missed }),
  };
}
/** A look at it from outside. It doesn't count as being there. */
export async function peek(sql: Sql, me: Account): Promise<Peek> {
  const [[top], here] = await Promise.all([
    sql.query<{ id: string; at: string; name: string | null; body: string; what: string }>(`select s.id::text, s.at::text as at, a.profile ->> 'callName' as name, left(s.body, 90) as body, case when s.poll_id is not null then 'poll' when s.media_id is not null then case when s.more <> '{}' then 'photos' else (select case when m.name <> '' then 'file' when m.mime like 'audio/%' then 'voice' else 'photo' end from squad_media m where m.id = s.media_id) end when s.sticker_id is not null then 'sticker' when s.gif is not null then 'gif' else '' end as what
      from squad_say s left join squad_account a on a.id = s.account_id where not s.gone and not s.thinking and (a.id is null or not a.banned) and not exists (select 1 from squad_block b where b.by_id = $1 and b.who_id = s.account_id) order by s.id desc limit 1`, [me.id]),
    sql.query<Who & { n: unknown }>(`select ${WHO}, count(*) over () as n from squad_account a where a.fire_at > now() - interval '50 seconds' and not a.banned and a.id <> $1 order by a.fire_at desc limit 3`, [me.id]),
  ]);
  return { said: Number(top?.id ?? 0), last: top ? { name: top.name ?? "Tyrone", body: top.name ? top.body : pullLooked(top.body).said, what: top.what, at: new Date(top.at).toISOString() } : null, here: { n: Number(here[0]?.n ?? 0), faces: here.map(someone) } };
}
/** Everybody at the fire this minute. */
export async function whosHere(sql: Sql, me: Account): Promise<Someone[]> {
  return (await sql.query<Who>(`select ${WHO} from squad_account a where a.fire_at > now() - interval '50 seconds' and not a.banned and a.id <> $1 order by a.fire_at desc limit 80`, [me.id])).map(someone);
}
/** Who put what on a message, newest first. */
export async function fans(sql: Sql, me: Account, id: number): Promise<Nod[]> {
  const rows = await sql.query<Partial<Who> & { mark: string; me: boolean; owner: boolean | null; roles: unknown }>(
    `select k.mark, coalesce(k.account_id = $1, false) as me, a.is_owner as owner, ${WHO}, ${WORN} as roles from squad_say s cross join lateral (${ON}) k left join squad_account a on a.id = k.account_id where s.id = $2 and not s.gone order by k.at desc limit 300`, [me.id, id]);
  return rows.filter((r) => markAt(r.mark)).map((r): Nod => {
    if (!r.username) return { u: "tyrone", name: "Tyrone", mark: r.mark };
    return { ...someone(r as Who), mark: r.mark, ink: readLook(r.page).ink, ...(r.me && { me: true }), ...(r.owner && { owner: true }), ...(readWorn(r.roles)[0] && { role: readWorn(r.roles)[0] }) };
  });
}
/** One conversation: the message that started it, and every answer to it, and every answer to those. */
export async function thread(sql: Sql, me: Account, id: number): Promise<{ said: Said[]; folk: Record<string, Someone> }> {
  const top = Number((await sql.query<{ id: string }>(`with recursive up as (select id, reply_to, 0 as n from squad_say where id = $1 union all select p.id, p.reply_to, up.n + 1 from squad_say p join up on p.id = up.reply_to where up.n < 40) select id::text from up order by n desc limit 1`, [id]))[0]?.id ?? 0);
  if (!top) return { said: [], folk: {} };
  const rows = await sql.query<Row>(`with recursive down as (select id, 0 as n from squad_say where id = $2::bigint union all select c.id, down.n + 1 from squad_say c join down on c.reply_to = down.id where down.n < 40) ${SELECT} and s.id in (select id from down) order by s.id limit 200`, [me.id, top]);
  const all = rows.map(said);
  return { said: all, folk: await folkOn(sql, all) };
}
/** Adds a message. `woke` is true when Tyrone should answer it. */
export async function speak(sql: Sql, me: Account, raw: unknown, to: unknown, more: { /** One picture, or up to ten. */ media?: string | string[] | null; sticker?: string | null; gif?: unknown; /** Made up by the page when Send was pressed. */ nonce?: string | null } = {}): Promise<{ id: number; woke: boolean; /** Whose message it answers, if it's somebody else's. */ answers?: string; /** It was already said, and the reply got lost on the way. */ again?: boolean } | null> {
  const body = readFire(raw);

  const [media = null, ...rest] = await theirsOf(sql, me, readPack(more.media ?? []));
  const sticker = more.sticker ? ((await sql.query<{ id: string }>("update squad_sticker set used = used + 1 where id = $1 and not gone returning id", [more.sticker]))[0]?.id ?? null) : null;
  const gif = media || sticker ? null : readGif(more.gif);
  if (!body && !(typeof raw === "string" && !raw.trim() && (media || sticker || gif))) return null;
  // An announcement goes out in his name, but congratulating somebody under one isn't talking to him.
  const re = typeof to === "number" && Number.isInteger(to) ? (await sql.query<{ id: string; tyrone: boolean; who: string | null }>("select id::text, account_id is null and event is null as tyrone, account_id::text as who from squad_say where id = $1 and not gone", [to]))[0] : undefined;
  const twin = more.nonce ? (await sql.query<{ id: string }>("select id::text from squad_say where account_id = $1 and nonce = $2", [me.id, more.nonce]))[0] : undefined;
  if (twin) return { id: Number(twin.id), woke: Boolean(body) && summons(body, { toTyrone: Boolean(re?.tyrone) }), again: true };
  // He keeps listening to whoever he just answered, as long as nobody else has spoken since.
  const last = (await sql.query<{ tyrone: boolean; to: string | null; fresh: boolean }>(
    "select s.account_id is null as tyrone, (select q.account_id::text from squad_say q where q.id = s.answers) as to, s.at > now() - interval '3 minutes' as fresh from squad_say s where not s.gone order by s.id desc limit 1"))[0];
  const talking = Boolean(last?.tyrone && last.fresh && last.to === me.id && !re);
  const row = (await sql.query<{ id: string }>("insert into squad_say (account_id, body, reply_to, media_id, sticker_id, gif, nonce, link, more) values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9::uuid[]) on conflict (account_id, nonce) where nonce is not null do nothing returning id::text", [me.id, body, re ? Number(re.id) : null, media, sticker, gif && JSON.stringify(gif), more.nonce ?? null, cardIn(body)?.key ?? null, rest]))[0];
  // The same one, sent twice at once. The other one's got it.
  if (!row) return speak(sql, me, raw, to, more);
  return { id: Number(row.id), woke: Boolean(body) && summons(body, { toTyrone: Boolean(re?.tyrone), talking }), ...(re?.who && re.who !== me.id && { answers: re.who }) };
}
type Heard = { name: string; tyrone: boolean; body: string };
export type Seen = { id: string; name: string };
/**
 * Are they asking about something in a picture? In any of the three languages. 2 is certain. 1 is "what's that?", which only means
 * a picture if one's just gone by.
 */
export const aboutPicture = (s: string): 0 | 1 | 2 =>
  /\b(photos?|pictures?|pics?|images?|gifs?|selfies?|stickers?|screenshots?|memes?|fotos?|im[aá]gen(es)?|captura|dibujo|capture|dessin|autocollant)\b/iu.test(s) ? 2
  : /\b(look|looks|looking|see|seen|wearing|holding|behind|background|this|that|these|those|he|she|who|mira|ves|ver|esto|esta|este|eso|esa|ese|qui[eé]n|regarde|vois|voir|ce|cette|qui|quoi)\b/iu.test(s) || /\bça\b/iu.test(s) ? 1 : 0;
/** As many pictures as he looks at in one go. */
export const EYES = 4;
/** Saves him a seat. Null if that message isn't theirs, is old, or he's already on it. */
export async function seat(sql: Sql, me: Account, id: number): Promise<{ id: number; asked: string; photos: Seen[]; before: Heard[] } | null> {
  const q = (await sql.query<{ body: string; photo: string | null; more: string[]; re: string | null }>("select body, media_id::text as photo, more::text[] as more, reply_to::text as re from squad_say where id = $1 and account_id = $2 and not gone and at > now() - interval '2 minutes'", [id, me.id]))[0];
  if (!q) return null;
  const row = (await sql.query<{ id: string }>("insert into squad_say (account_id, reply_to, answers, thinking) values (null, $1, $1, true) on conflict do nothing returning id::text", [id]))[0];
  if (!row) return null;
  const before = (await sql.query<{ id: string; name: string | null; body: string; photo: string | null; what: string | null; rest: string[]; sticker: string | null; gif: unknown }>(
    `select s.id::text, a.profile ->> 'callName' as name, s.body, coalesce(s.media_id, k.media_id)::text as photo, coalesce(m.mime, case when k.id is not null then 'image/' end) as what, s.more::text[] as rest, k.name as sticker, s.gif
     from squad_say s left join squad_account a on a.id = s.account_id left join squad_media m on m.id = s.media_id left join squad_sticker k on k.id = s.sticker_id and not k.gone
     where (s.id < $1 and s.id > $1 - 400 or s.id = $2::bigint) and not s.gone and (s.body <> '' or s.media_id is not null or k.id is not null or s.gif is not null) and (a.id is null or not a.banned) order by s.id desc limit 19`, [id, q.re])).reverse();
  const pic = (b: (typeof before)[number]) => Boolean(b.photo && b.what?.startsWith("image/"));
  const sure = aboutPicture(q.body);
  // What they're talking about: the picture they sent or replied to, else the last few that went by if it sounds like that's what they mean.
  const near = before.filter(pic);
  const re = near.find((b) => b.id === q.re);
  const all = (first: string, rest: string[], name: string): Seen[] => [first, ...rest].slice(0, EYES).map((x) => ({ id: x, name }));
  const photos: Seen[] = q.photo ? all(q.photo, q.more, me.profile.callName) : re ? all(re.photo!, re.rest, re.name ?? "Tyrone") : near.slice(-3).filter((b) => sure === 2 || (sure === 1 && before.indexOf(b) >= before.length - 6)).map((b) => ({ id: b.photo!, name: b.name ?? "Tyrone" }));
  const words = (b: (typeof before)[number]) => [readGif(b.gif) ? `(sent the GIF "${gifTitle(readGif(b.gif)!)}")` : b.sticker ? `(sent the sticker "${b.sticker}")` : pic(b) ? (b.rest.length ? `(sent ${b.rest.length + 1} pictures)` : "(sent a picture)") : b.photo ? "(sent a voice message)" : "", b.name === null ? pullLooked(b.body).said : b.body].filter(Boolean).join(" ");
  const aimed = before.find((b) => b.id === q.re);
  return { id: Number(row.id), asked: aimed ? `(replying to ${aimed.name ?? "you"}: "${words(aimed).slice(0, 700)}") ${q.body}` : q.body, photos, before: before.map((b) => ({ name: b.name ?? "Tyrone", tyrone: b.name === null, body: words(b) })) };
}
/** The room as he hears it: his own words are his, everyone else's come with a name on. */
export function hear(before: Heard[], asker: string, asked: string): Turn[] {
  const out: Turn[] = [];
  for (const b of [...before, { name: asker, tyrone: false, body: asked }]) {
    const who = b.tyrone ? "tyrone" : "me";
    const text = b.tyrone ? b.body : `${b.name}: ${b.body}`;
    const last = out.at(-1);
    if (last?.who === who) last.text += `\n${text}`;
    else out.push({ who, text });
  }
  return out[0]?.who === "tyrone" ? out.slice(1) : out;
}
/** What he said goes in the seat he was saved. `nod` is what he's put on the message he's answering, and sometimes that's all he does. */
export async function settle(sql: Sql, id: number, body: string, nod: Mark | null = null) {
  const { text, gif } = pullGif(body);
  if (nod) await sql.query("update squad_say set nod = $2, rev = nextval('squad_say_rev') where id = (select answers from squad_say where id = $1) and not gone", [id, nod]);
  await sql.query("update squad_say set body = $2, gif = $3::jsonb, thinking = false, gone = ($2 = '' and $3::jsonb is null), rev = nextval('squad_say_rev') where id = $1", [id, text.slice(0, 4000), gif && JSON.stringify(gif)]);
}
/** Puts one on, or takes it off. False if it isn't theirs to use, or there's no more room on it. */
/** Whether they've got a big one left just now. */
export const mayBig = async (sql: Sql, me: Account) => (await allow(sql, `big:${me.id}`, BIG.few, BIG.minutes)) && (await allow(sql, `big-day:${me.id}`, BIG.day, 1440));
export async function mark(sql: Sql, me: Account, id: number, m: Mark, on: boolean, big = false): Promise<boolean> {
  if (!markAt(m)) return false;
  if (!on) {
    if ((await sql.query("delete from squad_say_mark where say_id = $1 and account_id = $2 and mark = $3 returning say_id", [id, me.id, m])).length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where id = $1", [id]);
    return true;
  }
  const has = (await sql.query<{ mark: string; mine: boolean }>("select mark, bool_or(account_id = $2) as mine from squad_say_mark where say_id = $1 group by mark", [id, me.id]));
  const there = has.some((h) => h.mark === m);
  if (has.some((h) => h.mark === m && h.mine)) {
    if (big && (await sql.query("update squad_say_mark k set big = now() from squad_say s where k.say_id = $1 and k.account_id = $2 and k.mark = $3 and s.id = k.say_id and not s.gone returning k.say_id", [id, me.id, m])).length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where id = $1", [id]);
    return true;
  }
  // Somebody else's critter is fine to agree with. Starting one off takes having met it.
  if (!there && (has.length >= MOST_KINDS || (m.startsWith("c:") && !mayUse(m, (await readPurse(sql, me)).bag.critters, me.owner)))) return false;
  if (has.filter((h) => h.mine).length >= MOST_EACH) return false;
  const did = await sql.query("insert into squad_say_mark (say_id, account_id, mark, big) select id, $2, $3, case when $4 then now() end from squad_say where id = $1 and not gone on conflict do nothing returning say_id", [id, me.id, m, big]);
  if (did.length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where id = $1", [id]);
  return did.length > 0;
}
/** The writer or Brent. Tyrone's own lines are Brent's to take down, or whoever asked him. */
export async function hush(sql: Sql, me: Account, id: number) {
  const took = (await sql.query(
    "update squad_say s set gone = true, body = '', flagged = false, rev = nextval('squad_say_rev') where s.id = $1 and (s.account_id = $2 or $3 or (s.account_id is null and exists (select 1 from squad_say q where q.id = s.answers and q.account_id = $2))) returning id",
    [id, me.id, me.owner])).length > 0;
  // What it said goes in every language, not only the one it was typed in.
  if (took) await sql.query("delete from squad_say_tongue where say_id = $1", [id]);
  return took;
}
export async function report(sql: Sql, id: number) {
  await sql.query("update squad_say set flagged = true where id = $1 and not gone", [id]);
}
export const newest = async (sql: Sql) => Number((await sql.query<{ n: unknown }>("select max(id) as n from squad_say where not gone"))[0]?.n ?? 0);

// ---- more than words ----
/** Fixing a typo. The time limit keeps people from rewriting what others already answered. */
export async function amend(sql: Sql, me: Account, id: number, raw: unknown) {
  const body = readFire(raw);
  return Boolean(body) && (await sql.query("update squad_say set body = $3, link = $4, edited = true, rev = nextval('squad_say_rev') where id = $1 and account_id = $2 and not gone and at > now() - interval '1 hour' returning id", [id, me.id, body, cardIn(body)?.key ?? null])).length > 0;
}
/** One thing at a time stays pinned to the top. Brent's call. */
export async function pin(sql: Sql, id: number, on: boolean) {
  await sql.query("update squad_say set pinned_at = null, rev = nextval('squad_say_rev') where pinned_at is not null");
  if (on) await sql.query("update squad_say set pinned_at = now(), rev = nextval('squad_say_rev') where id = $1 and not gone", [id]);
}
export async function newPoll(sql: Sql, me: Account, raw: Record<string, unknown>): Promise<number | null> {
  const p = readPoll(raw);
  if (!p) return null;
  const poll = (await sql.query<{ id: string }>("insert into squad_poll (account_id, question, options, many, secret, ends_at) values ($1, $2, $3::jsonb, $4, $5, now() + make_interval(mins => $6::int)) returning id", [me.id, p.question, JSON.stringify(p.options), p.many, p.secret, p.minutes]))[0];
  return Number((await sql.query<{ id: string }>("insert into squad_say (account_id, body, poll_id) values ($1, '', $2) returning id::text", [me.id, poll.id]))[0].id);
}
/** Voting again changes your mind. Picking the same thing twice takes it back. */
export async function vote(sql: Sql, me: Account, poll: string, pick: unknown) {
  const p = (await sql.query<{ many: boolean; n: number }>("select many, jsonb_array_length(options) as n from squad_poll where id = $1 and ends_at > now()", [poll]))[0];
  if (!p || typeof pick !== "number" || !Number.isInteger(pick) || pick < 0 || pick >= p.n) return false;
  const had = await sql.query("delete from squad_vote where poll_id = $1 and account_id = $2 and pick = $3 returning pick", [poll, me.id, pick]);
  if (!had.length) {
    if (!p.many) await sql.query("delete from squad_vote where poll_id = $1 and account_id = $2", [poll, me.id]);
    await sql.query("insert into squad_vote (poll_id, account_id, pick) values ($1, $2, $3) on conflict do nothing", [poll, me.id, pick]);
  }
  await sql.query("update squad_say set rev = nextval('squad_say_rev') where poll_id = $1", [poll]);
  return true;
}
export async function endPoll(sql: Sql, me: Account, poll: string) {
  const done = await sql.query("update squad_poll set ends_at = now() where id = $1 and (account_id = $2 or $3) and ends_at > now() returning id", [poll, me.id, me.owner]);
  if (done.length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where poll_id = $1", [poll]);
  return done.length > 0;
}
export async function stickers(sql: Sql, me: Account): Promise<Sticker[]> {
  return sql.query<Sticker>(`select s.id, s.media_id as media, s.name, coalesce(a.profile ->> 'callName', 'The squad') as by, coalesce(s.account_id = $1, false) as mine from squad_sticker s left join squad_account a on a.id = s.account_id where not s.gone order by s.used desc, s.at desc limit 300`, [me.id]);
}
export async function newSticker(sql: Sql, me: Account, media: string, name: unknown) {
  const n = typeof name === "string" ? readFire(name).replace(/\s+/g, " ").slice(0, 30) : "";
  if (!n) return false;
  return (await sql.query("insert into squad_sticker (account_id, media_id, name) select $1, id, $3 from squad_media where id = $2 and account_id = $1 and not hush and mime like 'image/%' returning id", [me.id, media, n])).length > 0;
}
export async function dropSticker(sql: Sql, me: Account, id: string) {
  const did = await sql.query("update squad_sticker set gone = true where id = $1 and (account_id = $2 or $3) returning id", [id, me.id, me.owner]);
  if (did.length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where sticker_id = $1", [id]);
  return did.length > 0;
}
/** Every picture and file still up at the campfire, newest first. */
export async function shared(sql: Sql, me: Account, before: number | null): Promise<Said[]> {
  return (await sql.query<Row>(`${SELECT} and (s.media_id is not null or s.more <> '{}') and not s.gone and ($2::bigint is null or s.id < $2::bigint) and exists (select 1 from squad_media x where (x.id = s.media_id or x.id = any(s.more)) and (x.mime like 'image/%' or x.mime like 'video/%' or x.name <> '')) order by s.id desc limit 60`, [me.id, before])).map(said);
}
export async function search(sql: Sql, me: Account, words: string): Promise<Said[]> {
  const q = words.replace(/[%_\\]/g, "").trim().slice(0, 60);
  if (!q) return [];
  return (await sql.query<Row>(`${SELECT} and not s.gone and (s.body ilike '%' || $2 || '%' or a.profile ->> 'callName' ilike $2 || '%' or a.username ilike $2 || '%' or exists (select 1 from squad_poll p where p.id = s.poll_id and p.question ilike '%' || $2 || '%')) order by s.id desc limit 40`, [me.id, q])).map(said);
}
/** Tyrone celebrating something. `key` makes sure it only ever happens once. */
export async function cheer(sql: Sql, key: string, event: Cheer, body: string): Promise<boolean> {
  if (!(await sql.query("insert into squad_cheer (key) values ($1) on conflict do nothing returning key", [key])).length) return false;
  await sql.query("insert into squad_say (account_id, body, event) values (null, $1, $2::jsonb)", [body, JSON.stringify(event)]);
  return true;
}

/** Tyrone welcomes somebody new, once ever. People who'd rather not be seen aren't announced. */
export async function greet(sql: Sql, me: Account): Promise<boolean> {
  if (me.hidden || me.owner) return false;
  const n = Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_account where met_at is not null"))[0].n);
  const w = welcome(me.profile, me.look, me.username, n);
  return cheer(sql, `welcome:${me.id}`, w.event, w.body);
}
