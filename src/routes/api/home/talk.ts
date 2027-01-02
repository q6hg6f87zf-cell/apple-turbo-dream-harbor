import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { jotDown, toLibrary } from "@/lib/home/docs.server";
import { mayShare, safeLength, splitNotes } from "@/lib/home/docs";
import { mergeTools } from "@/lib/home/tools";
import { meter } from "@/lib/home/usage";
import { readToday } from "@/lib/home/pocket";
import { tyroneDid } from "@/lib/home/pocket.server";
import { plainOrder } from "@/lib/home/images";
import { lastSeen, spent } from "@/lib/home/images.server";
import { eyesOn } from "@/lib/home/media.server";
import { plainFilm } from "@/lib/home/films";
import { lastFilm } from "@/lib/home/films.server";
import { PAPERS_AT_ONCE, pullFile, pullPapers } from "@/lib/home/papers";
import { papersOf, withPapers } from "@/lib/home/papers.server";
import { converse, type Found } from "@/lib/home/converse.server";
import { justLooked, looked, mayLook, NO_LOOK } from "@/lib/home/look.server";
import { lookedLine, pullLooked } from "@/lib/home/look";
import { pullLive } from "@/lib/home/recap";
import { xaiOn } from "@/lib/home/xai.server";
import { answer, begin, briefParts, newsFor, dropThread, EVERYONE_PER_DAY, find, PER_DAY, recent, say, threads, turnsOf, undo } from "@/lib/home/talk.server";

const idIn = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null);

/**
 * The chat with Tyrone. His answer comes back a few words at a time: one JSON object per line: {id} of the
 * conversation first, then {t} for words, and {error} if it goes wrong.
 */
