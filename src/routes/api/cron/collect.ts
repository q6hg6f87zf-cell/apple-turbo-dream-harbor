import { createFileRoute } from "@tanstack/react-router";
import { cron } from "@/lib/home/schedule.server";

/** Collects finished background batches and writes their results. Protected by CRON_SECRET. */
export const Route = createFileRoute("/api/cron/collect")({
  server: { handlers: { GET: async ({ request }) => cron("collect", request) } },
});
