import { createFileRoute } from "@tanstack/react-router";
import { cron } from "@/lib/home/schedule.server";

/** Nightly memory tidy-up. Protected by CRON_SECRET. */
export const Route = createFileRoute("/api/cron/memory")({
  server: { handlers: { GET: async ({ request }) => cron("memory", request) } },
});
