import type { Sql } from "@/lib/db";
import { allow, type Account } from "./accounts.server";
import type { Kind } from "./look";
import type { Turn } from "./shape";
import { fileKind, fileName } from "./media.server";
import { docxText, pptxText, xlsxText } from "./office.server";
import { MOST_FILE_MB, paperLines, PAPERS, PAPERS_A_DAY, PAPERS_AT_ONCE, plainly, pullPapers, type Paper } from "./papers";
import { askGrok, chatModel, events, ticksOf, whyNot, xaiAt, xaiKey } from "./xai.server";
import { responseTools, ToolStream } from "./tools";
import { spentBy, type Cost } from "./usage";
import type { Asking } from "./talk.server";

/** Files for Grok to open. They pass through here on the way to xAI, and the pieces are swept up as soon as it has them. */
const KEEP_DAYS = 30;
const PIECES = 8;
export type Took = { ok: true; paper?: Paper } | { ok: false; error: "file" | "big" | "empty" | "slow down" | "asleep" | "unavailable" };
type Part = { key: string; i: number; n: number; name: string; data: string };
export const readPart = (b: Record<string, unknown>): Part | null => {
  const ok = typeof b.key === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(b.key) && Number.isInteger(b.i) && Number.isInteger(b.n) && Number(b.n) >= 1 && Number(b.n) <= PIECES && Number(b.i) >= 0 && Number(b.i) < Number(b.n) && typeof b.data === "string" && /^[A-Za-z0-9+/]+=*$/.test(b.data);
  const name = fileName(b.name);
  return ok && name ? { key: String(b.key), i: Number(b.i), n: Number(b.n), name, data: String(b.data) } : null;
};
/** One piece. The last one to arrive puts it together and sends it on. */
export async function takePart(sql: Sql, me: Account, p: Part, send: typeof fetch = fetch): Promise<Took> {
  if (p.i === 0 && !me.owner && !(await allow(sql, `paper:${me.id}`, PAPERS_A_DAY, 1440))) return { ok: false, error: "slow down" };
  const had = Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_paper_part where account_id = $1 and at > now() - interval '1 hour'", [me.id]))[0].n);
  if (had >= PIECES * 3) return { ok: false, error: "slow down" };
  await sql.query("delete from squad_paper_part where at < now() - interval '1 hour'");
  await sql.query("insert into squad_paper_part (account_id, key, i, body) values ($1, $2, $3, decode($4, 'base64')) on conflict (account_id, key, i) do nothing", [me.id, p.key, p.i, p.data]);
  // Taking them out and counting them is one step, so two last pieces landing together can't both send it.
  const all = await sql.query<{ i: number; b: string }>("with c as (select count(*) as n from squad_paper_part where account_id = $1 and key = $2) delete from squad_paper_part where account_id = $1 and key = $2 and (select n from c) = $3::int returning i, encode(body, 'base64') as b", [me.id, p.key, p.n]);
  if (all.length !== p.n) return { ok: true };
  const body = Buffer.concat(all.sort((a, b) => a.i - b.i).map((x) => Buffer.from(x.b, "base64")));
  return handOver(sql, me, p.name, body, send);
}
/** What it is, by what's inside. A PDF goes as it came; the rest go as words. */
export function ready(name: string, body: Buffer): { name: string; mime: string; body: Buffer } | "file" | "empty" {
  const ext = /\.([a-z0-9]{2,5})$/i.exec(name)?.[1].toLowerCase() ?? "";
  if (ext === "pdf") return fileKind(name, body) ? { name, mime: "application/pdf", body } : "file";
  let said = "";
  try {
    if (ext === "docx" || ext === "xlsx" || ext === "pptx") { if (!fileKind(name, body)) return "file"; said = { docx: docxText, xlsx: xlsxText, pptx: pptxText }[ext](body); }
    else if (PAPERS.includes(`.${ext}`)) said = plainly(name, new TextDecoder("utf-8", { fatal: true }).decode(body));
    else return "file";
  } catch { return "file"; }
  return said.trim() ? { name: `${name}.txt`, mime: "text/plain", body: Buffer.from(said, "utf8") } : "empty";
}
export async function handOver(sql: Sql, me: Account, name: string, raw: Buffer, send: typeof fetch = fetch): Promise<Took> {
  if (raw.length > MOST_FILE_MB * 1024 * 1024) return { ok: false, error: "big" };
  const f = ready(name, raw);
  if (typeof f === "string") return { ok: false, error: f };
  const form = new FormData();
  // xAI wants the expiry before the file, or it says no to the whole thing.
  form.append("purpose", "assistants");
  form.append("expires_after", String(KEEP_DAYS * 86_400));
  form.append("file", new Blob([new Uint8Array(f.body)], { type: f.mime }), f.name);
  let id = "";
  try {
    const r = await send(`${xaiAt()}/files`, { method: "POST", headers: { Authorization: xaiKey() }, body: form, signal: AbortSignal.timeout(120_000) });
    if (!r.ok) { console.error("[paper]", r.status, (await r.text().catch(() => "")).slice(0, 200)); return { ok: false, error: r.status === 401 || r.status === 402 || r.status === 403 ? "asleep" : r.status === 400 || r.status === 413 || r.status === 415 || r.status === 422 ? "file" : "unavailable" }; }
    id = String(((await r.json()) as { id?: string }).id ?? "");
  } catch (e) { console.error("[paper]", e instanceof Error ? e.message : "failed"); }
  if (!/^[\w-]{3,200}$/.test(id)) return { ok: false, error: "unavailable" };
  const row = (await sql.query<Paper>("insert into squad_paper (account_id, name, bytes, file_id, gone_at) values ($1, $2, $3, $4, now() + make_interval(days => $5::int)) returning id::text, name", [me.id, name, raw.length, id, KEEP_DAYS]))[0];
  return { ok: true, paper: row };
}
export type Held = Paper & { file: string };
/** Theirs, and still there to be opened. */
export async function papersOf(sql: Sql, account: string, ids: unknown): Promise<Held[]> {
  const l = (Array.isArray(ids) ? ids : []).filter((x): x is string => typeof x === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)).slice(-12);
  return l.length ? await sql.query<Held>("select id::text, name, file_id as file from squad_paper where account_id = $1 and id = any($2::uuid[]) and gone_at > now()", [account, `{${l.join()}}`]) : [];
}
export const withPapers = (said: string, l: Paper[]) => paperLines(pullPapers(said).said || (l.length ? "Have a read of this." : ""), l);

