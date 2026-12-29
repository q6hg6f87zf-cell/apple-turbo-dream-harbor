import { createHash, randomBytes } from "node:crypto";
import type { Sql } from "@/lib/db";
import { tied, type Account } from "./accounts.server";
import { lock, readDraw, readEntries, run, sha256, shown, type Deal, type Draw, type Entry, type Result, type Rule } from "./draws";
import { cheer } from "./fire.server";
import { tidy } from "./shape";

/** Draws anybody can run. The official ones are Brent's, and their winners are celebrated at the campfire. */
type Row = { id: string; account_id: string; username: string; host: string; owner: boolean; title: string; about: string; prize: string; style: Draw["style"]; knockout: boolean; winners: number; official: boolean; rule: Rule | null; seen: boolean; secret: string; seal: string; deal: Deal | null; again: number; sent: string | null; o: string; c: string | null; result: Result | null };
const COLS = "d.id, d.account_id, a.username, a.profile ->> 'callName' as host, a.is_owner as owner, d.title, d.about, d.prize, d.style, d.knockout, d.winners, d.official, d.seen, d.rule, d.secret, d.seal, d.deal, d.again, d.sent_at::text as sent, d.opened_at::text as o, d.closed_at::text as c, d.result from squad_draw d join squad_account a on a.id = d.account_id";
const iso = (v: string) => new Date(v).toISOString();
const draw = (r: Row, me: Account): Draw => ({ id: r.id, u: r.username, host: r.host, title: r.title, about: r.about, prize: r.prize, style: r.style, knockout: r.knockout, winners: r.winners, official: r.official, seen: r.seen, rule: r.rule && { ...r.rule, word: r.rule.word ?? "" }, seal: r.seal, deal: r.deal, sentAt: r.sent ? iso(r.sent) : null, openedAt: iso(r.o), closedAt: r.c ? iso(r.c) : null, result: r.result, mine: r.account_id === me.id });
/** `n` is the line itself, `maybe` somebody here it could well be. Both are for whoever runs the draw. */
export type Typed = Entry & { n: string; maybe?: { u: string; name: string } };
export type Close = { name: string; at?: string; coins: number };
export type OneDraw = { draw: Draw; typed: Typed[]; live: Entry[]; /** Sent something, not enough yet. */ close: Close[]; /** They did enough to get in, but there's no account here for them. Only for whoever runs it. */ away: { name: string; at?: string }[]; /** Which entry is yours. */ me: string; now: number; /** TikTok pictures, by @. */ pics: Record<string, string> };

export async function draws(sql: Sql, me: Account): Promise<Draw[]> {
  return (await sql.query<Row>(`select ${COLS} where not d.gone and not a.banned and (d.account_id = $1 or d.official or d.seen) order by d.closed_at is not null, coalesce(d.closed_at, d.opened_at) desc limit 80`, [me.id])).map((r) => {
    const d = draw(r, me);
    const you = d.deal?.entries.find((e) => e.id === idOf({ account: me.id, name: "" }))?.name;
    // The list only needs the headlines. Thousands of entries come along when one's opened.
    return { ...d, ...(you && { you: d.result?.winners.includes(you) ? "won" as const : "in" as const }), deal: d.deal && { ...d.deal, entries: [] }, result: d.result && { ...d.result, steps: [], balls: undefined } };
  });
}
const one = async (sql: Sql, id: string) => (await sql.query<Row>(`select ${COLS} where d.id = $1 and not d.gone`, [id]))[0];
/** One person, one id, however they got in: their account if they have one, else their TikTok, else the @ or the name that was typed. */
const idOf = (p: { account?: string | null; person?: string | null; handle?: string | null; name: string }) => createHash("sha256").update(p.account ? `a:${p.account}` : p.person ? `t:${p.person}` : p.handle ? `h:${p.handle}` : `n:${p.name.trim().toLowerCase()}`).digest("hex").slice(0, 12);
type Who = { name: string; handle: string | null; person: string | null; account: string | null; username: string | null };
const entry = (w: Who, tickets: number, live: boolean): Entry => ({ id: idOf(w), name: w.name, tickets, ...(w.handle && { at: w.handle }), ...(w.username && { u: w.username }), ...(live && { live }) });
// Somebody who's hiding still gets their entries. Their page just isn't pointed at.
const PAGE = "a.id::text as account, case when a.hidden then null else a.username end as username";
/**
 * Entries that came from a LIVE. Worked out from the ledger every time, so nothing can be missed or counted twice. People are told
 * apart by their TikTok account, never by their name, and each LIVE stands on its own. Gifts to others in the room don't count.
 */
