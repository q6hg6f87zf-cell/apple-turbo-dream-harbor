import { createFileRoute } from "@tanstack/react-router";
import { json, requireTrustedWriter } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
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
          return json({ ok: true, ...(await applySync(await getSql(), parsed.value)) });
        } catch (error) {
          console.error("[squad sync]", error instanceof Error ? error.message : "failed");
          return json({ error: "not stored" }, 503);
        }
      },
    },
  },
});
