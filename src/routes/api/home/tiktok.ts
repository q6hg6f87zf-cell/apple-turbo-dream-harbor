import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { tiktokCard } from "@/lib/home/tiktok.server";

/** What TikTok shows about somebody in the Standings who has no page here. Members only, and only people Tyrone's met. */
export const Route = createFileRoute("/api/home/tiktok")({
  server: {
    handlers: {
      GET: members("tiktok", async ({ request, sql, me }) => {
        if (!(await allow(sql, `tiktok-open:${me.id}`, 240, 60))) return json({ error: "slow down" }, 429);
        const c = await tiktokCard(sql, me, new URL(request.url).searchParams.get("k") ?? "");
        return c ? json(c) : json({ error: "nobody" }, 404);
      }),
    },
  },
});
