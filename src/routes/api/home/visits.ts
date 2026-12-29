import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { dayOf } from "@/lib/home/bag";
import { members } from "@/lib/home/guard.server";
import { isRomp } from "@/lib/home/romp";
import { company, romp } from "@/lib/home/romp.server";
import { readDoor } from "@/lib/home/shape";

/** Georgies who've come over: who's at a playground right now, and the things they do together. */
export const Route = createFileRoute("/api/home/visits")({
  server: {
    handlers: {
      GET: members("visits", async ({ request, sql, me }) => {
        const who = new URL(request.url).searchParams.get("who");
        const c = await company(sql, me, who ? readDoor({ username: who }).username || "-" : "", dayOf(Date.now()));
        return c ? json(c) : json({ error: "nobody" }, 404);
      }),
      POST: members("visits", async ({ sql, me, body }) => {
        if (!isRomp(body.kind)) return json({ error: "nothing to do" }, 400);
        if (!(await allow(sql, `romp:${me.id}`, 40, 60))) return json({ error: "slow down" }, 429);
        const r = await romp(sql, me, readDoor({ username: body.host }).username, readDoor({ username: body.guest }).username, body.kind, dayOf(Date.now()));
        return r ? json({ ok: true, ...r }) : json({ error: "not here" }, 409);
      }),
    },
  },
});