async function fromLives(sql: Sql, r: Row): Promise<{ live: Entry[]; close: Close[]; away: { name: string; at?: string }[] }> {
  if (!r.rule) return { live: [], close: [], away: [] };
  const mine = r.owner ? "l.account_id is null and $1::uuid is not null" : "l.account_id = $1";
  const when = (c: string) => `${c} >= $2::timestamptz and ${c} < coalesce($3::timestamptz, now() + interval '1 minute')`;
  const live: Entry[] = [];
  const close = new Map<string, Close>();
  const { min, each, site = false } = r.rule;
  const away = new Map<string, { name: string; at?: string }>();
  /** Nobody to give it to: they're on TikTok, but not here. */
  const outside = (x: Who) => site && !x.account;
  const leave = (x: Who) => void away.set(x.person ?? x.name, { name: x.name, ...(x.handle && { at: x.handle }) });
  if (min) {
    const rows = await sql.query<Who & { coins: unknown }>(
      `with x as (select g.session_id, g.person_key, (array_agg(g.name order by g.at desc))[1] as name, max(g.handle) as handle, sum(g.coins) as coins from live_gift g join live_room l on l.session_id = g.session_id
         where g.to_name is null and g.coins > 0 and ${mine} and ${when("g.at")} and ($4 = '' or lower(g.gift) = lower($4)) group by g.session_id, g.person_key)
       select x.name, x.handle, x.person_key as person, x.coins, ${PAGE} from x left join squad_account a on ${tied("x.person_key")} and not a.banned order by x.coins desc`,
      [r.account_id, r.o, r.c, r.rule.gift]);
    for (const x of rows) {
      const coins = Number(x.coins);
      if (outside(x)) { if (coins >= min) leave(x); }
      else if (coins >= min) live.push(entry(x, each ? Math.floor(coins / min) : 1, true));
      else if ((close.get(x.person!)?.coins ?? 0) < coins) close.set(x.person!, { name: x.name, ...(x.handle && { at: x.handle }), coins });
    }
    const inIt = new Set(live.map((e) => e.id));
    for (const x of rows) if (inIt.has(idOf(x))) close.delete(x.person!);
  }
  const say = r.rule.word;
  if (say) {
    const rows = await sql.query<Who>(
      `with x as (select m.person_key, (array_agg(m.name order by m.at desc))[1] as name, max(m.handle) as handle from live_moment m join live_room l on l.session_id = m.session_id
         where m.kind = 'c' and not m.host and ${mine} and ${when("m.at")} and position(' ' || $4 || ' ' in ' ' || regexp_replace(lower(m.body), '[^[:alnum:]]+', ' ', 'g') || ' ') > 0 group by m.person_key)
       select x.name, x.handle, x.person_key as person, ${PAGE} from x left join squad_account a on ${tied("x.person_key")} and not a.banned limit 5000`,
      [r.account_id, r.o, r.c, say]);
    for (const x of rows) if (outside(x)) leave(x); else live.push(entry(x, 1, true));
  }
  return { away: [...away.values()], live, close: [...close.values()].sort((a, b) => b.coins - a.coins).slice(0, 12) };
}
/**
 * Names the host typed. An @ is a TikTok name, and it's matched to a person only when we're sure: they've been seen in a LIVE with it, or
 * an account here has proved it's theirs. Anything less is offered to the host as a "maybe" instead of guessed at.
 */