/** Takes files back from xAI. They'd go by themselves in a month, but forgotten means forgotten now. */
export async function takeBack(sql: Sql, account: string, ids: string[] | "all", send: typeof fetch = fetch) {
  const gone = await sql.query<{ file: string }>(`delete from squad_paper where account_id = $1${ids === "all" ? "" : " and id = any($2::uuid[])"} returning file_id as file`, ids === "all" ? [account] : [account, `{${ids.join()}}`]);
  await Promise.all(gone.slice(0, 60).map((g) => send(`${xaiAt()}/files/${g.file}`, { method: "DELETE", headers: { Authorization: xaiKey() }, signal: AbortSignal.timeout(8000) }).catch(() => null)));
  return gone.length;
}

/** xAI marks where it read something with [[1]](a link). He doesn't talk like that. Holds back anything that might be turning into one, and passes on where it pointed. */
export async function* unmarked(from: AsyncIterable<string>, at_?: (url: string) => void): AsyncGenerator<string> {
  let held = "";
  for await (const t of from) {
    held = (held + t).replace(/\s?\[\[\d+\]\]\(([^)\s]*)\)/g, (_, url: string) => { at_?.(url); return ""; });
    const at = /\s?\[(?:\[(?:\d+(?:\](?:\](?:\([^)\s]*)?)?)?)?)?$|\s$/.exec(held)?.index ?? held.length;
    if (at > 0) { yield held.slice(0, at); held = held.slice(at); }
  }
  if (held) yield held;
}
type Ended = { usage?: unknown; citations?: unknown[]; output?: { content?: { annotations?: { url?: unknown }[] }[] }[] };
/** What xAI may search with, and who wants to know what it did. */
export type Looking = { tools: object[]; max_turns?: number; saw(k: Kind): void; from(urls: unknown[]): void };
/** Is this him going off to look? xAI says it a few different ways, so this goes by what they have in common. */
export function searching(e: Record<string, unknown>): Kind | null {
  const it = e.item as { type?: string; name?: string; call_id?: string } | undefined;
  const said = `${String(e.type ?? "")} ${it?.type ?? ""}`;
  if (/x_search/.test(said) || (/custom_tool_call/.test(said) && (/^x_/.test(it?.name ?? "") || /^xs_/.test(it?.call_id ?? "")))) return "x";
  return /web_search_call/.test(said) ? "web" : null;
}
/**
 * The same conversation, with the files on the table. This goes by a different door at xAI, the one where Grok can open a
 * document and look things up in it. `keep` false means xAI doesn't hold on to the conversation.
 */
