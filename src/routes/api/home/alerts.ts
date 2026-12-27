import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { dropPush, pushKeys, readSub, savePush } from "@/lib/home/push.server";

/** Turn "Brent's LIVE" alerts on or off for this phone or computer. */
export const Route = createFileRoute("/api/home/alerts")({
  server: {
    handlers: {
      GET: members("alerts", async ({ sql }) => json({ key: (await pushKeys(sql)).pub })),
      POST: members("alerts", async ({ sql, me, body }) => {
        if (typeof body.off === "string") await dropPush(sql, me.id, body.off.slice(0, 900));
        else {
          const sub = readSub(body.on);
          if (!sub) return json({ error: "not a push address" }, 422);
          await savePush(sql, me.id, sub);
        }
        return json({ ok: true });
      }),
    },
  },
});
