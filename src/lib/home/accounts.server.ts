import { mayHang } from "./backdrop";
import { readWorn, rolesFor, WORN } from "./roles.server";
import { overhead } from "./overhead.server";
import { dayOf } from "./bag";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Sql } from "@/lib/db";
import { readPurse } from "./purse.server";
import { shownFan } from "./fan.server";
import { shown } from "./garden";
import { readSettings, type Settings } from "./settings";
import { kinLevels, namesOf } from "./growth";
import { habitsShown, readBond, readHabits } from "./habits";
import { NO_BIRTH, chart } from "./stars";
import { shownBirth, dress, outside, editProfile, missing, readLook, readProfile, SOCIALS, GAMES, type Folk, type Home, type Look, type Note, type Page, type Profile, type Standing } from "./shape";
import { shut, shutOut, tieWith } from "./friends.server";

/** Accounts, sessions and pages: every query for them, in one place. Takes `sql` so the tests can run it on a real database. */

export const COOKIE = "ms_home";
const DAYS = 90;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const num = (v: unknown) => Number(v ?? 0);

// ---- passwords ----
const COST = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(password, salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `s1$${salt.toString("base64url")}$${(await derive(password, salt)).toString("base64url")}`;
}
export async function checkPassword(password: string, stored: string) {
  const [v, salt, hash] = stored.split("$");
  if (v !== "s1" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64url");
  const got = await derive(password, Buffer.from(salt, "base64url"));
  return want.length === got.length && timingSafeEqual(want, got);
}
/** Checked when there's no such account, so a wrong email takes as long as a wrong password. */
const NOBODY = "s1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
/** The spare key: 80 random bits, in letters nobody mixes up. */
function newKey() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const s = [...randomBytes(16)].map((b) => abc[b % 32]).join("");
  return { shown: s.match(/.{4}/g)!.join("-"), hash: sha(`key:${s}`) };
}

// ---- tries ----
/** True while there are tries left. Works across every server the site runs on. */
export async function allow(sql: Sql, key: string, max: number, minutes: number) {
  const rows = await sql.query<{ n: unknown }>(
    `insert into squad_try as t (key, n, resets_at) values ($1, 1, now() + make_interval(mins => $2::int))
     on conflict (key) do update set n = case when t.resets_at < now() then 1 else t.n + 1 end,
       resets_at = case when t.resets_at < now() then excluded.resets_at else t.resets_at end
     returning n`,
    [sha(key), minutes],
  );
  if (Math.random() < 0.02) await sql.query("delete from squad_try where resets_at < now() - interval '1 day'");
  return num(rows[0].n) <= max;
}
/** How many so far, without adding one. */
export const tried = async (sql: Sql, key: string) => num((await sql.query<{ n: unknown }>("select n from squad_try where key = $1 and resets_at > now()", [sha(key)]))[0]?.n);

