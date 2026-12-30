import type { Sql } from "@/lib/db";
import { faceFor, type Account } from "./accounts.server";
import { readFire, readPoll, summons, type Cheer, type Fire, type Mark, type Poll, type Said, type Sticker } from "./fire";
import { gifTitle, pullGif, readGif } from "./gifs";
import { welcome } from "./hello";
import { pullLooked } from "./look";
import { fireBack, readWorn, WORN } from "./roles.server";
import { readLook, readProfile, type Turn } from "./shape";

/** The campfire: one room where every member talks, and Tyrone joins in when somebody says his name. */
type Row = { roles: unknown; gif: unknown; id: string; rev: string; at: string; body: string; gone: boolean; thinking: boolean; mine: boolean; username: string | null; owner: boolean | null; profile: unknown; page: unknown; face: string | null; re: string | null; re_body: string | null; re_name: string | null; re_gone: boolean | null; marks: Record<string, [number, boolean]> | null; edited: boolean; pinned: boolean; event: Cheer | null; media: Said["media"] | null; sticker: Said["sticker"] | null; poll: Poll | null };
const SELECT = `select s.id::text, s.rev::text, s.at::text, s.body, s.gone, (s.thinking and s.at > now() - interval '110 seconds') as thinking, coalesce(s.account_id = $1, false) as mine,
    a.username, a.is_owner as owner, a.profile, a.page, ${WORN} as roles, (select f.stamp from squad_face f where f.account_id = a.id) as face,
    r.id::text as re, left(r.body, 140) as re_body, r.gone as re_gone, case when r.account_id is null and r.id is not null then 'Tyrone' else ra.profile ->> 'callName' end as re_name,
    (select jsonb_object_agg(m.mark, jsonb_build_array(m.n, m.me)) from (select mark, count(*) as n, bool_or(account_id = $1) as me from squad_say_mark where say_id = s.id group by mark) m) as marks,
    s.edited, s.pinned_at is not null as pinned, s.event, s.gif,
    (select jsonb_build_object('id', x.id, 'kind', case when x.name <> '' or x.mime not like 'image/%' and x.mime not in ('audio/webm', 'audio/mp4', 'audio/ogg', 'video/mp4') then 'file' when x.mime like 'video/%' then 'video' when x.mime like 'audio/%' then 'voice' else 'photo' end, 'name', x.name, 'bytes', greatest(x.bytes, octet_length(x.body)), 'w', x.w, 'h', x.h, 'seconds', x.seconds) from squad_media x where x.id = s.media_id) as media,
    (select jsonb_build_object('id', k.id, 'media', k.media_id, 'name', k.name) from squad_sticker k where k.id = s.sticker_id and not k.gone) as sticker,
    (select jsonb_build_object('id', p.id, 'question', p.question, 'many', p.many, 'secret', p.secret, 'endsAt', to_char(p.ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'over', p.ends_at <= now(),
        'voters', (select count(distinct account_id) from squad_vote v where v.poll_id = p.id),
        'options', (select jsonb_agg(jsonb_build_object('text', o.text, 'votes', (select count(*) from squad_vote v where v.poll_id = p.id and v.pick = o.i - 1), 'mine', exists (select 1 from squad_vote v where v.poll_id = p.id and v.pick = o.i - 1 and v.account_id = $1)) order by o.i) from jsonb_array_elements_text(p.options) with ordinality as o (text, i))) from squad_poll p where p.id = s.poll_id) as poll
  from squad_say s left join squad_account a on a.id = s.account_id left join squad_say r on r.id = s.reply_to left join squad_account ra on ra.id = r.account_id
  where (a.id is null or not a.banned)`;
