import type { Sql } from "@/lib/db";
import { discordConfigured } from "@/lib/auth/discord-native.server";
import { env } from "@/lib/env.server";
import { liveKey, readEar } from "@/lib/live/ear.server";
import { imagesOn, paused } from "./images.server";
import { storeSize } from "./media.server";
import { klipy, klipyOn } from "./gifs.server";
import { mailFrom, mailOn } from "./mail.server";
import { pushKeys } from "./push.server";
import type { Kind } from "./look";
import { lookLimits } from "./look.server";
import { thinkWith } from "./papers.server";
import { think } from "./talk.server";
import { copyHealth } from "./copies.server";
import { bucket, link } from "./video.server";

/** Everything the site leans on, tried for real. Brent presses the button before launch, and any time something feels off. */
export type Check = { id: string; name: string; /** Good, broken, or switched off (which is allowed). */ state: "good" | "bad" | "off"; note: string };
const soon = <T,>(p: Promise<T>, ms = 12_000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("It took too long to answer.")), ms))]);
const why = (e: unknown) => (e instanceof Error ? e.message : "It failed.").replace(/xai-\S+|(token|bearer)\s*\S+/gi, "$1").slice(0, 260);
async function mail(send: typeof fetch): Promise<Check> {
  const c = { id: "mail", name: "Email codes" };
  if (!mailOn()) return { ...c, state: "off", note: "Add RESEND_API_KEY in Vercel to check addresses and reset passwords by email." };
  const r = await send("https://api.resend.com/domains", { headers: { authorization: `Bearer ${env("RESEND_API_KEY")}` } });
  if (r.status === 401 || r.status === 403) return /restricted/i.test(await r.text()) ? { ...c, state: "good", note: `Key works. It can only send, so I can't see whether ${mailFrom()} is verified. Sign up with a test address to be sure.` } : { ...c, state: "bad", note: "Resend refused the key." };
  const at = /@([\w.-]+)/.exec(mailFrom())?.[1] ?? "";
  const d = ((await r.json()) as { data?: { name: string; status: string }[] }).data?.find((x) => at === x.name || at.endsWith(`.${x.name}`));
  return d?.status === "verified" ? { ...c, state: "good", note: `Sending from ${at}.` } : { ...c, state: "bad", note: d ? `${at} isn't verified yet. Finish its DNS records in Resend.` : `Add ${at} as a domain in Resend, or set MAIL_FROM to one you've added.` };
}
async function video(send: typeof fetch): Promise<Check> {
  const c = { id: "video", name: "Story uploads" };
  const b = bucket();
  if (!b) return { ...c, state: "off", note: "Links to YouTube and TikTok work without it. To upload files, add the four R2 settings in Vercel." };
  const r = await send(link(b, "GET", "episodes/nothing-here", 60));
  return r.status === 404 ? { ...c, state: "good", note: `Bucket ${b.name} answers.` } : { ...c, state: "bad", note: r.status === 403 ? "The bucket refused the key. Check the key pair and that it can read and write." : `The bucket answered ${r.status}.` };
}
export async function checks(sql: Sql, send: typeof fetch = fetch): Promise<Check[]> {
  const run = async (c: Pick<Check, "id" | "name">, f: () => Promise<Check>, ms?: number): Promise<Check> => { try { return await soon(f(), ms); } catch (e) { return { ...c, state: "bad", note: why(e) }; } };
  return Promise.all([
    run({ id: "db", name: "Database" }, async () => { const t = Date.now(); const r = (await sql.query<{ size: string; bytes: unknown }>("select pg_size_pretty(pg_database_size(current_database())) as size, pg_database_size(current_database()) as bytes"))[0]; return { id: "db", name: "Database", state: "good", note: `Answers in ${Date.now() - t} ms. It's holding ${r.size}.` }; }),
    run({ id: "grok", name: "Tyrone's thinking" }, async () => {
      if (!env("XAI_API_KEY")) return { id: "grok", name: "Tyrone's thinking", state: "off", note: "Add XAI_API_KEY in Vercel. Until then he only has his tricks." };
      let said = "";
      for await (const w of think([{ who: "me", text: "Say the word ready." }], "Answer with one word.", send)) said += w;
      return { id: "grok", name: "Tyrone's thinking", state: said ? "good" : "bad", note: said ? "Grok answered." : "Grok answered with nothing. Check the key and its credit." };
    }),
    run({ id: "look", name: "Looking things up" }, async () => {
      const c = { id: "look", name: "Looking things up" };
      if (!env("XAI_API_KEY")) return { ...c, state: "off", note: "Uses the same XAI_API_KEY as Tyrone's thinking." };
      if (!lookLimits().web.all) return { ...c, state: "off", note: "SEARCHES_EVERYONE is 0 in Vercel, so he answers from what he knows." };
      // One real look, which costs about a cent. X costs more, so it isn't tried here.
      const used = new Set<Kind>();
      let from: unknown[] = [];
      let said = "";
      for await (const w of thinkWith([{ who: "me", text: "Look on the web: what's the date of the next full moon? One short sentence." }], "Search the web once, then answer in one sentence.", [], send, undefined, { tools: [{ type: "web_search" }], max_turns: 2, saw: (k) => used.add(k), from: (l) => { from = l; } })) said += w;
      return { ...c, state: said && used.size ? "good" : "bad", note: !said ? "Grok answered with nothing." : used.size ? `He looked, and found it${from.length ? ` in ${from.length} ${from.length === 1 ? "place" : "places"}` : ""}. X works the same way, and only when somebody asks for it.` : "Grok answered without looking. Try again, and if it keeps up, check the key may use web search at console.x.ai." };
    }, 60_000),
    run({ id: "live", name: "TikTok LIVE" }, async () => { if (!liveKey()) return { id: "live", name: "TikTok LIVE", state: "off", note: "Add TIKTOK_SIGN_API_KEY in Vercel. Without it there are no receipts, points or alerts." }; const e = await readEar(sql); return { id: "live", name: "TikTok LIVE", state: e.state === "badkey" ? "bad" : "good", note: e.state === "badkey" ? "The connector refused the key." : "Key's there. Go LIVE for a minute with the site open to be certain." }; }),
    run({ id: "mail", name: "Email codes" }, () => mail(send)),
    run({ id: "video", name: "Story uploads" }, () => video(send)),
    run({ id: "discord", name: "Discord login" }, async () => ({ id: "discord", name: "Discord login", state: discordConfigured() ? "good" : "off", note: discordConfigured() ? "Set up. The button shows at the gate." : "Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in Vercel to show the button." })),
    run({ id: "push", name: "LIVE alerts" }, async () => { await pushKeys(sql); const n = Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_push"))[0].n); return { id: "push", name: "LIVE alerts", state: "good", note: `Ready. ${n} ${n === 1 ? "device" : "devices"} signed up.` }; }),
    run({ id: "images", name: "Nightkiln pictures" }, async () => {
      const c = { id: "images", name: "Nightkiln pictures" };
      if (!imagesOn()) return { ...c, state: "off", note: "Uses the same XAI_API_KEY as Tyrone's thinking." };
      if (await paused(sql)) return { ...c, state: "off", note: "You've switched it off on your desk. Everybody sees that it's in for upgrades." };
      // Not tried for real: every try costs money. This goes by how the last ones went.
      const last = await sql.query<{ state: string; why: string }>("select state, why from squad_image where state <> 'held' order by at desc limit 5");
      const asleep = last[0]?.why === "asleep";
      return { ...c, state: asleep ? "bad" : "good", note: asleep ? "xAI refused the last one. Check the key can make pictures, and its credit." : last.some((x) => x.state === "done") ? "The last pictures came through." : "Ready. Nobody's made one yet, so make one to be sure." };
    }),
    run({ id: "films", name: "Tyrone's videos and files" }, async () => {
      const c = { id: "films", name: "Tyrone's videos and files" };
      if (!imagesOn()) return { ...c, state: "off", note: "Uses the same XAI_API_KEY as Tyrone's thinking." };
      // Goes by what's happened, like the pictures: trying one for real costs a few cents.
      const [f, p] = await Promise.all([sql.query<{ state: string; why: string }>("select state, why from squad_film where state <> 'held' order by at desc limit 5"), sql.query("select 1 from squad_paper order by at desc limit 1")]);
      const bad = f.length > 2 && f.every((x) => x.state === "failed" && x.why !== "refused");
      return { ...c, state: bad || f[0]?.why === "asleep" ? "bad" : "good", note: bad ? "The last few videos didn't come out. Ask him for a simple one and see." : f[0]?.why === "asleep" ? "xAI refused the last one. Check the key and its credit." : `${f.some((x) => x.state === "done") ? "The last videos came through." : "Ready. Nobody's asked for a video yet."} ${p.length ? "Files are going up fine." : "Nobody's handed him a file yet."}` };
    }),
    run({ id: "store", name: "Picture storage" }, async () => {
      const [c, s] = [{ id: "store", name: "Picture storage" }, await storeSize(sql)];
      const mb = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
      if (!s.on) return { ...c, state: "off", note: `Pictures are in the database, taking ${mb(s.here)}. Add the four R2 settings in Vercel and they move to Cloudflare R2 by themselves: the first 10 GB a month there is free.` };
      return { ...c, state: s.there > 9e9 ? "bad" : "good", note: `${mb(s.there)} in R2, ${mb(s.here)} in the database${s.waiting ? `, ${s.waiting} still to move` : ""}.${s.there > 9e9 ? " That's nearly the free 10 GB. After that it's about US$0.015 a GB each month." : ""}` };
    }),
    run({ id: "copies", name: "Nightly copies" }, async () => ({ id: "copies", name: "Nightly copies", ...(await copyHealth(sql, send)) })),
    run({ id: "gifs", name: "More GIFs" }, async () => { if (!klipyOn()) return { id: "gifs", name: "More GIFs", state: "off", note: "The squad's own GIFs always work. For a whole library, get a free key at partner.klipy.com and add KLIPY_API_KEY in Vercel." }; const n = (await klipy("check", "hello", 1, "en", send)).length; return { id: "gifs", name: "More GIFs", state: n ? "good" : "bad", note: n ? "KLIPY answers." : "KLIPY didn't answer. Check the key." }; }),
    run({ id: "code", name: "Your owner code" }, async () => { const c = env("SQUAD_OWNER_CODE"); return { id: "code", name: "Your owner code", state: !c || c.length < 12 ? "bad" : "good", note: !c ? "SQUAD_OWNER_CODE isn't set." : c.length < 12 ? "It's short enough to guess. Use at least 12 characters." : "Long enough." }; }),
  ]);
}
