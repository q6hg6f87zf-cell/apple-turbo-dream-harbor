import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { readToday } from "@/lib/home/pocket";
import { onPocket, readPocket } from "@/lib/home/pocket.server";

/** Goals and notes, under the chat with Tyrone. */
export const Route = createFileRoute("/api/home/pocket")({
  server: {
    handlers: {
      GET: members("pocket", async ({ request, sql, me }) => json(await readPocket(sql, me.id, readToday(new URL(request.url).searchParams.get("day"))))),
      POST: members("pocket", async ({ sql, me, body }) => {
        if (!(await allow(sql, `pocket:${me.id}`, 400, 60))) return json({ error: "slow down" }, 429);
        if (!(await onPocket(sql, me.id, body))) return json({ error: "check" }, 422);
        return json({ ok: true, ...(await readPocket(sql, me.id, readToday(body.day))) });
      }),
    },
  },
});
