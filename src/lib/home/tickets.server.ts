import type { Sql } from "@/lib/db";
import { faceFor, type Account } from "./accounts.server";
import { esc, mailOn, post } from "./mail.server";
import { tell } from "./push.server";
import { readLook, readProfile } from "./shape";
import { LOCKED, readWords, type Ask, type State, type Ticket } from "./tickets";

/** Tickets: somebody asks, Brent answers, and both can see where it's up to. */
type R = Record<string, unknown>;
const day = (v: unknown) => new Date(String(v)).toISOString();
const COLS = `t.id, t.kind, t.app, t.topic, t.about_name, t.body, t.media_id, t.device, t.state, t.desk_new, t.mine_new, t.contact, t.at::text as at, t.moved_at::text as moved,
  coalesce((select json_agg(json_build_object('desk', n.desk, 'body', n.body, 'at', n.at) order by n.id) from squad_ticket_note n where n.ticket_id = t.id), '[]'::json) as notes`;
const ticket = (r: R, desk: boolean): Ticket => ({
  id: String(r.id), kind: String(r.kind), app: String(r.app), topic: String(r.topic), about: String(r.about_name), body: String(r.body), media: r.media_id ? String(r.media_id) : null, device: String(r.device), state: r.state as State,
  fresh: Boolean(desk ? r.desk_new : r.mine_new), at: day(r.at), moved: day(r.moved), notes: ((typeof r.notes === "string" ? JSON.parse(r.notes) : r.notes) as Ticket["notes"]).map((n) => ({ ...n, at: day(n.at) })),
});
export async function openTicket(sql: Sql, me: Account, a: Ask): Promise<string> {
  const r = await sql.query<{ id: string }>(
    `insert into squad_ticket (account_id, kind, app, topic, about_name, body, media_id, device)
     values ($1, $2, $3, $4, $5, $6, (select id from squad_media where id = $7::uuid and account_id = $1 and mime like 'image/%'), $8) returning id`,
    [me.id, a.kind, a.app, a.topic, a.about, a.body, a.media, a.device]);
  return r[0].id;
}
export const myTickets = async (sql: Sql, me: Account): Promise<Ticket[]> => (await sql.query<R>(`select ${COLS} from squad_ticket t where t.account_id = $1 order by t.moved_at desc limit 40`, [me.id])).map((r) => ticket(r, false));
/** They've opened it, so the dot goes out. */
export const readMine = (sql: Sql, me: Account, id: string) => sql.query("update squad_ticket set mine_new = false where id = $1 and account_id = $2", [id, me.id]);
export async function addToMine(sql: Sql, me: Account, id: string, text: string): Promise<boolean> {
  // Writing back opens it up again.
  const r = await sql.query("update squad_ticket set desk_new = true, mine_new = false, moved_at = now(), state = case when state = 'done' then 'new' else state end where id = $1 and account_id = $2 returning id", [id, me.id]);
  if (r.length) await sql.query("insert into squad_ticket_note (ticket_id, desk, body) values ($1, false, $2)", [id, text]);
  return r.length > 0;
}
/** From the gate, where there's no account to go by. All there is to answer is an email address. */
export async function knock(sql: Sql, b: R): Promise<boolean> {
  const contact = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const body = readWords(b.body);
  if (!/^[^\s@<>"]{1,64}@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(contact) || contact.length > 254 || body.length < 3) return false;
  await sql.query("insert into squad_ticket (contact, kind, topic, body, device) values ($1, 'locked', $2, $3, $4)", [contact, LOCKED.some((l) => l.id === b.topic) ? b.topic : "", body, readWords(b.device).slice(0, 600)]);
  return true;
}

// ---- Brent's side ----
export async function deskTickets(sql: Sql): Promise<Ticket[]> {
  const rows = await sql.query<R>(
    `select ${COLS}, a.username, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face
     from squad_ticket t left join squad_account a on a.id = t.account_id order by (t.state = 'done'), t.desk_new desc, t.moved_at desc limit 200`);
  return rows.map((r): Ticket => { const look = readLook(r.page); return { ...ticket(r, true), contact: String(r.contact), from: r.username ? { u: String(r.username), name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face ? String(r.face) : null) } : null }; });
}
export const readDeskOne = (sql: Sql, id: string) => sql.query("update squad_ticket set desk_new = false where id = $1", [id]);
export const setState = async (sql: Sql, id: string, state: State) => (await sql.query("update squad_ticket set state = $2, desk_new = false, mine_new = mine_new or ($2 <> state and $2 = 'done'), moved_at = now() where id = $1 returning id", [id, state])).length > 0;
export const dropTicket = async (sql: Sql, id: string) => (await sql.query("delete from squad_ticket where id = $1 returning id", [id])).length > 0;
/** Writes it down first, then lets them know: on their phone if they've got alerts on, by email if they couldn't get in. */
export async function answer(sql: Sql, id: string, text: string, state: State, send: typeof fetch = fetch): Promise<{ told: "site" | "phone" | "email" | "nobody" } | null> {
  const t = (await sql.query<{ account_id: string | null; contact: string }>("update squad_ticket set state = $2, desk_new = false, mine_new = true, moved_at = now() where id = $1 returning account_id, contact", [id, state]))[0];
  if (!t) return null;
  await sql.query("insert into squad_ticket_note (ticket_id, desk, body) values ($1, true, $2)", [id, text]);
  if (t.account_id) return { told: (await tell(sql, t.account_id, { title: "Moon Squad", body: "Brent answered your ticket.", url: "/#help" }, send).catch(() => 0)) > 0 ? "phone" : "site" };
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#1c0f1e;white-space:pre-wrap">${esc(text)}</div>`;
  return { told: mailOn() && (await post(t.contact, "About getting into Moon Squad", text, html, send)) ? "email" : "nobody" };
}
/** How many are waiting on somebody, for the dots on the icons. */
export async function helpDots(sql: Sql, me: Account): Promise<{ mine: number; desk: number }> {
  const r = (await sql.query<{ mine: unknown; desk: unknown }>("select (select count(*) from squad_ticket where account_id = $1 and mine_new) as mine, (select count(*) from squad_ticket where $2 and desk_new and state <> 'done') + (select count(*) from squad_letter_report where $2 and done_at is null) as desk", [me.id, me.owner]))[0];
  return { mine: Number(r.mine), desk: Number(r.desk) };
}
