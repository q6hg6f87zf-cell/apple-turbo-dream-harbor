import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { answer, begin, dropThread, EVERYONE_PER_DAY, facts, PER_DAY, recent, say, think, threads, turnsOf, undo } from "@/lib/home/talk.server";

const idIn = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null);

/**
 * The chat with Tyrone. His answer comes back a few words at a time: one JSON object per line: {id} of the
 * conversation first, then {t} for words, and {error} if it goes wrong.
 */
export const Route = createFileRoute("/api/home/talk")({
  server: {
    handlers: {
      GET: members("talk", async ({ request, sql, me }) => {
        const id = idIn(new URL(request.url).searchParams.get("id"));
        return json(id ? { turns: await turnsOf(sql, me.id, id) } : { threads: await threads(sql, me.id), awake: Boolean(process.env.XAI_API_KEY?.trim()) });
      }),
      POST: members("talk", async ({ request, sql, me, body }) => {
        if (body.forget === "all" || idIn(body.forget)) {
          await dropThread(sql, me.id, idIn(body.forget));
          return json({ ok: true });
        }
        const text = say(body.text);
        const id = idIn(body.id);
        if (!text) return json({ error: "say something" }, 422);
        if (!process.env.XAI_API_KEY?.trim()) return json({ error: "asleep" }, 409);
        if (!me.owner && !(await allow(sql, `talk:${me.id}`, PER_DAY, 1440))) return json({ error: "enough for today" }, 429);
        if (!(await allow(sql, "talk:everyone", EVERYONE_PER_DAY, 1440))) return json({ error: "enough for today" }, 429);
        const before = id ? await recent(sql, me.id, id) : [];
        const known = await facts(sql, me, [...before.slice(-4).map((t) => t.text), text].join("\n"));
        const at = await begin(sql, me.id, id, text);
        if (!at) return json({ error: "nobody" }, 404);
        const out = new TextEncoder();
        let gone = false;
        request.signal?.addEventListener("abort", () => { gone = true; });
        const stream = new ReadableStream<Uint8Array>({
          async start(c) {
            const put = (o: object) => !gone && c.enqueue(out.encode(`${JSON.stringify(o)}\n`));
            let all = "";
            put({ id: at.thread });
            try {
              for await (const t of think([...before, { who: "me", text }], known)) {
                if (gone) break;
                all += t;
                put({ t });
              }
              if (!all.trim()) throw new Error("nothing came back");
            } catch (error) {
              console.error("[talk]", error instanceof Error ? error.message : "failed");
              put({ error: all ? "cut off" : "asleep" });
            }
            // Kept even if they stopped him halfway, so the thread reads the way it happened.
            await (all.trim() ? answer(sql, at, all.trim()) : undo(sql, at)).catch((e: unknown) => console.error("[talk]", e instanceof Error ? e.message : "not kept"));
            if (!all.trim()) put({ id });
            if (!gone) c.close();
          },
          cancel() {
            gone = true;
          },
        });
        return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff" } });
      }),
    },
  },
});
