import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { forgetAll, memoryPages, readMemory, readSoul, saveMemory, saveSoul } from "@/lib/home/docs.server";
import { SOUL_MD } from "@/lib/home/soul";
import { members } from "@/lib/home/guard.server";

/** memory.md for everybody, soul.md for Brent. */
export const Route = createFileRoute("/api/home/doc")({
  server: {
    handlers: {
      GET: members("doc", async ({ request, sql, me }) => {
        if (new URL(request.url).searchParams.has("soul")) return me.owner ? json({ soul: await readSoul(sql), first: SOUL_MD }) : json({ error: "not yours" }, 403);
        return json({ memory: await readMemory(sql, me.id), pages: await memoryPages(sql, me.id) });
      }),
      POST: members("doc", async ({ sql, me, body }) => {
        if (typeof body.memory === "string") return json({ ok: true, memory: await saveMemory(sql, me.id, body.memory) });
        if (body.forget === true) {
          await forgetAll(sql, me.id);
          return json({ ok: true });
        }
        if (typeof body.soul === "string" && me.owner) return (await saveSoul(sql, body.soul)) ? json({ ok: true }) : json({ error: "short" }, 422);
        return json({ error: "nothing to do" }, 400);
      }, { most: 60_000 }),
    },
  },
});
