import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { dayOf } from "@/lib/home/bag";
import { ask, block, end, no, pull, readFriends, toldNews, unblock, yes } from "@/lib/home/friends.server";
import { members } from "@/lib/home/guard.server";
import { readDoor } from "@/lib/home/shape";

/** Friends: asking, answering, and shutting the door. Only ever your own. */
export const Route = createFileRoute("/api/home/friends")({
  server: {
    handlers: {
      GET: members("friends", async ({ sql, me }) => json(await readFriends(sql, me, dayOf(Date.now())))),
      POST: members("friends", async ({ sql, me, body }) => {
        if (body.do === "told") { await toldNews(sql, me); return json({ ok: true }); }
        const who = readDoor({ username: body.who }).username;
        if (!who) return json({ error: "nobody" }, 404);
        if (!(await allow(sql, `friends:${me.id}`, 60, 10))) return json({ error: "slow down" }, 429);
        if (body.do === "ask") { const r = await ask(sql, me, who); return r === "ok" || r === "friends" ? json({ ok: true, tie: r === "ok" ? "asked" : "friends" }) : json({ error: r }, r === "slow down" ? 429 : r === "nobody" ? 404 : 409); }
        if (body.do === "yes") { const r = await yes(sql, me, who); return r === "ok" ? json({ ok: true }) : json({ error: r }, r === "nobody" ? 404 : 409); }
        if (body.do === "block") { const r = await block(sql, me, who); return r === "ok" ? json({ ok: true }) : json({ error: r }, r === "nobody" ? 404 : 403); }
        const f = body.do === "no" ? no : body.do === "pull" ? pull : body.do === "end" ? end : body.do === "unblock" ? unblock : null;
        if (!f) return json({ error: "nothing to do" }, 400);
        await f(sql, me, who);
        return json({ ok: true });
      }),
    },
  },
});
