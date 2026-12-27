import { createFileRoute } from "@tanstack/react-router";
import { json, rateLimit } from "@/lib/bridge/auth.server";
import type { Me } from "@/lib/squad/contract";
import { viewer } from "@/lib/squad/member.server";
import { forgetMemory, readMe, setHidden } from "@/lib/squad/store";

/** Your own corner: your card, whether your name shows, and what Tyrone remembers about you. */
export const Route = createFileRoute("/api/squad/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const who = await viewer(request);
          if (who.state === "blocked") return who.response;
          const me: Me = who.state === "member" ? await readMe(who.sql, who.member) : who.state === "guest" ? { state: "guest" } : { state: "not-member", name: who.name };
          return json(me);
        } catch (error) {
          console.error("[squad me]", error instanceof Error ? error.message : "failed");
          return json({ error: "unavailable" }, 503);
        }
      },
      POST: async ({ request }) => {
        let body: { hidden?: unknown; forget?: unknown };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ error: "bad json" }, 400);
        }
        try {
          const who = await viewer(request);
          if (who.state === "blocked") return who.response;
          if (who.state !== "member") return json({ error: who.state }, who.state === "guest" ? 401 : 403);
          const id = who.member.discordId;
          if (!rateLimit(`me:${id}`, 60)) return json({ error: "rate limited" }, 429);
          if (typeof body?.hidden === "boolean") await setHidden(who.sql, id, body.hidden);
          else if (typeof body?.forget === "string" && body.forget.length <= 64) await forgetMemory(who.sql, id, body.forget);
          else return json({ error: "nothing to change" }, 400);
          return json({ ok: true });
        } catch (error) {
          console.error("[squad me]", error instanceof Error ? error.message : "failed");
          return json({ error: "unavailable" }, 503);
        }
      },
    },
  },
});
