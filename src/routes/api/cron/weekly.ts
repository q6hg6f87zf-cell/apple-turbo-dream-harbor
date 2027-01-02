import { createFileRoute } from "@tanstack/react-router";
import { cron } from "@/lib/home/schedule.server";

/** Weekly recap for each member's page. Protected by CRON_SECRET. */
export const Route = createFileRoute("/api/cron/weekly")({
  server: { handlers: { GET: async ({ request }) => cron("weekly", request) } },
});
