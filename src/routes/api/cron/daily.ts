import { createFileRoute } from "@tanstack/react-router";
import { cron } from "@/lib/home/schedule.server";

/** Daily digest for each member's page. Protected by CRON_SECRET. */
export const Route = createFileRoute("/api/cron/daily")({
  server: { handlers: { GET: async ({ request }) => cron("daily", request) } },
});
