import { createFileRoute } from "@tanstack/react-router";
import { json, requireTrustedWriter } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { holler } from "@/lib/home/push.server";
import { parseSync } from "@/lib/squad/contract";
import { applySync } from "@/lib/squad/store";

const MAX_BYTES = 2_000_000;

/** Tyrone's way in. Same shared key as his memory bridge. */
export const Route = createFileRoute("/api/squad/sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = requireTrustedWriter(request);
        if (denied) return denied;
        const raw = await request.text();
        if (raw.length > MAX_BYTES) return json({ error: "too large" }, 413);
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          return json({ error: "bad json" }, 400);
        }
        const parsed = parseSync(body);
        if (!parsed.ok) return json({ error: parsed.error }, 422);
        try {
          const sql = await getSql();
          const done = await applySync(sql, parsed.value);
          const live = parsed.value.live;
          // The first word of a new LIVE is what sends the alerts.
          if (done.applied && live?.on && Date.now() - live.startedAt < 30 * 60_000) await holler(sql, live.id).catch(() => 0);
          return json({ ok: true, ...done });
        } catch (error) {
          console.error("[squad sync]", error instanceof Error ? error.message : "failed");
          return json({ error: "not stored" }, 503);
        }
      },
    },
  },
});
