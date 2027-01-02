import { createCipheriv, createECDH, createHmac, createPrivateKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import type { Sql } from "@/lib/db";
import { putSetting, setting } from "./accounts.server";

/**
 * "Brent's LIVE" on people's phones and computers, with no app and no outside service.
 * Web Push by the book: RFC 8291 for the message, RFC 8292 for the signature.
 */
type Keys = { pub: string; jwk: { kty: string; crv: string; x: string; y: string; d: string } };
export type Sub = { endpoint: string; p256dh: string; auth: string };

/** The site makes its own signing keys the first time it needs them. */
export async function pushKeys(sql: Sql): Promise<Keys> {
  const have = await setting<Keys>(sql, "push-keys");
  if (have) return have;
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = privateKey.export({ format: "jwk" }) as Keys["jwk"];
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]).toString("base64url");
  await sql.query("insert into squad_setting (name, value) values ('push-keys', $1::jsonb) on conflict (name) do nothing", [JSON.stringify({ pub, jwk })]);
  return (await setting<Keys>(sql, "push-keys"))!;
}

/** Only the real push services. Anything else could be someone aiming our server at a stranger. */
export function readSub(v: unknown): Sub | null {
  const s = (v ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof s.endpoint !== "string" || s.endpoint.length > 900) return null;
  let url: URL;
  try {
    url = new URL(s.endpoint);
  } catch {
    return null;
  }
  const good = url.protocol === "https:" && !url.port && /^(fcm\.googleapis\.com|web\.push\.apple\.com|(.+\.)?push\.services\.mozilla\.com|.+\.notify\.windows\.com)$/.test(url.hostname);
  const p256dh = String(s.keys?.p256dh ?? "");
  const auth = String(s.keys?.auth ?? "");
  return good && Buffer.from(p256dh, "base64url").length === 65 && Buffer.from(auth, "base64url").length === 16 ? { endpoint: s.endpoint, p256dh, auth } : null;
}
const mac = (key: Buffer, ...parts: (Buffer | string)[]) => parts.reduce((h, p) => h.update(p), createHmac("sha256", key)).digest();
export function seal(text: string, sub: Sub) {
  const them = Buffer.from(sub.p256dh, "base64url");
  const once = createECDH("prime256v1");
  const us = once.generateKeys();
  const salt = randomBytes(16);
  const one = Buffer.from([1]);
  const ikm = mac(mac(Buffer.from(sub.auth, "base64url"), once.computeSecret(them)), "WebPush: info\0", them, us, one);
  const prk = mac(salt, ikm);
  const c = createCipheriv("aes-128-gcm", mac(prk, "Content-Encoding: aes128gcm\0", one).subarray(0, 16), mac(prk, "Content-Encoding: nonce\0", one).subarray(0, 12));
  const body = Buffer.concat([c.update(text, "utf8"), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
  return Buffer.concat([salt, Buffer.from([0, 0, 16, 0, us.length]), us, body]);
}
export function pass(endpoint: string, keys: Keys, now = Date.now()) {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: "https://thehollowrealm.com" })}`;
  const sig = sign("sha256", Buffer.from(head), { key: createPrivateKey({ key: keys.jwk, format: "jwk" }), dsaEncoding: "ieee-p1363" });
  return `vapid t=${head}.${sig.toString("base64url")}, k=${keys.pub}`;
}

export async function savePush(sql: Sql, accountId: string, s: Sub) {
  await sql.query("insert into squad_push (endpoint, account_id, p256dh, auth) values ($1, $2, $3, $4) on conflict (endpoint) do update set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth", [s.endpoint, accountId, s.p256dh, s.auth]);
}
export async function dropPush(sql: Sql, accountId: string, endpoint: string) {
  await sql.query("delete from squad_push where account_id = $1 and endpoint = $2", [accountId, endpoint]);
}

const CALLS = ["Saddle up, partner. Brent's LIVE.", "I'll be damned, he's LIVE. Get over here.", "Porch light's on, partner. Brent just went LIVE.", "Drop what you're holding, unless it's a baby. Brent's LIVE."];
/** Tells everyone who asked to be told. At most once per LIVE, and never twice inside 90 minutes. */
export async function holler(sql: Sql, live: string, send: typeof fetch = fetch): Promise<number> {
  const mine = await sql.query(
    `insert into squad_setting (name, value) values ('last-holler', to_jsonb($1::text)) on conflict (name) do update set value = excluded.value, updated_at = now()
     where squad_setting.value <> excluded.value and squad_setting.updated_at < now() - interval '90 minutes' returning name`,
    [live],
  );
  if (!mine.length) return 0;
  const [keys, subs] = [await pushKeys(sql), await sql.query<Sub>("select p.endpoint, p.p256dh, p.auth from squad_push p join squad_account a on a.id = p.account_id where not a.banned")];
  const text = JSON.stringify({ title: "Moon Squad", body: CALLS[Math.floor(Math.random() * CALLS.length)], url: "https://www.tiktok.com/@fancybannock_/live" });
  return shout(sql, keys, subs, text, send);
}
/** The same words to a list of phones. Any that have been turned off are forgotten. */
async function shout(sql: Sql, keys: Keys, subs: Sub[], text: string, send: typeof fetch, ttl = 3600): Promise<number> {
  let sent = 0;
  for (let i = 0; i < subs.length; i += 40)
    await Promise.all(
      subs.slice(i, i + 40).map(async (s) => {
        try {
          const r = await send(s.endpoint, { method: "POST", headers: { Authorization: pass(s.endpoint, keys), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(ttl), Urgency: "high" }, body: new Uint8Array(seal(text, s)), signal: AbortSignal.timeout(8000) });
          if (r.ok) sent += 1;
          else if (r.status === 404 || r.status === 410) await sql.query("delete from squad_push where endpoint = $1", [s.endpoint]); // They turned it off.
        } catch {
          // One phone not answering shouldn't stop the rest.
        }
      }),
    );
  return sent;
}
/** Everybody who's asked for alerts but one, each in their own language. */
export async function everyPhone(sql: Sql, but: string, say: (lang: string) => { title: string; body: string; url: string }, send: typeof fetch = fetch, quiet = new Set<string>()): Promise<number> {
  const all = (await sql.query<Sub & { lang: string | null; id: string }>("select a.id::text as id, p.endpoint, p.p256dh, p.auth, a.settings ->> 'lang' as lang from squad_push p join squad_account a on a.id = p.account_id where not a.banned and a.id <> $1", [but])).filter((s) => !quiet.has(s.id));
  if (!all.length) return 0;
  const keys = await pushKeys(sql);
  let sent = 0;
  for (const lang of new Set(all.map((s) => s.lang ?? "en"))) sent += await shout(sql, keys, all.filter((s) => (s.lang ?? "en") === lang), JSON.stringify(say(lang)), send);
  return sent;
}
/** One person, on whatever they've switched alerts on for. `ttl` is how many seconds it's worth delivering for, and a `tag` keeps it from taking another alert's place. */
export async function tell(sql: Sql, accountId: string, what: { title: string; body: string; url: string; tag?: string }, send: typeof fetch = fetch, ttl?: number): Promise<number> {
  const subs = await sql.query<Sub>("select endpoint, p256dh, auth from squad_push where account_id = $1", [accountId]);
  return subs.length ? shout(sql, await pushKeys(sql), subs, JSON.stringify(what), send, ttl) : 0;
}

/** Brent's own LIVE switch, for when nothing is watching TikTok for him. Turns itself off after five hours. */
export type Switch = { on: boolean; at: number };
export const readSwitch = async (sql: Sql) => {
  const s = await setting<Switch>(sql, "live-switch");
  return s?.on && Date.now() - s.at < 5 * 3600_000 ? s : null;
};
export async function setSwitch(sql: Sql, on: boolean) {
  const at = Date.now();
  await putSetting(sql, "live-switch", { on, at } satisfies Switch);
  return on ? holler(sql, `switch-${at}`) : 0;
}
