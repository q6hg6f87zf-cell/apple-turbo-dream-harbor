import { createHash } from "node:crypto";
import type { Sql } from "@/lib/db";
import atlas from "./atlas.json";
import { account, COLS, faceFor, FROM, type Account, type Row } from "./accounts.server";
import { countryName } from "./places";
import { GAMES, type Between, type Dot, type Profile, type Tie, type World } from "./shape";

/** The world map: where people's lights sit, and what's been counted between them. */

const A = atlas as unknown as { c: Record<string, [number, number]>; r: Record<string, Record<string, [number, number]>>; t: Record<string, Record<string, [number, number]>> };
const plain = (s: string) => s.normalize("NFKD").replace(/[^a-z0-9]/gi, "").toLowerCase();
const num = (v: unknown) => Number(v ?? 0);

/**
 * A spot for their light. Only as close as they chose to show, and always nudged off the mark by an amount that's fixed
 * for each person: about 10 km for a town, more for a region or a country. So it's near them, never on them.
 */
export function lightOf(id: string, p: Profile): { lat: number; lon: number; where: string } | null {
  const country = A.c[p.country];
  if (!country) return null;
  const showsRegion = p.show.includes("region") && Boolean(p.region);
  const town = p.show.includes("city") ? A.t[p.country]?.[plain(p.city.split(",")[0])] : undefined;
  const region = showsRegion ? A.r[p.country]?.[p.region] : undefined;
  const [lat, lon] = town ?? region ?? country;
  const h = createHash("sha256").update(`light:${id}`).digest();
  const angle = (h.readUInt16BE(0) / 65536) * Math.PI * 2;
  const far = Math.sqrt(0.25 + 0.75 * (h.readUInt16BE(2) / 65536)) * (town ? 0.12 : region ? 0.7 : 0.9);
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    lat: round(Math.max(-80, Math.min(80, lat + Math.sin(angle) * far))),
    lon: round(lon + (Math.cos(angle) * far) / Math.max(0.3, Math.cos((lat * Math.PI) / 180))),
    where: [p.show.includes("city") && p.city, showsRegion && p.region, countryName(p.country)].filter(Boolean).join(", "),
  };
}
export function apart(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const s = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.min(1, Math.sqrt(s))));
}

/** Every pair among these people, with what's been counted. One query, so the map stays quick. */
const PAIRS = `
  with who as (select * from unnest($1::uuid[], $2::text[]) as w (id, k)),
  met as (
    select a.id as a, b.id as b, count(*) as lives, max(least(x.last_at, y.last_at)) as last
    from who a join who b on a.id < b.id join live_visit x on x.person_key = a.k join live_visit y on y.person_key = b.k and y.session_id = x.session_id group by 1, 2),
  said as (select least(a.id, b.id) as a, greatest(a.id, b.id) as b, t.mentions, t.gifts from live_tie t join who a on a.k = t.a join who b on b.k = t.b),
  notes as (select least(from_id, to_id) as a, greatest(from_id, to_id) as b, count(*) as n from squad_note where from_id = any ($1) and to_id = any ($1) and from_id <> to_id group by 1, 2),
  fives as (select least(from_id, to_id) as a, greatest(from_id, to_id) as b, count(*) as n from squad_five where from_id = any ($1) and to_id = any ($1) group by 1, 2),
  pairs as (select a, b from met union select a, b from said union select a, b from notes union select a, b from fives)
  select p.a, p.b, coalesce(m.lives, 0) as lives, m.last::text as last, coalesce(s.mentions, 0) as mentions, coalesce(s.gifts, 0) as gifts, coalesce(n.n, 0) as notes, coalesce(f.n, 0) as fives
  from pairs p left join met m using (a, b) left join said s using (a, b) left join notes n using (a, b) left join fives f using (a, b)`;
type Pair = { a: string; b: string; lives: unknown; last: string | null; mentions: unknown; gifts: unknown; notes: unknown; fives: unknown };
const pairs = (sql: Sql, who: Account[]) => sql.query<Pair>(PAIRS, [who.map((w) => w.id), who.map((w) => w.personKey ?? "")]);
/** How bright a line is. Doing something together counts for more than being in the same room. */
const weight = (p: Pair) => 1 - Math.exp(-(num(p.lives) * 0.5 + num(p.mentions) * 1.2 + num(p.gifts) * 1.5 + num(p.notes) * 1.5 + num(p.fives) * 0.8) / 9);
const between = (p: Pair | undefined): Between | null => (p ? { lives: num(p.lives), last: p.last ? new Date(p.last).toISOString() : null, mentions: num(p.mentions), gifts: num(p.gifts), notes: num(p.notes), fives: num(p.fives) } : null);

export async function readWorld(sql: Sql, me: Account): Promise<World> {
  const rows = (await sql.query<Row>(`select ${COLS} from ${FROM} where a.met_at is not null and not a.banned order by (a.id = $1) desc, a.is_owner desc, a.seen_at desc limit 400`, [me.id])).map(account);
  const on = rows.flatMap((a) => {
    const at = a.profile.map === "on" ? lightOf(a.id, a.profile) : null;
    return at ? [{ a, at }] : [];
  });
  const place = new Map(on.map((o, i) => [o.a.id, i]));
  // Hiding from the boards hides your lines too.
  const ties = (await pairs(sql, on.map((o) => o.a).filter((a) => !a.hidden || a.id === me.id)))
    .map((p) => [place.get(p.a)!, place.get(p.b)!, Math.round(weight(p) * 100) / 100] as [number, number, number])
    .sort((x, y) => y[2] - x[2])
    .slice(0, 400);
  return {
    dots: on.map(({ a, at }): Dot => ({ u: a.username, name: a.profile.callName, ...at, ink: a.look.ink, mini: a.look.mini, face: faceFor(a.look, a.face), owner: a.owner, me: a.id === me.id })),
    ties,
    off: rows.length - on.length,
  };
}

