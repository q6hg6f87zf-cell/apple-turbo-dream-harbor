import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import type { Pulse } from "@/lib/squad/contract";
import { readPulse } from "@/lib/squad/store";

const EMPTY: Pulse = { live: null, week: null, updatedAt: null };

/**
 * The public numbers. Vercel's edge answers for everyone and asks the database
 * at most once every 5 seconds, however many people have the app open.
 */
export const Route = createFileRoute("/api/squad/pulse")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await readPulse(await getSql()), {
            headers: { "Cache-Control": "public, max-age=0, s-maxage=5, stale-while-revalidate=30", "X-Content-Type-Options": "nosniff" },
          });
        } catch (error) {
          console.error("[squad pulse]", error instanceof Error ? error.message : "failed");
          return Response.json(EMPTY, { status: 503, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
