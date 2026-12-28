import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { allow } from "@/lib/home/accounts.server";
import { addressOf, isPreview, sameSite } from "@/lib/home/guard.server";
import { knock } from "@/lib/home/tickets.server";

/** Somebody who can't get in, asking Brent for a hand. The only ticket that doesn't need an account. */
export const Route = createFileRoute("/api/home/knock")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (isPreview()) return json({ error: "practice" }, 503);
        if (!sameSite(request)) return json({ error: "wrong site" }, 403);
        try {
          const text = await request.text();
          if (text.length > 8000) return json({ error: "too big" }, 413);
          const b = JSON.parse(text) as Record<string, unknown>;
          const sql = await getSql();
          // A few an hour from one place, and a ceiling for the whole site, so nobody can bury the desk.
          if (!(await allow(sql, `knock:${addressOf(request)}`, 4, 60)) || !(await allow(sql, "knock:all", 60, 60))) return json({ error: "slow down" }, 429);
          return (await knock(sql, b && typeof b === "object" ? b : {})) ? json({ ok: true }) : json({ error: "email" }, 422);
        } catch (error) {
          console.error("[knock]", error instanceof Error ? error.message : "failed");
          return json({ error: "unavailable" }, 503);
        }
      },
    },
  },
});
