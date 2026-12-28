import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { MOST_SECS, MOST_SECS_OWNER, plainFilm, readBrief, readSecs, readShape, type FilmWhy } from "@/lib/home/films";
import { beat, boardOf, dropFilm, filmBy, filmQuota, filmsOnTheWay, finish, fixBrief, holdFilm, keepPlan, lookAt, makePlan, mendScene, noteFilm, showFilm, writeScene, writeScore, type Whole } from "@/lib/home/films.server";
import { members } from "@/lib/home/guard.server";
import { rate, teach } from "@/lib/home/lessons.server";
import { FIXES_A_DAY, FIXES_AN_HOUR } from "@/lib/home/images";
import { fixAllowed, onTeam, spent } from "@/lib/home/images.server";
import { oops } from "@/lib/home/oops.server";
import type { Account } from "@/lib/home/accounts.server";
import type { Sql } from "@/lib/db";
import { xaiOn } from "@/lib/home/xai.server";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : null);
const still = (v: unknown) => (typeof v === "string" && v.length < 900_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{200,}$/.test(v) ? v : null);

/** One step of the work, with a pulse so the line doesn't go quiet while he thinks. It carries on if they leave. */
function step(sql: Sql, me: Account, run: (put: (o: object) => void) => Promise<object>): Response {
  const out = new TextEncoder();
  let gone = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const put = (o: object) => { if (!gone) try { c.enqueue(out.encode(`${JSON.stringify(o)}\n`)); } catch { gone = true; } };
      const pulse = setInterval(() => put({ beat: 1 }), 4000);
      let end: object;
      try { end = await run(put); } catch (error) {
        const said = error instanceof Error ? error.message : "failed";
        console.error("[film]", said);
        await oops(sql, "server: film", said).catch(() => undefined);
        end = { why: "lost", ...(me.owner && { said }) };
      }
      put({ ...end, end: true });
      clearInterval(pulse);
      if (!gone) try { c.close(); } catch { /* They've gone. */ }
    },
    cancel() { gone = true; },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff" } });
}
/** Tells Brent's desk what went wrong, and him alone the details. */
async function trouble(sql: Sql, me: Account, why: string, said: string) {
  if (why !== "refused" && said) await oops(sql, "server: film", `${why === "asleep" ? "xAI refused the key or the model" : "A video didn't get written"}: ${said}`).catch(() => undefined);
  return me.owner && said ? { said } : {};
}
/** Where it's got to: the film if it's finished, the plan and its ticks if it isn't. */
const now = async (sql: Sql, me: Account, id: string) => { await finish(sql, id); const f = await filmBy(sql, me, { id }); return !f ? { why: "gone" } : f.state === "done" ? { film: showFilm(f) } : { board: boardOf(f) }; };
const beforeOf = async (sql: Sql, me: Account, f: Whole) => (f.was ? await filmBy(sql, me, { id: f.was }) : null);

