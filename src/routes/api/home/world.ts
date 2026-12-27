import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { readDoor } from "@/lib/home/shape";
import { readTie, readWorld } from "@/lib/home/world.server";

/** The map, or with ?who= everything counted between you and one person. */
export const Route = createFileRoute("/api/home/world")({
  server: {
    handlers: {
      GET: members("world", async ({ request, sql, me }) => {
        const who = new URL(request.url).searchParams.get("who");
        if (who === null) return json(await readWorld(sql, me));
        const tie = await readTie(sql, me, readDoor({ username: who }).username);
        return tie ? json({ tie }) : json({ error: "nobody" }, 404);
      }),
    },
  },
});
