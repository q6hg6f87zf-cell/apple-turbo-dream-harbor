import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { EVERYONE_PER_DAY, PER_DAY, readTurns, talk } from "@/lib/home/talk.server";

/** Say something to Tyrone. Nothing is stored here: the browser holds the conversation. */
export const Route = createFileRoute("/api/home/talk")({
  server: {
    handlers: {
      POST: members("talk", async ({ sql, me, body }) => {
        const turns = readTurns(body.turns);
        if (!turns) return json({ error: "say something" }, 422);
        if (!process.env.XAI_API_KEY?.trim()) return json({ error: "asleep" }, 409);
        if (!(await allow(sql, `talk:${me.id}`, PER_DAY, 1440))) return json({ error: "enough for today" }, 429);
        if (!(await allow(sql, "talk:everyone", EVERYONE_PER_DAY, 1440))) return json({ error: "enough for today" }, 429);
        const text = await talk(turns, me.profile);
        return text ? json({ text }) : json({ error: "asleep" }, 502);
      }),
    },
  },
});
