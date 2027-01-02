import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { arena, battle, fighting } from "@/lib/home/battles.server";
import { members } from "@/lib/home/guard.server";

/** Battles in the LIVEs Tyrone watches. Members only, and there's nothing to change here: a LIVE's receipts take its battles with them. */
export const Route = createFileRoute("/api/home/battles")({
  server: {
    handlers: {
      GET: members("battles", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const id = q.get("id") ?? "";
        if (id) {
          const b = /^tt_\d{3,30}:\d{3,25}$/.test(id) ? await battle(sql, me, id) : null;
          return b ? json(b) : json({ error: "nobody" }, 404);
        }
        if (q.has("on")) return json({ now: Date.now(), on: await fighting(sql, me) });
        return json(await arena(sql, me));
      }),
    },
  },
});