export async function readTie(sql: Sql, me: Account, username: string): Promise<Tie | null> {
  const them = (await sql.query<Row>(`select ${COLS} from ${FROM} where a.username = $1 and a.met_at is not null and not a.banned`, [username])).map(account)[0];
  if (!them) return null;
  const everyone = (await sql.query<Row>(`select ${COLS} from ${FROM} where a.met_at is not null and not a.banned order by a.id in ($1, $2) desc, a.is_owner desc, a.seen_at desc limit 400`, [me.id, them.id])).map(account);
  const brent = everyone.find((a) => a.owner);
  const all = await pairs(sql, everyone.filter((a) => !a.hidden || a.id === me.id));
  const of = (x?: Account, y?: Account) => (x && y && x.id !== y.id ? all.find((p) => (p.a === x.id && p.b === y.id) || (p.a === y.id && p.b === x.id)) : undefined);
  const near = (x: Account) => new Map(all.flatMap((p) => (p.a === x.id ? [[p.b, weight(p)]] : p.b === x.id ? [[p.a, weight(p)]] : []) as [string, number][]));
  const [mine, theirs] = [near(me), near(them)];
  const both = them.id === me.id ? [] : everyone.filter((a) => mine.has(a.id) && theirs.has(a.id) && a.id !== me.id && a.id !== them.id).sort((x, y) => Math.min(mine.get(y.id)!, theirs.get(y.id)!) - Math.min(mine.get(x.id)!, theirs.get(x.id)!));
  const [p, q] = [me.profile, them.profile];
  const shows = (k: Profile["show"][number]) => p.show.includes(k) && q.show.includes(k);
  const same: string[] = [];
  if (me.id !== them.id) {
    if (shows("city") && p.country === q.country && plain(p.city) && plain(p.city) === plain(q.city)) same.push(`Both near ${q.city}`);
    else if (shows("region") && p.country === q.country && p.region && p.region === q.region) same.push(`Both in ${q.region}`);
    else if (p.country === q.country) same.push(`Both in ${countryName(q.country)}`);
    for (const g of GAMES) if (shows(g) && p.games[g] && q.games[g]) same.push(`Both on ${{ epic: "Fortnite", nintendo: "Nintendo", psn: "PlayStation", xbox: "Xbox", steam: "Steam", roblox: "Roblox" }[g]}`);
    if (me.look.pet && me.look.pet === them.look.pet) same.push("The same critter follows you both home");
  }
  const [l1, l2] = [p.map === "on" ? lightOf(me.id, p) : null, q.map === "on" ? lightOf(them.id, q) : null];
  return {
    you: between(of(me, them)), brent: brent && brent.id !== me.id ? between(of(brent, them)) : null, same,
    km: l1 && l2 && me.id !== them.id ? apart(l1, l2) : null,
    both: both.slice(0, 6).map((a) => ({ u: a.username, name: a.profile.callName, face: faceFor(a.look, a.face), mini: a.look.mini })),
    unlinked: !me.personKey ? "you" : !them.personKey ? "them" : null,
  };
}

// ---- faces ----
/** Reads a picture the page made. Checks what it really is, not what it says it is. */
export function readFace(v: unknown): { mime: "image/webp" | "image/jpeg"; body: Buffer } | null {
  const m = typeof v === "string" ? /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v) : null;
  if (!m) return null;
  const body = Buffer.from(m[2], "base64");
  const webp = body.subarray(0, 4).toString("latin1") === "RIFF" && body.subarray(8, 12).toString("latin1") === "WEBP";
  const jpeg = body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
  return body.length <= 400_000 && body.length >= 100 && (m[1] === "webp" ? webp : jpeg) ? { mime: m[1] === "webp" ? "image/webp" : "image/jpeg", body } : null;
}
export async function saveFace(sql: Sql, id: string, f: { mime: string; body: Buffer }) {
  const stamp = createHash("sha256").update(f.body).digest("hex").slice(0, 12);
  await sql.query("insert into squad_face (account_id, mime, body, stamp) values ($1, $2, decode($3, 'base64'), $4) on conflict (account_id) do update set mime = excluded.mime, body = excluded.body, stamp = excluded.stamp, flagged = false, updated_at = now()", [id, f.mime, f.body.toString("base64"), stamp]);
  return stamp;
}
export async function loadFace(sql: Sql, username: string) {
  const r = (await sql.query<{ mime: string; body: string }>("select f.mime, encode(f.body, 'base64') as body from squad_face f join squad_account a on a.id = f.account_id where a.username = $1 and not a.banned", [username]))[0];
  return r ? { mime: r.mime, body: new Uint8Array(Buffer.from(r.body, "base64")) } : null;
}
export async function dropFace(sql: Sql, username: string) {
  return (await sql.query("delete from squad_face where account_id = (select id from squad_account where username = $1) returning account_id", [username])).length > 0;
}
export async function flagFace(sql: Sql, username: string) {
  await sql.query("update squad_face set flagged = true where account_id = (select id from squad_account where username = $1)", [username]);
}
