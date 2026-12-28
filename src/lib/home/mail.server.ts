import { randomInt, timingSafeEqual } from "node:crypto";
import type { Sql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { sha } from "./accounts.server";
import type { Lang } from "./settings";

/** Codes by email, through Resend. Without RESEND_API_KEY the site simply never asks for one. */
export const mailOn = () => Boolean(env("RESEND_API_KEY"));
export const mailFrom = () => env("MAIL_FROM") || "Tyrone at Moon Squad <tyrone@thehollowrealm.com>";
type Why = "verify" | "reset";
const WORDS: Record<Lang, Record<Why, [subject: string, line: string]> & { end: string }> = {
  en: { verify: ["is your Moon Squad code", "Type this in and I'll know that address is yours, partner."], reset: ["gets you back in", "Somebody asked to change the password on your Moon Squad account. If that was you, here's the code."], end: "It works for 20 minutes. If you didn't ask for it, you can leave this alone." },
  es: { verify: ["es tu código de Moon Squad", "Escríbelo y sabré que esa dirección es tuya, compa."], reset: ["te deja entrar otra vez", "Alguien pidió cambiar la contraseña de tu cuenta de Moon Squad. Si fuiste tú, aquí está el código."], end: "Sirve durante 20 minutos. Si no lo pediste, no hagas nada." },
  fr: { verify: ["est ton code Moon Squad", "Tape-le et je saurai que cette adresse est à toi, partenaire."], reset: ["te fait rentrer", "Quelqu'un a demandé à changer le mot de passe de ton compte Moon Squad. Si c'était toi, voici le code."], end: "Il marche pendant 20 minutes. Si tu n'as rien demandé, ignore ce message." },
};
/** Somebody's own words, safe to put in an email. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function post(to: string, subject: string, text: string, html: string, send: typeof fetch = fetch): Promise<boolean> {
  try {
    const r = await send("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(9000), headers: { authorization: `Bearer ${env("RESEND_API_KEY")}`, "content-type": "application/json" }, body: JSON.stringify({ from: mailFrom(), to: [to], subject, text, html }) });
    if (!r.ok) console.error("[mail]", r.status, (await r.text().catch(() => "")).slice(0, 200));
    return r.ok;
  } catch (error) {
    console.error("[mail]", error instanceof Error ? error.message : "failed");
    return false;
  }
}
/** Sends a fresh code. If it can't be sent nothing's written down, so nobody's left waiting for one that isn't coming. */
export async function sendCode(sql: Sql, id: string, to: string, why: Why, lang: Lang = "en", send: typeof fetch = fetch): Promise<boolean> {
  if (!mailOn()) return false;
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const w = WORDS[lang];
  const [subject, line] = w[why];
  const html = `<div style="margin:0;padding:32px 16px;background:#0a1636;font-family:Arial,Helvetica,sans-serif"><div style="max-width:440px;margin:0 auto;padding:28px;border-radius:24px;background:#fff3da;color:#1c0f1e;text-align:center"><div style="font-size:26px;font-weight:800">Moon Squad &#127769;</div><p style="font-size:17px;line-height:1.5">${line}</p><div style="margin:20px 0;padding:16px;border-radius:16px;background:#04160e;color:#8dffc0;font-size:34px;font-weight:800;letter-spacing:8px">${code}</div><p style="font-size:14px;line-height:1.5;color:#6d4a38">${w.end}</p></div></div>`;
  if (!(await post(to, `${code} ${subject}`, `${line}\n\n${code}\n\n${w.end}`, html, send))) return false;
  await sql.query("insert into squad_code (account_id, why, code_hash) values ($1, $2, $3) on conflict (account_id, why) do update set code_hash = excluded.code_hash, tries = 0, sent_at = now()", [id, why, sha(`${id}:${why}:${code}`)]);
  return true;
}
/** Six tries, twenty minutes, one use. */
export async function useCode(sql: Sql, id: string, why: Why, code: string): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return false;
  const r = (await sql.query<{ code_hash: string }>("update squad_code set tries = tries + 1 where account_id = $1 and why = $2 and tries < 6 and sent_at > now() - interval '20 minutes' returning code_hash", [id, why]))[0];
  if (!r || !timingSafeEqual(Buffer.from(r.code_hash), Buffer.from(sha(`${id}:${why}:${code}`)))) return false;
  await sql.query("delete from squad_code where account_id = $1 and why = $2", [id, why]);
  return true;
}