export async function* thinkWith(turns: Turn[], system: string, papers: Held[], send: typeof fetch = fetch, cost?: Cost, look?: Looking, context = "", asking: Asking = {}): AsyncGenerator<string> {
  const by = new Map(papers.map((p) => [p.id, p]));
  const open = new Set<string>();
  // The newest few, each where it was handed over.
  for (const t of [...turns].reverse()) if (t.who === "me") for (const p of pullPapers(t.text).papers) if (by.has(p.id) && open.size < PAPERS_AT_ONCE) open.add(p.id);
  const line = (t: Turn) => {
    if (t.who !== "me") return { role: "assistant", content: t.text };
    const { said, papers: l } = pullPapers(t.text);
    const note = l.map((p) => (open.has(p.id) ? `(They handed you this file: ${p.name})` : `(They handed you ${p.name} back then. It isn't open in front of you now: if you need it, ask them to send it again.)`)).join("\n");
    return { role: "user", content: [...(t.images ?? (t.image ? [t.image] : [])).map((url) => ({ type: "input_image", image_url: url })), ...l.filter((p) => open.has(p.id)).map((p) => ({ type: "input_file", file_id: by.get(p.id)!.file })), { type: "input_text", text: [said, note].filter(Boolean).join("\n") || "Have a look at this." }] };
  };
  // Same order as buildMessages: the stable part, the conversation so far, then this moment's context, then the newest message.
  const last = turns.at(-1);
  const news = [...turns.map((t) => t.news), asking.news].filter(Boolean).join("\n\n");
  const input = [...turns.slice(0, -1).flatMap((t) => [line(t)]), ...(context ? [{ role: "system", content: context }] : []), ...(news ? [{ role: "system", content: news }] : []), ...(last ? [line(last)] : [])];
  const allTools = [...(asking.room && asking.sink ? responseTools(asking.room) : []), ...(look?.tools ?? [])];
  const r = await askGrok("responses", { model: chatModel(), stream: true, store: false, max_output_tokens: 16_000, ...(allTools.length ? { tools: allTools } : {}), ...(look?.max_turns && { max_turns: look.max_turns }), input: [{ role: "system", content: system }, ...input] }, AbortSignal.timeout(look ? 75_000 : 280_000), send, "", asking.conversation ?? "");
  if (!r.ok || !r.body) { const why = await r.text().catch(() => ""); throw new Error(/file|attachment|document/i.test(why) && r.status < 500 && papers.length ? "file" : `${r.status} ${whyNot(r.status, why)}`); }
  const cited: string[] = [];
  const calls = new ToolStream(asking.sink);
  yield* unmarked((async function* () {
    for await (const e of events(r)) {
      calls.response(e);
      const k = look && searching(e);
      if (k) look.saw(k);
      if (e.type === "response.output_text.delta" && typeof e.delta === "string") yield e.delta;
      if (e.type === "response.completed" || e.type === "response.incomplete") { const said = e.response as Ended | undefined; spentBy(cost, ticksOf(said?.usage), said?.usage); if (look) look.from(cited.length ? cited : [...(said?.output ?? []).flatMap((o) => (o.content ?? []).flatMap((c) => (c.annotations ?? []).map((a) => a.url))), ...(said?.citations ?? [])]); }
      if (e.type === "response.failed" || e.type === "error") throw new Error(/file|attachment|document/i.test(JSON.stringify(e)) ? "file" : "grok failed");
    }
    calls.done();
  })(), (url) => cited.push(url));
}
