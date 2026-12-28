import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { plainFilm, readBrief, readSecs, readShape, type FilmWhy } from "@/lib/home/films";
import { dropFilm, filmBy, filmQuota, filmsOnTheWay, holdFilm, keepFilm, mendFilm, noteFilm, write } from "@/lib/home/films.server";
import { members } from "@/lib/home/guard.server";
import { onTeam, spent } from "@/lib/home/images.server";
import { oops } from "@/lib/home/oops.server";
import { xaiOn } from "@/lib/home/xai.server";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : null);
const show = (f: NonNullable<Awaited<ReturnType<typeof filmBy>>>) => ({ id: f.id, title: f.title, shape: f.shape, secs: f.secs, brief: f.brief, code: f.code });

/** Tyrone's videos. He writes the code here; the phone that asked films it. */
export const Route = createFileRoute("/api/home/film")({
  server: {
    handlers: {
      GET: members("film", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const [id, key] = [uuid(q.get("id")), uuid(q.get("key"))];
        if (id) { const f = await filmBy(sql, me, { id }); return f?.state === "done" ? json({ film: show(f) }) : json({ error: "gone" }, 404); }
        if (key) { const f = await filmBy(sql, me, { key }); return json({ one: f ? { state: f.state, why: f.why, thread: f.thread, ...(f.state === "done" && { film: show(f) }) } : null, quota: await filmQuota(sql, me) }); }
        const [quota, making] = await Promise.all([filmQuota(sql, me), filmsOnTheWay(sql, me)]);
        return json({ on: xaiOn(), quota, making });
      }),
      POST: members("film", async ({ sql, me, body }) => {
        if (!xaiOn()) return json({ error: "asleep" }, 503);
        if (body.do === "mend") {
          const id = uuid(body.id);
          const said = readBrief(body.broke).slice(0, 500);
          if (!id || !said) return json({ error: "nothing to do" }, 400);
          if (!(await onTeam(sql, me)) && !(await allow(sql, `film-mend:${me.id}`, 12, 1440))) return json({ error: "slow down" }, 429);
          const r = await mendFilm(sql, me, id, said);
          if (r.ticks) await spent(sql, me.id, "film", r.ticks);
          return r.film ? json({ ok: true, film: r.film }) : json({ error: "broke" }, 502);
        }
        if (body.do !== "make") return json({ error: "nothing to do" }, 400);
        const [key, shape, secs, brief] = [uuid(body.key), readShape(body.shape), readSecs(body.secs), readBrief(body.brief)];
        if (!key || !shape || !secs) return json({ error: "shape" }, 400);
        if (brief.length < 3) return json({ error: "brief" }, 422);
        const before = await filmQuota(sql, me);
        if (before.paused) return json({ error: "paused" }, 503);
        const was = uuid(body.was) ? await filmBy(sql, me, { id: uuid(body.was)! }) : null;
        if (body.was && was?.state !== "done") return json({ error: "gone" }, 404);
        if (!before.free && !before.left) return json({ error: "limit", quota: before }, 429);
        const ask = { ...plainFilm({ brief, shape, secs, was: was?.id ?? "" }), key };
        const h = await holdFilm(sql, me, ask);
        if (!h.ok) return json({ error: h.error, quota: await filmQuota(sql, me) }, h.error === "already" ? 409 : h.error === "everyone" ? 503 : 429);
        const out = new TextEncoder();
        let gone = false;
        // Writing one takes a minute or so. It carries on if they leave, and it's in the conversation when they're back.
        const stream = new ReadableStream<Uint8Array>({
          async start(c) {
            const put = (o: object) => { if (!gone) try { c.enqueue(out.encode(`${JSON.stringify(o)}\n`)); } catch { gone = true; } };
            const pulse = setInterval(() => put({ beat: 1 }), 4000);
            let [why, ticks, kept, said]: [FilmWhy, number, boolean, string] = ["lost", 0, false, ""];
            try {
              put({ thread: await noteFilm(sql, me, h.id, ask, uuid(body.thread)) });
              const w = await write({ brief, shape, secs, previous: was?.code }, (n) => put({ lines: n }));
              ticks = w.ticks;
              if (w.ok) kept = await keepFilm(sql, h.id, w);
              else {
                why = w.why;
                if (why !== "refused") { console.error("[film]", why, w.said); said = w.said; await oops(sql, "server: film", `${why === "asleep" ? "xAI refused the key or the model" : "A video didn't get written"}: ${said}`); }
              }
            } catch (error) {
              said = error instanceof Error ? error.message : "failed";
              console.error("[film]", said);
              await oops(sql, "server: film", said).catch(() => undefined);
            }
            if (ticks) await spent(sql, me.id, "film", ticks);
            if (!kept) await dropFilm(sql, h.id, why, ticks).catch(() => undefined);
            const f = kept ? await filmBy(sql, me, { id: h.id }).catch(() => null) : null;
            put({ ...(f ? { film: show(f) } : { why, ...(me.owner && said && { said }) }), quota: await filmQuota(sql, me).catch(() => before) });
            clearInterval(pulse);
            if (!gone) try { c.close(); } catch { /* They've gone. */ }
          },
          cancel() { gone = true; },
        });
        return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff" } });
      }),
    },
  },
});