async function typedIn(sql: Sql, r: Row, host: boolean): Promise<Typed[]> {
  const rows = await sql.query<Who & { n: string; tickets: number; mu: string | null; mn: string | null }>(
    `select e.id::text as n, e.name, e.tickets, nullif(e.handle, '') as handle, p.person_key as person, ${PAGE}, m.username as mu, m.profile ->> 'callName' as mn
     from squad_entry e
     left join lateral (select x.person_key from (select person_key, updated_at as t from squad_person where handle = e.handle union all select person_key, last_at from live_guest where handle = e.handle) x where e.handle <> '' order by x.t desc limit 1) p on true
     left join lateral (select a.* from squad_account a where not a.banned and (a.id = e.account_id or (e.account_id is null and e.handle <> '' and (${tied("p.person_key")} or lower(a.proven) = e.handle))) order by a.person_key = p.person_key desc nulls last limit 1) a on true
     left join lateral (select q.username, q.profile from squad_account q where $2 and a.id is null and q.met_at is not null and not q.banned and not q.hidden and (lower(q.username) = coalesce(nullif(e.handle, ''), lower(e.name)) or (e.handle <> '' and lower(q.profile ->> 'tiktok') = e.handle) or lower(q.profile ->> 'callName') = lower(e.name)) order by lower(q.profile ->> 'tiktok') = e.handle desc nulls last limit 1) m on true
     where e.draw_id = $1 order by e.id`, [r.id, host]);
  return rows.map((x) => ({ ...entry(x, x.tickets, false), n: x.n, ...(x.mu && { maybe: { u: x.mu, name: x.mn ?? x.mu } }) }));
}
/** The draw and everybody in it. Once the list's locked, it's the locked list and nothing else. */
export async function entriesOf(sql: Sql, me: Account, id: string): Promise<OneDraw | null> {
  const r = await one(sql, id);
  if (!r || (r.account_id !== me.id && !r.official && !r.seen)) return null;
  const got = r.deal ? { live: [], close: [], away: [] } : await fromLives(sql, r);
  if (r.account_id !== me.id) got.away = [];
  const d = draw(r, me);
  const typed = r.deal ? [] : await typedIn(sql, r, r.account_id === me.id);
  // Kept beside the list and never in it, so a locked list stays exactly as it was locked.
  const ats = [...new Set([...typed, ...got.live, ...(d.deal?.entries ?? [])].flatMap((e) => (e.at && !e.u ? [e.at] : [])))].slice(0, 3000);
  const pics = ats.length ? Object.fromEntries((await sql.query<{ at: string; pic: string | null }>(`select distinct on (p.handle) p.handle as at, f.person_key || '.' || f.stamp as pic from squad_person p join live_face f on f.person_key = p.person_key where p.handle = any($1::text[]) order by p.handle, p.updated_at desc`, [ats])).map((x) => [x.at, x.pic ?? ""])) : {};
  return { draw: d, typed, ...got, me: idOf({ account: me.id, name: "" }), now: Date.now(), pics };
}
export async function newDraw(sql: Sql, me: Account, raw: Record<string, unknown>): Promise<string | null> {
  const d = readDraw(raw);
  if (!d) return null;
  const secret = randomBytes(32).toString("hex");
  return (await sql.query<{ id: string }>("insert into squad_draw (account_id, title, about, prize, style, knockout, winners, official, rule, seen, secret, seal) values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12) returning id",
    [me.id, d.title, d.about, d.prize, d.style, d.knockout, d.winners, d.official && me.owner, d.rule ? JSON.stringify(d.rule) : null, d.seen, secret, sha256(secret)]))[0].id;
}
const mineOpen = async (sql: Sql, me: Account, id: string) => { const r = await one(sql, id); return r && r.account_id === me.id && !r.result && !r.deal ? r : null; };
export async function editDraw(sql: Sql, me: Account, id: string, raw: Record<string, unknown>) {
  const r = await mineOpen(sql, me, id);
  const d = r && readDraw({ ...r, ...raw });
  if (!d) return false;
  await sql.query("update squad_draw set title = $2, about = $3, prize = $4, style = $5, knockout = $6, winners = $7, official = $8, rule = $9::jsonb, seen = $10 where id = $1", [id, d.title, d.about, d.prize, d.style, d.knockout, d.winners, d.official && me.owner, d.rule ? JSON.stringify(d.rule) : null, d.seen]);
  return true;
}
export async function addEntries(sql: Sql, me: Account, id: string, text: unknown) {
  if (!(await mineOpen(sql, me, id))) return false;
  const list = readEntries(text);
  if (!list.length) return false;
  await sql.query("insert into squad_entry (draw_id, name, tickets, handle) select $1, x.name, x.tickets, coalesce(x.at, '') from jsonb_to_recordset($2::jsonb) as x (name text, tickets integer, at text)", [id, JSON.stringify(list)]);
  return true;
}
export async function setEntry(sql: Sql, me: Account, id: string, entry: string, tickets: unknown) {
  if (!(await mineOpen(sql, me, id)) || !/^\d{1,15}$/.test(entry)) return false;
  const n = typeof tickets === "number" && tickets >= 1 && tickets <= 10_000 ? Math.trunc(tickets) : 0;
  await (n ? sql.query("update squad_entry set tickets = $3 where draw_id = $1 and id = $2", [id, entry, n]) : sql.query("delete from squad_entry where draw_id = $1 and id = $2", [id, entry]));
  return true;
}
/** The host says who a typed name is. */
export async function linkEntry(sql: Sql, me: Account, id: string, n: string, u: unknown) {
  if (!(await mineOpen(sql, me, id)) || !/^\d{1,15}$/.test(n)) return false;
  return (await sql.query("update squad_entry e set account_id = (select a.id from squad_account a where a.username = $3 and a.met_at is not null and not a.banned) where e.draw_id = $1 and e.id = $2 returning e.id", [id, n, typeof u === "string" ? u : ""])).length > 0;
}
/** Closes the list and deals everybody their numbers, where everybody can see them, before anything's drawn. */
export async function lockDraw(sql: Sql, me: Account, id: string): Promise<Draw | "empty" | "many" | null> {
  const r = await mineOpen(sql, me, id);
  if (!r) return null;
  const all = (await entriesOf(sql, me, id))!;
  const deal = lock(r.style, [...all.typed, ...all.live].map(({ id: who, name, tickets, at, u, live }) => ({ id: who, name, tickets, ...(at && { at }), ...(u && { u }), ...(live && { live }) })), r.seal, r.again);
  if (typeof deal === "string") return deal;
  await sql.query("update squad_draw set deal = $2::jsonb where id = $1 and deal is null and result is null", [id, JSON.stringify(deal)]);
  return draw((await one(sql, id))!, me);
}
/** Somebody was forgotten. It opens up again, and the next deal says that it did. */
export async function reopenDraw(sql: Sql, me: Account, id: string) {
  return (await sql.query("update squad_draw set deal = null, again = again + 1 where id = $1 and account_id = $2 and deal is not null and result is null and not gone returning id", [id, me.id])).length > 0;
}
export async function runDraw(sql: Sql, me: Account, id: string): Promise<Draw | "empty" | "many" | null> {
  let r = await one(sql, id);
  if (!r || r.account_id !== me.id || r.result) return null;
  if (!r.deal) { const did = await lockDraw(sql, me, id); if (did === null || typeof did === "string") return did; r = (await one(sql, id))!; }
  const res = run(r, r.deal!, r.secret);
  // Drawn once. Two taps can't make two winners.
  await sql.query("update squad_draw set result = $2::jsonb, closed_at = now() where id = $1 and result is null", [id, JSON.stringify(res)]);
  return draw((await one(sql, id))!, me);
}
/** The host sent the prize, and says so where everybody can see. */
export async function sentPrize(sql: Sql, me: Account, id: string, on: boolean) {
  return (await sql.query("update squad_draw set sent_at = case when $3 then now() end where id = $1 and account_id = $2 and result is not null returning id", [id, me.id, on])).length > 0;
}
/** One that's locked or on right now, so the squad can be told to come and watch. */
export async function onNow(sql: Sql, me: Account): Promise<{ id: string; title: string; host: string; starts: string | null; official: boolean } | null> {
  const r = (await sql.query<Row>(`select ${COLS} where not d.gone and not a.banned and (d.official or d.seen or d.account_id = $1) and ((d.result is null and (d.deal ->> 'at')::timestamptz > now() - interval '20 minutes') or (d.result ->> 'starts')::timestamptz + make_interval(secs => (d.result ->> 'long')::int) > now()) order by d.official desc, d.result is not null desc, d.opened_at desc limit 1`, [me.id]))[0];
  return r ? { id: r.id, title: r.title, host: r.host, starts: r.result?.starts ?? null, official: r.official } : null;
}
/**
 * The winner goes up at the campfire once the wheel has stopped, not while it's still spinning. The page asks for it at the end
 * of the show; if that page was closed early, the regular round (town.server.ts) does it a couple of minutes later.
 */
