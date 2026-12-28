import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { addEntries, draws, dropDraw, editDraw, entriesOf, giftNames, linkEntry, lockDraw, newDraw, reopenDraw, runDraw, sentPrize, setEntry, tellDraw } from "@/lib/home/draws.server";
import { members } from "@/lib/home/guard.server";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
/** Draws. The winner is picked here, never in the browser. */
export const Route = createFileRoute("/api/home/draw")({
  server: {
    handlers: {
      GET: members("draw", async ({ request, sql, me }) => {
        const id = uuid(new URL(request.url).searchParams.get("id"));
        if (!id) return json({ draws: await draws(sql, me), gifts: await giftNames(sql, me) });
        const r = await entriesOf(sql, me, id);
        return r ? json(r) : json({ error: "nobody" }, 404);
      }),
      POST: members("draw", async ({ sql, me, body }) => {
        if (!(await allow(sql, `draw:${me.id}`, 200, 60))) return json({ error: "slow down" }, 429);
        if (body.do === "new") {
          const id = await newDraw(sql, me, body);
          return id ? json({ ok: true, id }) : json({ error: "check" }, 422);
        }
        const id = uuid(body.id);
        if ((body.do === "run" || body.do === "lock") && id) {
          const r = body.do === "lock" ? await lockDraw(sql, me, id) : await runDraw(sql, me, id);
          return r === null ? json({ error: "closed" }, 409) : typeof r === "string" ? json({ error: r }, 422) : json({ ok: true, draw: r, now: Date.now() });
        }
        const done = !id ? false : body.do === "tell" ? await tellDraw(sql, id) : body.do === "add" ? await addEntries(sql, me, id, body.text) : body.do === "entry" ? await setEntry(sql, me, id, String(body.entry), body.tickets) : body.do === "link" ? await linkEntry(sql, me, id, String(body.entry), body.u) : body.do === "open" ? await reopenDraw(sql, me, id) : body.do === "sent" ? await sentPrize(sql, me, id, body.on !== false) : body.do === "edit" ? await editDraw(sql, me, id, body) : body.do === "drop" ? await dropDraw(sql, me, id) : false;
        return done ? json({ ok: true }) : json({ error: "check" }, 422);
      }, { most: 200_000 }),
    },
  },
});
