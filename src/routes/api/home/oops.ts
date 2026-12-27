import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { allow } from "@/lib/home/accounts.server";
import { addressOf, isPreview, sameSite } from "@/lib/home/guard.server";
import { oops } from "@/lib/home/oops.server";

/** Something broke in somebody's browser. Works at the gate too, which is where it would matter most. */
export const Route = createFileRoute("/api/home/oops")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (isPreview() || !sameSite(request)) return json({ ok: true });
        try {
          const text = await request.text();
          if (text.length > 4000) return json({ ok: true });
          const b = JSON.parse(text) as Record<string, unknown>;
          const sql = await getSql();
          if (await allow(sql, `oops:${addressOf(request)}`, 20, 60)) await oops(sql, b.place, b.said, b.phone);
        } catch { /* An error about an error helps nobody. */ }
        return json({ ok: true });
      },
    },
  },
});