export async function tellDraw(sql: Sql, id: string) {
  const r = await one(sql, id);
  if (!r?.official || !r.result || !shown(r.result, Date.now() + 3_000)) return false;
  const who = r.result.winners.join(", ");
  await cheer(sql, `draw:${id}`, { kind: "draw", name: who, what: r.title, more: r.prize }, `${r.title}: the winner is ${who}!${r.prize ? ` The prize: ${r.prize}.` : ""}`);
  return true;
}
/** Official draws that finished a while ago. `tellDraw` never says one twice. */
export const untold = async (sql: Sql) => (await sql.query<{ id: string }>("select id from squad_draw where official and not gone and closed_at between now() - interval '2 days' and now() - interval '2 minutes' and not exists (select 1 from squad_cheer c where c.key = 'draw:' || squad_draw.id)")).map((r) => r.id);
export async function dropDraw(sql: Sql, me: Account, id: string) {
  return (await sql.query("update squad_draw set gone = true where id = $1 and (account_id = $2 or $3) returning id", [id, me.id, me.owner])).length > 0;
}
/** Gifts seen lately, so a rule can be picked from a list instead of typed. */
export async function giftNames(sql: Sql, me: Account): Promise<string[]> {
  return (await sql.query<{ g: string }>(`select g.gift as g from live_gift g join live_room l on l.session_id = g.session_id where g.to_name is null and g.coins > 0 and ${me.owner ? "l.account_id is null and $1::uuid is not null" : "l.account_id = $1"} group by g.gift order by count(*) desc limit 60`, [me.id])).map((r) => tidy(r.g, 40));
}