/** Tyrone's videos. He plans, writes and checks them here, a step at a time; the phone that asked films them. */
export const Route = createFileRoute("/api/home/film")({
  server: {
    handlers: {
      GET: members("film", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const [id, key] = [uuid(q.get("id")), uuid(q.get("key"))];
        if (id) { const f = await filmBy(sql, me, { id }); return f?.state === "done" ? json({ film: showFilm(f) }) : json({ error: "gone" }, 404); }
        if (key) {
          const f = await filmBy(sql, me, { key });
          return json({ one: f ? { state: f.state, why: f.why, thread: f.thread, board: boardOf(f), busy: f.rows.filter((r) => r.busy).map((r) => r.n), ...(f.state === "done" && { film: showFilm(f) }) } : null, quota: await filmQuota(sql, me) });
        }
        const [quota, making] = await Promise.all([filmQuota(sql, me), filmsOnTheWay(sql, me)]);
        return json({ on: xaiOn(), quota, making });
      }),
      POST: members("film", async ({ sql, me, body }) => {
        // Saying what you think of one isn't asking for anything, so it works even with the key out.
        const it = uuid(body.id);
        if (it && body.do === "rate") return (await rate(sql, me, it, body.liked, body.because)) ? json({ ok: true }) : json({ error: "gone" }, 404);
        if (it && body.do === "teach") return (await teach(sql, me, it, body.on === true)) ? json({ ok: true }) : json({ error: "gone" }, 404);
        if (!xaiOn()) return json({ error: "asleep" }, 503);
        const n = Number.isInteger(body.n) ? Number(body.n) : 0;
        if (body.do === "fix") {
          const idea = readBrief(body.idea);
          if (idea.length < 3) return json({ error: "brief" }, 422);
          if (!(await fixAllowed(sql, me, FIXES_AN_HOUR, FIXES_A_DAY))) return json({ error: "slow down" }, 429);
          const r = await fixBrief(sql, { idea, secs: readSecs(body.secs) || 10, shape: readShape(body.shape) ?? "9:16", change: body.change === true });
          if (r?.ticks) await spent(sql, me.id, "fix", r.ticks);
          return r ? json({ ok: true, brief: r.brief }) : json({ error: "lost" }, 502);
        }
        if (body.do === "look" || body.do === "mend") {
          const f = uuid(body.id) ? await filmBy(sql, me, { id: uuid(body.id)! }) : null;
          if (f?.state !== "done") return json({ error: "gone" }, 404);
          if (body.do === "look") {
            const [wide, close] = [still(body.wide), still(body.close)];
            if (!wide || !close) return json({ error: "nothing to do" }, 400);
            return step(sql, me, async (put) => { const r = await lookAt(sql, f, n, { wide, close, facts: readBrief(body.facts).slice(0, 600) }, { line: (k) => put({ lines: k }) }); return { film: r.film, better: r.better }; });
          }
          const said = readBrief(body.broke).slice(0, 500);
          if (!said) return json({ error: "nothing to do" }, 400);
          if (!(await onTeam(sql, me)) && !(await allow(sql, `film-mend:${me.id}`, 24, 1440))) return json({ error: "slow down" }, 429);
          return step(sql, me, async (put) => { const film = await mendScene(sql, f, n, said, { line: (k) => put({ lines: k }) }); return film ? { film } : { why: "broke" }; });
        }
        if (body.do === "scene" || body.do === "score") {
          const f = uuid(body.key) ? await filmBy(sql, me, { key: uuid(body.key)! }) : null;
          if (!f) return json({ error: "gone" }, 404);
          if (f.state === "failed") return json({ error: "gone" }, 404);
          if (f.state === "done") return json({ film: showFilm(f), end: true });
          return step(sql, me, async (put) => {
            const line = (k: number) => put({ lines: k });
            if (body.do === "score") { const r = await writeScore(sql, f, { line }); if (!r.ok) await trouble(sql, me, r.why, r.said); return now(sql, me, f.id); }
            const r = await writeScene(sql, f, n, await beforeOf(sql, me, f), { line });
            if (r.ok) return now(sql, me, f.id);
            if (r.why === "busy") return { busy: true };
            const more = await trouble(sql, me, r.why, r.said);
            // Being told no, or having no key, won't change by asking again. Anything else might.
            if (["refused", "asleep", "spent", "gone"].includes(r.why)) { const why: FilmWhy = r.why === "spent" ? "lost" : (r.why as FilmWhy); await dropFilm(sql, f.id, why); return { why, ...more }; }
            return { again: true, slow: r.why === "crowded", ...more };
          });
        }
        if (body.do !== "make") return json({ error: "nothing to do" }, 400);
        const [key, shape, secs, brief] = [uuid(body.key), readShape(body.shape), Math.min(readSecs(body.secs), me.owner ? MOST_SECS_OWNER : MOST_SECS), readBrief(body.brief)];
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
        return step(sql, me, async (put) => {
          put({ thread: await noteFilm(sql, me, h.id, ask, uuid(body.thread)) });
          const p = await makePlan(sql, { brief, shape, secs, before: was }, { line: () => undefined }).catch((e: unknown) => ({ ok: false as const, why: "lost" as const, ticks: 0, said: e instanceof Error ? e.message : "failed" }));
          await beat(sql, h.id, p.ticks);
          if (!p.ok) { const more = await trouble(sql, me, p.why, p.said); await dropFilm(sql, h.id, p.why); return { why: p.why, ...more, quota: await filmQuota(sql, me) }; }
          await keepPlan(sql, h.id, p.plan, (was && showFilm(was).scenes) ?? []);
          return { ...(await now(sql, me, h.id)), quota: await filmQuota(sql, me) };
        });
      }, { most: 2_000_000 }),
    },
  },
});
