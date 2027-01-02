import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { readDoor } from "@/lib/home/shape";
import { loadPic } from "@/lib/live/faces.server";
import { loadBig } from "@/lib/home/tiktok.server";
import { dropFace, flagFace, loadFace, readFace, saveFace } from "@/lib/home/world.server";

/** Profile pictures. Members only, like everything else about people. */
export const Route = createFileRoute("/api/home/face")({
  server: {
    handlers: {
      GET: members("face", async ({ request, sql }) => {
        const q = new URL(request.url).searchParams;
        // `tt` is somebody who was in a LIVE and may not have an account here: their TikTok picture, from the copy we kept.
        // `big` is the larger one off their TikTok card.
        const f = q.has("big") ? await loadBig(sql, q.get("big") ?? "") : q.has("tt") ? await loadPic(sql, q.get("tt") ?? "") : await loadFace(sql, readDoor({ username: q.get("who") }).username);
        if (!f) return json({ error: "nobody" }, 404);
        // The address changes with the picture, so a browser may keep it. "private" keeps it out of shared caches.
        return new Response(f.body, { headers: { "Content-Type": f.mime, "Cache-Control": "private, max-age=604800, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" } });
      }),
      POST: members("face", async ({ sql, me, body }) => {
        if (body.drop === true) return json({ ok: await dropFace(sql, me.username) });
        if (typeof body.flag === "string") {
          await flagFace(sql, readDoor({ username: body.flag }).username);
          return json({ ok: true });
        }
        const f = readFace(body.face);
        if (!f) return json({ error: "picture" }, 422);
        if (!(await allow(sql, `face:${me.id}`, 30, 1440))) return json({ error: "slow down" }, 429);
        return json({ ok: true, face: await saveFace(sql, me.id, f) });
      }, { most: 560_000 }),
    },
  },
});