const said = (r: Row): Said => {
  const look = readLook(r.page);
  // Only his own messages can say where they came from. Somebody typing the same line gets it shown as typed.
  const mine = r.username || r.gone ? { said: r.body, from: [] } : pullLooked(r.body);
  return {
    id: Number(r.id), at: new Date(r.at).toISOString(), body: r.gone ? "" : mine.said, gone: r.gone || (!r.username && !r.body && !r.thinking && !r.event && !r.gif), thinking: r.thinking, mine: r.mine,
    from: r.username ? { u: r.username, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face), ink: look.ink, owner: Boolean(r.owner), ...(look.bubble && { bubble: look.bubble }), ...(readWorn(r.roles)[0] && { role: readWorn(r.roles)[0] }) } : null,
    re: r.re ? { id: Number(r.re), name: r.re_name ?? "", body: r.re_gone ? "" : (r.re_body ?? "").replace(/\s*\n::looked[\s\S]*$/, "") } : null,
    ...(mine.from.length && { places: mine.from }),
    ...(r.edited && !r.gone && { edited: true }), ...(r.pinned && !r.gone && { pinned: true }), ...(r.event && { event: r.event }),
    ...(!r.gone && r.media && { media: r.media }), ...(!r.gone && r.sticker && { sticker: r.sticker }), ...(!r.gone && r.poll && { poll: r.poll }), ...(!r.gone && readGif(r.gif) && { gif: readGif(r.gif)! }),
    marks: (r.gone ? {} : (r.marks ?? {})) as Said["marks"],
  };
};
/** `after` is the last `rev` they've seen; none means the latest page. `before` reads further back. */
export async function listen(sql: Sql, me: Account, { after = null, before = null, around = null }: { after?: number | null; before?: number | null; around?: number | null } = {}): Promise<Fire> {
  const rows = around !== null
    ? await sql.query<Row>(`${SELECT} and s.id between $2::bigint - 25 and $2::bigint + 25 order by s.id`, [me.id, around])
    : after !== null
    // A little overlap, so one that was still being written when they last looked isn't missed. The page sorts it out by id.
    ? await sql.query<Row>(`${SELECT} and s.rev > $2 - 12 order by s.rev desc limit 150`, [me.id, after])
    : await sql.query<Row>(`${SELECT} and ($2::bigint is null or s.id < $2::bigint) order by s.id desc limit 50`, [me.id, before]);
  if (before === null) await sql.query("update squad_account set fire_at = now() where id = $1 and (fire_at is null or fire_at < now() - interval '15 seconds')", [me.id]);
  const here = before === null ? await sql.query<{ username: string; profile: unknown; page: unknown; face: string | null; n: unknown }>(
    `select a.username, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face, count(*) over () as n from squad_account a where a.fire_at > now() - interval '50 seconds' and not a.banned and a.id <> $1 order by a.fire_at desc limit 8`, [me.id]) : [];
  const pin = before === null ? (await sql.query<Row>(`${SELECT} and s.pinned_at is not null and not s.gone order by s.pinned_at desc limit 1`, [me.id]))[0] : undefined;
  return {
    ...(await fireBack(sql)),
    pinned: pin ? said(pin) : null,
    said: rows.map(said).sort((a, b) => a.id - b.id),
    rev: Math.max(after ?? 0, ...rows.map((r) => Number(r.rev))),
    here: { n: Number(here[0]?.n ?? 0) + 1, faces: here.map((h) => { const look = readLook(h.page); return { u: h.username, name: readProfile(h.profile).callName, mini: look.mini, face: faceFor(look, h.face) }; }) },
  };
}
/** Adds a message. `woke` is true when Tyrone should answer it. */
export async function speak(sql: Sql, me: Account, raw: unknown, to: unknown, more: { media?: string | null; sticker?: string | null; gif?: unknown } = {}): Promise<{ id: number; woke: boolean } | null> {
  const body = readFire(raw);
  const media = more.media ? ((await sql.query<{ id: string }>("select id from squad_media where id = $1 and account_id = $2", [more.media, me.id]))[0]?.id ?? null) : null;
  const sticker = more.sticker ? ((await sql.query<{ id: string }>("update squad_sticker set used = used + 1 where id = $1 and not gone returning id", [more.sticker]))[0]?.id ?? null) : null;
  const gif = media || sticker ? null : readGif(more.gif);
  if (!body && !(typeof raw === "string" && !raw.trim() && (media || sticker || gif))) return null;
  const re = typeof to === "number" && Number.isInteger(to) ? (await sql.query<{ id: string; tyrone: boolean }>("select id::text, account_id is null as tyrone from squad_say where id = $1 and not gone", [to]))[0] : undefined;
  // He keeps listening to whoever he just answered, as long as nobody else has spoken since.
  const last = (await sql.query<{ tyrone: boolean; to: string | null; fresh: boolean }>(
    "select s.account_id is null as tyrone, (select q.account_id::text from squad_say q where q.id = s.answers) as to, s.at > now() - interval '3 minutes' as fresh from squad_say s where not s.gone order by s.id desc limit 1"))[0];
  const talking = Boolean(last?.tyrone && last.fresh && last.to === me.id && !re);
  const row = (await sql.query<{ id: string }>("insert into squad_say (account_id, body, reply_to, media_id, sticker_id, gif) values ($1, $2, $3, $4, $5, $6::jsonb) returning id::text", [me.id, body, re ? Number(re.id) : null, media, sticker, gif && JSON.stringify(gif)]))[0];
  return { id: Number(row.id), woke: Boolean(body) && summons(body, { toTyrone: Boolean(re?.tyrone), talking }) };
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
/** Saves him a seat. Null if that message isn't theirs, is old, or he's already on it. */
export async function seat(sql: Sql, me: Account, id: number): Promise<{ id: number; asked: string; photos: Seen[]; before: Heard[] } | null> {
  const q = (await sql.query<{ body: string; photo: string | null; re: string | null }>("select body, media_id::text as photo, reply_to::text as re from squad_say where id = $1 and account_id = $2 and not gone and at > now() - interval '2 minutes'", [id, me.id]))[0];
  if (!q) return null;
  const row = (await sql.query<{ id: string }>("insert into squad_say (account_id, reply_to, answers, thinking) values (null, $1, $1, true) on conflict do nothing returning id::text", [id]))[0];
  if (!row) return null;
  const before = (await sql.query<{ id: string; name: string | null; body: string; photo: string | null; what: string | null; sticker: string | null; gif: unknown }>(
    `select s.id::text, a.profile ->> 'callName' as name, s.body, coalesce(s.media_id, k.media_id)::text as photo, coalesce(m.mime, case when k.id is not null then 'image/' end) as what, k.name as sticker, s.gif
     from squad_say s left join squad_account a on a.id = s.account_id left join squad_media m on m.id = s.media_id left join squad_sticker k on k.id = s.sticker_id and not k.gone
     where (s.id < $1 and s.id > $1 - 400 or s.id = $2::bigint) and not s.gone and (s.body <> '' or s.media_id is not null or k.id is not null or s.gif is not null) and (a.id is null or not a.banned) order by s.id desc limit 19`, [id, q.re])).reverse();
  const pic = (b: (typeof before)[number]) => Boolean(b.photo && b.what?.startsWith("image/"));
  const sure = aboutPicture(q.body);
  // What they're talking about: the picture they sent or replied to, else the last few that went by if it sounds like that's what they mean.
  const near = before.filter(pic);
  const re = near.find((b) => b.id === q.re);
  const photos: Seen[] = q.photo ? [{ id: q.photo, name: me.profile.callName }] : re ? [{ id: re.photo!, name: re.name ?? "Tyrone" }] : near.slice(-3).filter((b) => sure === 2 || (sure === 1 && before.indexOf(b) >= before.length - 6)).map((b) => ({ id: b.photo!, name: b.name ?? "Tyrone" }));
  const words = (b: (typeof before)[number]) => [readGif(b.gif) ? `(sent the GIF "${gifTitle(readGif(b.gif)!)}")` : b.sticker ? `(sent the sticker "${b.sticker}")` : pic(b) ? "(sent a picture)" : b.photo ? "(sent a voice message)" : "", b.name === null ? pullLooked(b.body).said : b.body].filter(Boolean).join(" ");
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
export async function settle(sql: Sql, id: number, body: string) {
  const { text, gif } = pullGif(body);
  await sql.query("update squad_say set body = $2, gif = $3::jsonb, thinking = false, gone = ($2 = '' and $3::jsonb is null), rev = nextval('squad_say_rev') where id = $1", [id, text.slice(0, 4000), gif && JSON.stringify(gif)]);
}
export async function mark(sql: Sql, me: Account, id: number, m: Mark, on: boolean) {
  const did = on
    ? await sql.query("insert into squad_say_mark (say_id, account_id, mark) select id, $2, $3 from squad_say where id = $1 and not gone on conflict do nothing returning say_id", [id, me.id, m])
    : await sql.query("delete from squad_say_mark where say_id = $1 and account_id = $2 and mark = $3 returning say_id", [id, me.id, m]);
  if (did.length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where id = $1", [id]);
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
  return Boolean(body) && (await sql.query("update squad_say set body = $3, edited = true, rev = nextval('squad_say_rev') where id = $1 and account_id = $2 and not gone and at > now() - interval '1 hour' returning id", [id, me.id, body])).length > 0;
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
  return (await sql.query("insert into squad_sticker (account_id, media_id, name) select $1, id, $3 from squad_media where id = $2 and account_id = $1 and mime like 'image/%' returning id", [me.id, media, n])).length > 0;
}
export async function dropSticker(sql: Sql, me: Account, id: string) {
  const did = await sql.query("update squad_sticker set gone = true where id = $1 and (account_id = $2 or $3) returning id", [id, me.id, me.owner]);
  if (did.length) await sql.query("update squad_say set rev = nextval('squad_say_rev') where sticker_id = $1", [id]);
  return did.length > 0;
}
/** Every picture and file still up at the campfire, newest first. */
export async function shared(sql: Sql, me: Account, before: number | null): Promise<Said[]> {
  return (await sql.query<Row>(`${SELECT} and s.media_id is not null and not s.gone and ($2::bigint is null or s.id < $2::bigint) and exists (select 1 from squad_media x where x.id = s.media_id and (x.mime like 'image/%' or x.mime like 'video/%' or x.name <> '')) order by s.id desc limit 60`, [me.id, before])).map(said);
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
