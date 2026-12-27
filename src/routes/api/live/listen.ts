import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { inBackground, listen, readEar } from "@/lib/live/ear.server";

/** A member's browser asking somebody to go and listen. If someone already is, nothing happens. */
export const Route = createFileRoute("/api/live/listen")({
  server: {
    handlers: {
      POST: members("ear", async ({ sql, me, body }) => {
        const now = me.owner && body.now === true;
        const ear = await readEar(sql);
        if (ear.state === "nokey") return json({ state: "nokey" }, 409);
        if (ear.knock || (now && !ear.on)) void inBackground(listen(sql, { now }));
        return json({ state: ear.state }, 202);
      }),
    },
  },
});
