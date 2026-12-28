import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { readPart, takePart } from "@/lib/home/papers.server";
import { xaiOn } from "@/lib/home/xai.server";

/** A file for Tyrone to open, a piece at a time. The last piece sends it on to xAI, and the answer says what to call it by. */
export const Route = createFileRoute("/api/home/paper")({
  server: {
    handlers: {
      POST: members("paper", async ({ sql, me, body }) => {
        if (!xaiOn()) return json({ error: "asleep" }, 503);
        const part = readPart(body);
        if (!part) return json({ error: "file" }, 422);
        const r = await takePart(sql, me, part);
        if (!r.ok) return json({ error: r.error }, { "slow down": 429, asleep: 503, unavailable: 502, big: 413, file: 422, empty: 422 }[r.error]);
        return json({ ok: true, paper: r.paper });
      }, { most: 4_200_000 }),
    },
  },
});