export const Route = createFileRoute("/api/home/talk")({
  server: {
    handlers: {
      GET: members("talk", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const id = idIn(q.get("id"));
        if (q.get("find")) return json({ hits: await find(sql, me.id, String(q.get("find"))) });
        return json(id ? { turns: await turnsOf(sql, me.id, id) } : { threads: await threads(sql, me.id), awake: xaiOn() });
      }),
      POST: members("talk", async ({ request, sql, me, body }) => {
        if (body.forget === "all" || idIn(body.forget)) {
          await dropThread(sql, me.id, idIn(body.forget));
          return json({ ok: true });
        }
        const photo = idIn(body.photo);
        const pic = photo ? await eyesOn(sql, photo, me.id) : null;
        // Only files that are really theirs get a line, whatever they typed themselves.
        const handed = Array.isArray(body.papers) && body.papers.length ? await papersOf(sql, me.id, body.papers.slice(0, PAPERS_AT_ONCE)) : [];
        if (Array.isArray(body.papers) && body.papers.length !== handed.length) return json({ error: "file" }, 409);
        const typed = pullPapers(say(body.text)).said;
        const text = handed.length ? withPapers(typed, handed) : typed || (pic ? "(sent a photo)" : "");
        const id = idIn(body.id);
        const today = readToday(body.day);
        if (!text) return json({ error: "say something" }, 422);
        if (!xaiOn()) return json({ error: "asleep" }, 409);
        if (!me.owner && !(await allow(sql, `talk:${me.id}`, PER_DAY, 1440))) return json({ error: "enough for today" }, 429);
        if (!(await allow(sql, "talk:everyone", EVERYONE_PER_DAY, 1440))) return json({ error: "enough for today" }, 429);
        const before = id ? await recent(sql, me.id, id) : [];
        const look = pullFile(typed).file || (handed.length && body.look !== true) ? NO_LOOK : await mayLook(sql, me, typed, { pressed: body.look === true, again: Boolean(id && (await justLooked(sql, me.id, id))) });
        const { stable: known, context } = await briefParts(sql, me, [...before.slice(-4).map((t) => t.text), text].join("\n"), "chat", today, look);
        const news = id ? await newsFor(sql, me, id) : "";
        const turns = [...before, { who: "me" as const, text, image: pic ?? undefined }].map((t) => (t.who === "me" ? { ...t, text: pullLive(t.text).said } : t));
        const open = await papersOf(sql, me.id, turns.flatMap((t) => (t.who === "me" ? pullPapers(t.text).papers.map((p) => p.id) : [])));
        const at = await begin(sql, me.id, id, text, pic ? photo : null);
        if (!at) return json({ error: "nobody" }, 404);
        const out = new TextEncoder();
        let gone = false;
        request.signal?.addEventListener("abort", () => { gone = true; });
        const stream = new ReadableStream<Uint8Array>({
          async start(c) {
            const put = (o: object) => !gone && c.enqueue(out.encode(`${JSON.stringify(o)}\n`));
            let all = "";
            let sent = 0;
            let ticks = 0;
            const count = meter((n) => { ticks = n; });
            const found: Found = { used: new Set(), from: [] };
            put({ id: at.thread });
            try {
              for await (const t of converse(sql, me, turns, known, look, found, { papers: open, cost: count, gone: (k) => put({ look: k }), context, news, conversation: "chat:" + at.thread, room: "chat" })) {
                if (gone) break;
                all += t;
                // His notes to himself start with "[[". Hold back anything that might be one.
                const upTo = safeLength(all);
                if (upTo > sent) { put({ t: all.slice(sent, upTo) }); sent = upTo; }
              }
              if (!all.trim()) throw new Error("nothing came back");
            } catch (error) {
              console.error("[talk]", error instanceof Error ? error.message : "failed");
              put({ error: all ? "cut off" : error instanceof Error && error.message === "file" ? "file" : "asleep" });
            }
            await spent(sql, me.id, open.length ? "file" : found.used.size ? "look" : "chat", ticks, Date.now(), count.usage);
            await looked(sql, me, found.used).catch(() => undefined);
            // Kept even if they stopped him halfway, so the thread reads the way it happened.
            const { said: whole, notes, acts, fire, reel } = mergeTools(splitNotes(all), found.tools);
            const said = pullLooked(whole).said;
            if (found.from.length && found.used.size) put({ from: found.from });
            if (said.length > sent) put({ t: said.slice(sent) });
            const kept = me.settings.remember ? await jotDown(sql, me.id, notes, "chat", mayShare(pullFile(typed).said)).catch(() => 0) : 0;
            const did: string[] = acts.length ? await tyroneDid(sql, me.id, acts, today).catch(() => []) : [];
            // The library's pen only works in Brent's hand.
            if (me.owner) for (const a of acts) if (a.kind === "library" && (await toLibrary(sql, a.text).catch(() => false))) did.push("library");
            if (did.length) put({ did });
            await (said.trim() ? answer(sql, at, said.trim() + (found.used.size ? lookedLine(found.from) : "")) : undo(sql, at)).catch((e: unknown) => console.error("[talk]", e instanceof Error ? e.message : "not kept"));
            if (fire && said.trim()) {
              // He only says what he'd like to draw. The page asks for it the same way a person would, so every limit still counts.
              const was = fire.kind === "change" ? await lastSeen(sql, me, at.thread, pic ? photo : null).catch(() => null) : null;
              if (fire.kind === "new" || was) put({ fire: plainOrder({ prompt: fire.prompt, size: fire.size, ratio: fire.ratio ?? was?.ratio ?? "1:1", ...(was && { kind: "change", refs: [was.id] }) }) });
            }
            if (reel && said.trim()) {
              // The same goes for a video. "Make it slower" means the last one that turned up here.
              const was = reel.kind === "change" ? await lastFilm(sql, me, at.thread).catch(() => null) : null;
              put({ film: plainFilm({ brief: reel.brief, shape: reel.shape ?? was?.shape ?? "16:9", secs: reel.secs || was?.secs || 10, was: was?.id ?? "" }) });
            }
            if (!said.trim()) put({ id });
            else if (kept) put({ kept });
            if (!gone) c.close();
          },
          cancel() {
            gone = true;
          },
        });
        return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff" } });
      }, { most: 70_000 }),
    },
  },
});
