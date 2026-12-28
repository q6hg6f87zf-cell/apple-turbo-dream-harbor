import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { FIXES_A_DAY, FIXES_AN_HOUR, MOST_ROUGH, neverOf, readKind, readPrompt, readRatio, readRefs, readSize, readStyle, soon, TRIES_A_DAY, type Why } from "@/lib/home/images";
import { commit, decent, draw, fix, fixAllowed, hold, imagesOn, making, mine, note, one, onTeam, paused, quota, refund, settle, spent, starts } from "@/lib/home/images.server";
import { oops } from "@/lib/home/oops.server";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : null);

/** The Nightkiln, and Fix Prompt. Members only, and every number that matters is worked out here. */
export const Route = createFileRoute("/api/home/image")({
  server: {
    handlers: {
      GET: members("image", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const key = uuid(q.get("key"));
        if (key) return json({ one: await one(sql, me, key), quota: await quota(sql, me) });
        const [left, now, all] = await Promise.all([quota(sql, me), making(sql, me), q.has("mine") ? mine(sql, me) : undefined]);
        return json({ on: imagesOn(), quota: left, making: now, ...(all && { mine: all }) });
      }),
      POST: members("image", async ({ sql, me, body }) => {
        if (body.do === "fix") {
          const rough = readPrompt(body.prompt, MOST_ROUGH);
          if (!rough) return json({ error: "prompt" }, 422);
          if (!imagesOn()) return json({ error: "asleep" }, 503);
          if (await paused(sql)) return json({ error: "paused" }, 503);
          if (!(await fixAllowed(sql, me, FIXES_AN_HOUR, FIXES_A_DAY))) return json({ error: "slow down" }, 429);
          const r = await fix(rough, fetch, readKind(body.start));
          if (r) await spent(sql, me.id, "fix", r.ticks);
          return r ? json({ ok: true, prompt: r.prompt }) : json({ error: "lost" }, 502);
        }
        if (body.do !== "make") return json({ error: "nothing to do" }, 400);
        const [key, wanted, ratio, prompt] = [uuid(body.key), readSize(body.size), readRatio(body.ratio), readPrompt(body.prompt)];
        // Anything that isn't on the list is refused, not rounded to the nearest thing that is.
        if (!wanted) return json({ error: "size" }, 400);
        if (!ratio) return json({ error: "ratio" }, 400);
        if (!key) return json({ error: "key" }, 400);
        if (!prompt) return json({ error: "prompt" }, 422);
        if (!imagesOn()) return json({ error: "asleep" }, 503);
        const refs = readRefs(body.refs);
        const kind = refs.length ? readKind(body.kind) : "new";
        if (Array.isArray(body.refs) && body.refs.length !== refs.length) return json({ error: "refs" }, 400);
        const before = await quota(sql, me);
        if (before.paused) return json({ error: "paused" }, 503);
        // A size that's coming soon is made at the everyday one instead, whoever's asking.
        const size = soon(before, wanted) ? "1k" : wanted;
        const from = refs.length ? await starts(sql, me, refs) : [];
        if (!from) return json({ error: "gone" }, 404);
        const full = (q: typeof before) => json({ error: "limit", bucket: size, remaining: q.remaining, resetAt: q.resetAt }, 429);
        if (!before.free && !before.remaining[size]) return full(before);
        const ask = { key, size, ratio, prompt, kind: kind === "new" && refs.length ? ("like" as const) : kind, refs, style: readStyle(body.style) };
        const h = await hold(sql, me, ask);
        if (!h.ok) return h.error === "limit" ? full(await quota(sql, me)) : json({ error: h.error }, h.error === "already" ? 409 : 503);
        // Counted here, so it's goes that really reach xAI, not taps that were turned away at the door.
        if (!(await onTeam(sql, me)) && !(await allow(sql, `image-try:${me.id}`, TRIES_A_DAY, 1440))) {
          await refund(sql, h.id, "crowded");
          return json({ error: "slow down", remaining: before.remaining, resetAt: before.resetAt }, 429);
        }
        const out = new TextEncoder();
        let gone = false;
        // The slot's held, so from here it's a stream: a sign of life every few seconds keeps a phone from giving up on it.
        // If they close the page it carries on regardless, and the picture's there when they come back.
        const stream = new ReadableStream<Uint8Array>({
          async start(c) {
            const put = (o: object) => { if (!gone) try { c.enqueue(out.encode(`${JSON.stringify(o)}\n`)); } catch { gone = true; } };
            const pulse = setInterval(() => put({ beat: 1 }), 4000);
            let [why, ticks, photo]: [Why, number, string | null] = ["lost", 0, null];
            try {
              put({ thread: await note(sql, me, h.id, ask, uuid(body.thread)) });
              // Never dressed down, whoever's picture it is. It isn't sent, and it doesn't count.
              const fine = !from.length ? { ok: true, ticks: 0 } : neverOf(prompt) ? { ok: false, ticks: 0 } : await decent(prompt);
              if (fine.ticks) await spent(sql, me.id, "fix", fine.ticks);
              const p = fine.ok ? await draw(ask, fetch, 1500, from) : ({ ok: false, why: fine.ok === false ? "moderated" : "lost", ticks: 0, said: "ours" } as const);
              ticks = p.ticks;
              if (p.ok) { why = "storage"; photo = await commit(sql, h.id, p); } else {
                why = p.why;
                if (why !== "moderated" && why !== "prompt") { console.error("[image]", why, p.said); if (why === "asleep") await oops(sql, "server: image", `xAI refused the key or the model: ${p.said}`); }
              }
            } catch (error) {
              console.error("[image]", error instanceof Error ? error.message : "failed");
            }
            if (!photo) await refund(sql, h.id, why, ticks).catch(() => undefined);
            put({ ...(photo ? { photo } : { why }), quota: await quota(sql, me).catch(() => before) });
            clearInterval(pulse);
            if (!gone) try { c.close(); } catch { /* They've gone. */ }
            if (photo) await settle(sql, photo);
          },
          cancel() { gone = true; },
        });
        return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff" } });
      }),
    },
  },
});
