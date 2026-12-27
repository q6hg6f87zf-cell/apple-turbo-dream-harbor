import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { CATEGORIES, PERIODS } from "@/lib/squad/contract";
import { viewer } from "@/lib/squad/member.server";
import { readBoard } from "@/lib/squad/store";

/** Names and ranks. Only for people Tyrone has met. */
export const Route = createFileRoute("/api/squad/board")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const period = PERIODS.find((p) => p === (url.searchParams.get("period") ?? "week"));
        const category = CATEGORIES.find((c) => c === (url.searchParams.get("category") ?? "points"));
        if (!period || !category) return json({ error: "unknown board" }, 400);
        try {
          const who = await viewer(request);
          if (who.state !== "in") return json({ error: who.state }, who.state === "guest" ? 401 : 403);
          return json({ board: await readBoard(who.sql, who.me.personKey, period, category) });
        } catch (error) {
          console.error("[squad board]", error instanceof Error ? error.message : "failed");
          return json({ error: "unavailable" }, 503);
        }
      },
    },
  },
});