// ---- sessions ----
/** `keep` is "Keep me signed in": 90 days that start over whenever they come back. Without it, the browser forgets them when it closes. */
export async function openSession(sql: Sql, accountId: string, keep = true) {
  const token = randomBytes(32).toString("base64url");
  await sql.query("insert into squad_session (token_hash, account_id, expires_at, keep) values ($1, $2, now() + make_interval(days => $3::int), $4)", [sha(token), accountId, keep ? DAYS : 1, keep]);
  await sql.query("delete from squad_session where expires_at < now()");
  return token;
}
/** They came back, so the clock starts over. Returns `keep` when the cookie is due for a fresh date too. */
export async function renewSession(sql: Sql, token: string): Promise<boolean | null> {
  const rows = await sql.query<{ keep: boolean }>(
    `update squad_session set expires_at = now() + case when keep then interval '${DAYS} days' else interval '1 day' end
     where token_hash = $1 and expires_at < now() + case when keep then interval '${DAYS - 1} days' else interval '20 hours' end returning keep`,
    [sha(token)],
  );
  return rows[0]?.keep ?? null;
}
export const sessionCookie = (token: string, secure = true, keep = true) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${!token ? "; Max-Age=0" : keep ? `; Max-Age=${DAYS * 86400}` : ""}${secure ? "; Secure" : ""}`;
export const tokenOf = (request: Request) => /(?:^|;\s*)ms_home=([\w-]{43})(?:;|$)/.exec(request.headers.get("cookie") ?? "")?.[1] ?? "";
export async function closeSession(sql: Sql, token: string) {
  if (token) await sql.query("delete from squad_session where token_hash = $1", [sha(token)]);
}

export type Account = { id: string; username: string; owner: boolean; hidden: boolean; discordId: string | null; personKey: string | null; profile: Profile; look: Look; met: boolean; face?: string; claim: string; settings: Settings; proven: string; email: string; emailOk: boolean; hasPassword: boolean };
type Row = { id: string; username: string; is_owner: boolean; hidden: boolean; discord_id: string | null; person_key: string | null; profile: unknown; page: unknown; met: boolean; face: string | null; claim: string; settings: unknown; proven: string; email: string | null; email_ok: boolean; has_password: boolean };
export const COLS = "a.id, a.username, a.is_owner, a.hidden, a.discord_id, coalesce(a.person_key, m.person_key) as person_key, a.profile, a.page, a.met_at is not null as met, a.claim, a.settings, a.proven, a.email, a.email_ok, a.pass_hash is not null as has_password, (select f.stamp from squad_face f where f.account_id = a.id) as face";
export const FROM = "squad_account a left join squad_member m on m.discord_id = a.discord_id and m.active";
export type { Row };
/** Joins an account `a` to a TikTok person: the one they proved, or the one Discord has for them if they never needed to. */
export const tied = (key: string) => `(a.person_key = ${key} or (a.person_key is null and a.discord_id is not null and exists (select 1 from squad_member m where m.discord_id = a.discord_id and m.active and m.person_key = ${key})))`;
/** What to show next to a name: their photo if they chose it, else their mini. */
export const faceFor = (look: Look, face: string | null | undefined) => (look.show === "photo" && face ? face : undefined);
export const account = (r: Row): Account => ({ id: r.id, username: r.username, owner: r.is_owner, hidden: r.hidden, discordId: r.discord_id, personKey: r.person_key, profile: readProfile(r.profile), look: readLook(r.page), met: r.met, face: r.face ?? undefined, claim: r.person_key ? "" : r.claim, settings: readSettings(r.settings), proven: r.proven, email: r.email ?? "", emailOk: r.email_ok, hasPassword: r.has_password });

export async function whoIs(sql: Sql, token: string): Promise<Account | null> {
  if (!token) return null;
  const rows = await sql.query<Row>(`select ${COLS} from squad_session s join ${FROM} on true where s.token_hash = $1 and a.id = s.account_id and s.expires_at > now() and not a.banned`, [sha(token)]);
  return rows[0] ? account(rows[0]) : null;
}

// ---- the door ----
export async function join(sql: Sql, d: { email: string; username: string; password: string }): Promise<{ id: string; key: string } | "email" | "username"> {
  const key = newKey();
  const hash = await hashPassword(d.password);
  // Somebody typed this address, never proved it and never came in. It isn't theirs to sit on.
  await sql.query("delete from squad_account where email = $1 and not email_ok and met_at is null and created_at < now() - interval '1 hour'", [d.email]);
  const rows = await sql.query<{ id: string }>("insert into squad_account (email, username, pass_hash, key_hash) values ($1, $2, $3, $4) on conflict do nothing returning id", [d.email, d.username, hash, key.hash]);
  if (rows[0]) return { id: rows[0].id, key: key.shown };
  return (await sql.query("select 1 from squad_account where username = $1", [d.username])).length ? "username" : "email";
}
/** `who` is an email or a username. */
export async function enter(sql: Sql, who: string, password: string): Promise<string | null> {
  const rows = await sql.query<{ id: string; pass_hash: string; banned: boolean }>("select id, coalesce(pass_hash, '') as pass_hash, banned from squad_account where email = $1 or username = $1", [who]);
  const good = await checkPassword(password, rows[0]?.pass_hash || NOBODY);
  if (!good || !rows[0] || rows[0].banned) return null;
  await sql.query("update squad_account set seen_at = now() where id = $1", [rows[0].id]);
  return rows[0].id;
}
/** A new password for whoever holds the spare key. Uses the key up, hands back a fresh one, and logs every other device out. */
export async function recover(sql: Sql, email: string, key: string, password: string): Promise<{ id: string; key: string } | null> {
  const next = newKey();
  const hash = await hashPassword(password);
  const rows = await sql.query<{ id: string }>("update squad_account set pass_hash = $3, key_hash = $4 where email = $1 and key_hash = $2 and not banned returning id", [email, sha(`key:${key}`), hash, next.hash]);
  if (!rows[0]) return null;
  await sql.query("delete from squad_session where account_id = $1", [rows[0].id]);
  return { id: rows[0].id, key: next.shown };
}
/** Discord's own login vouches for them. `username` is only needed the first time. */
export async function enterDiscord(sql: Sql, discordId: string, username: string): Promise<{ id: string; fresh: boolean } | "username" | "taken" | "banned"> {
  const was = (await sql.query<{ id: string; banned: boolean }>("select id, banned from squad_account where discord_id = $1", [discordId]))[0];
  if (was) {
    if (was.banned) return "banned";
    await sql.query("update squad_account set seen_at = now() where id = $1", [was.id]);
    return { id: was.id, fresh: false };
  }
  if (!username) return "username";
  const made = await sql.query<{ id: string }>("insert into squad_account (username, discord_id, key_hash) values ($1, $2, $3) on conflict do nothing returning id", [username, discordId, newKey().hash]);
  return made[0] ? { id: made[0].id, fresh: true } : "taken";
}
export const byEmail = async (sql: Sql, email: string) => (await sql.query<{ id: string }>("select id from squad_account where email = $1 and email_ok and not banned", [email]))[0]?.id ?? null;
/** A new password, and every other device logged out. Hands back a fresh spare key. */
export async function newPassword(sql: Sql, id: string, password: string, stay = ""): Promise<string> {
  const next = newKey();
  await sql.query("update squad_account set pass_hash = $2, key_hash = $3 where id = $1", [id, await hashPassword(password), next.hash]);
  await sql.query("delete from squad_session where account_id = $1 and token_hash <> $2", [id, stay ? sha(stay) : ""]);
  return next.shown;
}
export const rightPassword = async (sql: Sql, id: string, password: string) => { const h = (await sql.query<{ pass_hash: string | null }>("select pass_hash from squad_account where id = $1", [id]))[0]?.pass_hash; return Boolean(h) && checkPassword(password, h!); };
export const setEmail = async (sql: Sql, id: string, email: string) => { try { return (await sql.query("update squad_account set email = $2, email_ok = false where id = $1 returning id", [id, email])).length > 0; } catch { return false; } };
export const provedEmail = (sql: Sql, id: string) => sql.query("update squad_account set email_ok = true where id = $1", [id]);
export const awaitingCode = async (sql: Sql, a: Account) => Boolean(a.email && !a.emailOk && (await sql.query("select 1 from squad_code where account_id = $1 and why = 'verify'", [a.id])).length);
/** Everything goes at once, files too. Only their number is written down, so no copy from before today can ever bring them back. */
export async function leaveForGood(sql: Sql, id: string) {
  const files = (await sql.query<{ kept: string }>("select kept from squad_media where account_id = $1 and kept <> ''", [id])).map((f) => f.kept);
  await sql.query("insert into squad_gone (what, id) values ('account', $1) on conflict do nothing", [id]);
  await sql.query("delete from squad_account where id = $1", [id]);
  if (files.length) await sql.query("update squad_scrap set at = 'epoch' where path = any($1::text[])", [files]);
}

// ---- you ----
export async function saveProfile(sql: Sql, a: Account, change: unknown): Promise<{ ok: true; profile: Profile; missing: string | null } | { ok: false; field: string }> {
  const r = editProfile(a.profile, change);
  if (!r.ok) return r;
  const gap = missing(r.value);
  if (a.met && gap && gap !== missing(a.profile)) return { ok: false, field: gap }; // Once you're in, the must-haves stay filled.
  await sql.query("update squad_account set profile = $2::jsonb where id = $1", [a.id, JSON.stringify(r.value)]);
  return { ok: true, profile: r.value, missing: gap };
}
/** Tyrone lets them through. Refuses while an answer is missing. */
export async function meet(sql: Sql, a: Account): Promise<string | null> {
  const gap = missing(a.profile);
  if (!gap && (await awaitingCode(sql, a))) return "mail";
  if (!gap) await sql.query("update squad_account set met_at = coalesce(met_at, now()) where id = $1", [a.id]);
  return gap;
}
export async function saveLook(sql: Sql, a: Account, look: unknown) {
  const v = dress(readLook(look), (await readPurse(sql, a)).stats);
  await sql.query("update squad_account set page = $2::jsonb || coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(coalesce(squad_account.page, '{}'::jsonb)) e where e.key in ('tyroneDigest', 'tyroneRecap')), '{}'::jsonb) where id = $1", [a.id, JSON.stringify(v)]);
  return v;
}
export async function setHidden(sql: Sql, a: Account, hidden: boolean) {
  await sql.query("update squad_account set hidden = $2 where id = $1", [a.id, hidden]);
  if (a.discordId) await sql.query("update squad_member set hidden = $2, updated_at = now() where discord_id = $1", [a.discordId, hidden]);
}
/** Changes only what's named, so two tabs saving different things don't undo each other. */
export async function saveSettings(sql: Sql, a: Account, c: unknown) {
  const next = readSettings({ ...a.settings, ...(c && typeof c === "object" ? c : {}) });
  const hung = [next.wallHome, next.wallChat, next.wallFire];
  if (hung.some((b) => b && b.k !== "moon")) {
    const { stats } = await readPurse(sql, a);
    for (const k of ["wallHome", "wallChat", "wallFire"] as const) if (next[k] && !mayHang(next[k]!, stats)) next[k] = null;
  }
  await sql.query("update squad_account set settings = $2::jsonb where id = $1", [a.id, JSON.stringify(next)]);
  // A picture sent up only to be a wallpaper goes with the wallpaper, unless Brent's hung it at the campfire.
  const was = [a.settings.wallHome, a.settings.wallChat, a.settings.wallFire].flatMap((b) => b?.photo ?? []);
  const now = hung.flatMap((b) => b?.photo ?? []);
  const loose = was.filter((p) => !now.includes(p) && /^[0-9a-f-]{36}$/.test(p));
  if (loose.length) await sql.query("delete from squad_media m where m.id = any($1::uuid[]) and m.account_id = $2 and m.paper and not exists (select 1 from squad_setting s where s.name = 'fire-back' and s.value -> 'back' ->> 'photo' = m.id::text)", [loose, a.id]);
  return next;
}
/** `discordId` must come from Discord's own login, never from the browser. */
export async function linkDiscord(sql: Sql, id: string, discordId: string) {
  const rows = await sql.query("update squad_account set discord_id = $2 where id = $1 and not exists (select 1 from squad_account where discord_id = $2 and id <> $1) returning id", [id, discordId]);
  return rows.length > 0;
}
export async function makeOwner(sql: Sql, id: string) {
  await sql.query("update squad_account set is_owner = true where id = $1", [id]);
}

export async function standingOf(sql: Sql, personKey: string | null): Promise<Standing | null> {
  if (!personKey) return null;
  const [ranks, ahead] = await Promise.all([
    sql.query<{ period: string; points: unknown; lives: unknown; rank: unknown }>(
      `select * from (select period, person_key, points, lives, rank() over (partition by period order by points desc) as rank
         from squad_board_row where period in ('week', 'all') and points > 0) x where person_key = $1`,
      [personKey],
    ),
    sql.query<{ n: unknown }>(
      `select count(distinct r.person_key) as n from squad_board_row r
         where r.period = 'all' and r.points > coalesce((select points from squad_board_row where period = 'all' and person_key = $1), 0)
           and (exists (select 1 from squad_member m where m.person_key = r.person_key) or exists (select 1 from squad_account a where a.person_key = r.person_key))`,
      [personKey],
    ),
  ]);
  const all = ranks.find((r) => r.period === "all");
  const week = ranks.find((r) => r.period === "week");
  return all ? { points: num(all.points), lives: num(all.lives), rank: num(all.rank), squadRank: num(ahead[0]?.n) + 1, week: week ? { points: num(week.points), rank: num(week.rank) } : null } : null;
}
export async function readHome(sql: Sql, a: Account): Promise<Home> {
  if (!a.met) return { state: "new", username: a.username, profile: a.profile, ...((await awaitingCode(sql, a)) && { mail: a.email }) };
  const [shut, standing, memories] = await Promise.all([
    shutOut(sql, a),
    standingOf(sql, a.personKey),
    a.discordId ? sql.query<{ id: string; claim: string }>("select id, claim from hollow_tyrone_memory where discord_id = $1 order by created_at desc limit 50", [a.discordId]) : Promise.resolve([]),
  ]);
  return { state: "in", username: a.username, owner: a.owner, profile: a.profile, look: a.look, hidden: a.hidden, discord: Boolean(a.discordId), face: a.face, claim: a.claim, proven: a.proven, starKey: a.personKey ?? sha(a.id).slice(0, 18), standing, memories, shut, settings: a.settings, spot: overhead(a.profile), roles: await rolesFor(sql, a.id), mail: { to: a.email, ok: a.emailOk, on: Boolean(process.env.RESEND_API_KEY?.trim()) }, password: a.hasPassword, stars: chart(a.profile.birth) };
}

// ---- pages ----
/** Somebody who's in and has said hello, by their handle. */
export async function memberCalled(sql: Sql, username: string): Promise<Account | null> {
  const r = await sql.query<Row>(`select ${COLS} from ${FROM} where a.username = $1 and a.met_at is not null and not a.banned`, [username]);
  return r[0] ? account(r[0]) : null;
}
export async function readPage(sql: Sql, viewer: Account, username: string): Promise<Page | null> {
  const rows = await sql.query<Row & { since: string }>(`select ${COLS}, a.met_at::text as since from ${FROM} where a.username = $1 and a.met_at is not null and not a.banned`, [username]);
  if (!rows[0]) return null;
  const a = account(rows[0]);
  const show = new Set(a.profile.show);
  const today = dayOf(Date.now());
  const [tie, standing, fives, notes, guests, out, purse, roles, fan] = await Promise.all([
    tieWith(sql, viewer, a.id, a.settings),
    standingOf(sql, a.hidden && a.id !== viewer.id ? null : a.personKey),
    sql.query<{ n: unknown; mine: boolean | null }>("select count(*) as n, bool_or(from_id = $2 and on_day = current_date) as mine from squad_five where to_id = $1", [a.id, viewer.id]),
    sql.query<{ id: string; username: string; profile: unknown; page: unknown; body: string; at: string; mine: boolean; face: string | null }>(
      `select n.id, f.username, f.profile, f.page, n.body, n.created_at::text as at, (select x.stamp from squad_face x where x.account_id = f.id) as face, (n.from_id = $2 or n.to_id = $2) as mine
       from squad_note n join squad_account f on f.id = n.from_id where n.to_id = $1 and not f.banned order by n.created_at desc limit 40`,
      [a.id, viewer.id],
    ),
    sql.query<{ username: string; profile: unknown; page: unknown; habits: unknown; bond: unknown }>("select g.username, g.profile, g.page, p.bag -> 'habits' as habits, p.bag -> 'bond' as bond from squad_visit v join squad_account g on g.id = v.guest_id left join squad_purse p on p.account_id = g.id where v.host_id = $1 and v.day = $2 and not g.banned order by v.at limit 12", [a.id, today]),
    sql.query<{ here: boolean }>("select host_id = $2 as here from squad_visit where guest_id = $1 and day = $3", [viewer.id, a.id, today]),
    readPurse(sql, a),
    rolesFor(sql, a.id),
    shownFan(sql, a.hidden && a.id !== viewer.id ? null : a.personKey),
  ]);
  const links: Page["links"] = {};
  for (const k of SOCIALS) if (show.has(k) && a.profile[k]) links[k] = a.profile[k];
  for (const k of GAMES) if (show.has(k) && a.profile.games[k]) links[k] = a.profile.games[k];
  return {
    username: a.username, name: a.profile.callName, owner: a.owner, me: a.id === viewer.id, tie, face: faceFor(a.look, a.face), roles, look: { ...a.look, herd: outside(a.look, purse.stats) }, kin: kinLevels(purse.bag.kin, outside(a.look, purse.stats)), named: namesOf(purse.bag.named, outside(a.look, purse.stats)), trip: purse.bag.trip && purse.bag.trip.back > Date.now() ? purse.bag.trip.to : "",
    garden: shown(purse.bag.garden, Date.now(), today),
    from: { country: a.profile.country, region: show.has("region") ? a.profile.region : "", city: show.has("city") ? a.profile.city : "" },
    links, standing, ...(fan && { fan }), starKey: a.personKey ?? sha(a.id).slice(0, 18), ...shownBirth(a.profile), fives: num(fives[0]?.n), fived: Boolean(fives[0]?.mine),
    notes: notes.map((n): Note => ({ id: n.id, from: n.username, name: readProfile(n.profile).callName, mini: readLook(n.page).mini, face: faceFor(readLook(n.page), n.face), body: n.body, at: new Date(n.at).toISOString(), mine: n.mine || viewer.owner })),
    since: new Date(rows[0].since).toISOString(),
    ...(a.id === viewer.id ? { digest: pageNote((rows[0] as Row & { page?: Record<string, unknown> }).page?.tyroneDigest), recap: pageNote((rows[0] as Row & { page?: Record<string, unknown> }).page?.tyroneRecap) } : {}),
    habits: habitsShown(purse.bag.habits, purse.bag.bond, today),
    guests: guests.map((g) => ({ u: g.username, name: readProfile(g.profile).callName, mini: readLook(g.page).mini, habits: habitsShown(readHabits(g.habits), readBond(g.bond), today) })), out: !out[0] ? "" : out[0].here ? "here" : "away",
  };
}
function pageNote(v: unknown): { day: string; text: string } | undefined {
  const n = v as { day?: unknown; text?: unknown } | null | undefined;
  return n && typeof n.day === "string" && typeof n.text === "string" ? { day: n.day, text: n.text } : undefined;
}
export async function readFolks(sql: Sql, find = ""): Promise<Folk[]> {
  const rows = await sql.query<Row & { roles: unknown }>(
    `select ${COLS}, ${WORN} as roles from ${FROM} where a.met_at is not null and not a.banned
       and ($1 = '' or a.username like '%' || $1 || '%' or lower(a.profile ->> 'callName') like '%' || $1 || '%')
     order by a.is_owner desc, a.seen_at desc limit 120`,
    [find.toLowerCase().replace(/[%_\\]/g, "")],
  );
  return rows.map((r) => ({ ...account(r), roles: readWorn(r.roles) })).map((a) => ({ roles: a.roles, username: a.username, face: faceFor(a.look, a.face), name: a.profile.callName, country: a.profile.country, mini: a.look.mini, sky: a.look.sky, ink: a.look.ink, owner: a.owner }));
}
export const idOf = async (sql: Sql, username: string) => (await sql.query<{ id: string }>("select id from squad_account where username = $1 and met_at is not null and not banned", [username]))[0]?.id ?? null;
/** Everybody on the squad, for Brent's desk. */
export const everybody = async (sql: Sql): Promise<Account[]> => (await sql.query<Row>(`select ${COLS} from ${FROM} where a.met_at is not null and not a.banned order by a.seen_at desc limit 5000`)).map(account);
/** Somebody on the squad, by username. */
export async function byName(sql: Sql, username: string): Promise<Account | null> {
  const r = (await sql.query<Row>(`select ${COLS} from ${FROM} where a.username = $1 and a.met_at is not null and not a.banned`, [username]))[0];
  return r ? account(r) : null;
}
export async function giveFive(sql: Sql, from: Account, username: string) {
  const to = await idOf(sql, username);
  if (!to || to === from.id || (await shut(sql, from.id, to))) return false;
  await sql.query("insert into squad_five (from_id, to_id) values ($1, $2) on conflict do nothing", [from.id, to]);
  return true;
}
/** Their Georgie drops in for the day. One porch a day, whoever you are. */
export async function visit(sql: Sql, from: Account, username: string, day: string): Promise<"ok" | "nobody" | "already"> {
  const to = await idOf(sql, username);
  if (!to || to === from.id || (await shut(sql, from.id, to))) return "nobody";
  return (await sql.query("insert into squad_visit (guest_id, host_id, day) values ($1, $2, $3) on conflict do nothing returning day", [from.id, to, day])).length ? "ok" : "already";
}
export async function leaveNote(sql: Sql, from: Account, username: string, body: string) {
  const to = await idOf(sql, username);
  if (!to || (await shut(sql, from.id, to))) return false;
  await sql.query("insert into squad_note (to_id, from_id, body) values ($1, $2, $3)", [to, from.id, body]);
  return true;
}
/** The writer, the page's owner and Brent can each take a note down. */
export async function dropNote(sql: Sql, by: Account, id: string) {
  return (await sql.query("delete from squad_note where id = $1 and (from_id = $2 or to_id = $2 or $3) returning id", [id, by.id, by.owner])).length > 0;
}
export async function flagNote(sql: Sql, id: string) {
  await sql.query("update squad_note set flagged = true where id = $1", [id]);
}

// ---- Brent's desk ----
export async function readDesk(sql: Sql) {
  const [people, flagged, alerts, faces, said] = await Promise.all([
    sql.query<{ username: string; profile: unknown; met: boolean; banned: boolean; joined: string }>("select username, profile, met_at is not null as met, banned, created_at::text as joined from squad_account order by created_at desc limit 500"),
    sql.query<{ id: string; body: string; from: string; to: string }>(`select n.id, n.body, f.username as "from", t.username as "to" from squad_note n join squad_account f on f.id = n.from_id join squad_account t on t.id = n.to_id where n.flagged order by n.created_at desc limit 50`),
    sql.query<{ n: unknown }>("select count(distinct account_id) as n from squad_push"),
    sql.query<{ username: string; stamp: string }>("select a.username, f.stamp from squad_face f join squad_account a on a.id = f.account_id where f.flagged limit 50"),
    sql.query<{ id: string; body: string; from: string | null }>(`select s.id::text, s.body, a.username as "from" from squad_say s left join squad_account a on a.id = s.account_id where s.flagged and not s.gone order by s.id desc limit 50`),
  ]);
  return {
    people: people.map((p) => ({ username: p.username, met: p.met, banned: p.banned, joined: new Date(p.joined).toISOString(), profile: { ...readProfile(p.profile), birth: NO_BIRTH, pin: null } })),
    said: said.map((s) => ({ id: Number(s.id), body: s.body, from: s.from ?? "tyrone" })),
    flagged, faces, alerts: num(alerts[0]?.n),
  };
}
export async function setBanned(sql: Sql, username: string, banned: boolean) {
  const rows = await sql.query<{ id: string }>("update squad_account set banned = $2 where username = $1 and not is_owner returning id", [username, banned]);
  if (rows[0] && banned) await sql.query("delete from squad_session where account_id = $1", [rows[0].id]);
  return rows.length > 0;
}
export async function setting<T>(sql: Sql, name: string): Promise<T | null> {
  return (await sql.query<{ value: T }>("select value from squad_setting where name = $1", [name]))[0]?.value ?? null;
}
export async function putSetting(sql: Sql, name: string, value: unknown) {
  await sql.query("insert into squad_setting (name, value) values ($1, $2::jsonb) on conflict (name) do update set value = excluded.value, updated_at = now()", [name, JSON.stringify(value)]);
}
/** For Brent only: he can take a reserved name that nobody else is allowed to pick. */
export async function rename(sql: Sql, id: string, username: string) {
  const rows = await sql.query("update squad_account set username = $2 where id = $1 and not exists (select 1 from squad_account where username = $2) returning id", [id, username]);
  return rows.length > 0;
}
