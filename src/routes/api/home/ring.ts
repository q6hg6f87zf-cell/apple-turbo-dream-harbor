import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { addPart, dropRing, editRing, finishRing, newRing, part, rings, ringSets, saveSet, thumbOf, wore } from "@/lib/home/rings.server";

const KEEP = { "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" };
const idIn = (v: unknown) => (typeof v === "string" && /^[\w-]{1,60}$/.test(v) ? v : "");
const raw = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9+/]+=*$/.test(v) ? Buffer.from(v, "base64") : Buffer.alloc(0));

/** The ring shelf. Members look and save; only Brent adds, edits or takes away. */
export const Route = createFileRoute("/api/home/ring")({
  server: {
    handlers: {
      GET: members("ring", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const id = idIn(q.get("id"));
        if (!id) return json({ rings: await rings(sql, me.owner, me.id), sets: await ringSets(sql) });
        const body = q.has("part") ? await part(sql, id, Number(q.get("part"))) : await thumbOf(sql, id);
        // A piece of a file, not a picture yet. The page puts them together and checks nothing changed on the way.
        return body ? new Response(new Uint8Array(body), { headers: { ...KEEP, "Content-Type": q.has("part") ? "application/octet-stream" : "image/webp" } }) : json({ error: "nobody" }, 404);
      }),
      POST: members("ring", async ({ sql, me, body }) => {
        const id = idIn(body.id);
        if (body.do === "wore") return json({ ok: true, kept: await wore(sql, id, me.id) });
        if (!me.owner) return json({ error: "not yours" }, 403);
        if (body.do === "new") {
          const made = await newRing(sql, body.ring, raw(body.thumb));
          return made ? json({ ok: true, id: made }) : json({ error: "ring" }, 422);
        }
        const done =
          body.do === "part" ? await addPart(sql, id, Number(body.n), raw(body.data))
          : body.do === "finish" ? await finishRing(sql, id)
          : body.do === "edit" ? await editRing(sql, id, { name: body.name, about: body.about, shelf: body.shelf, retired: body.retired })
          : body.do === "drop" ? await dropRing(sql, id)
          : body.do === "set" ? await saveSet(sql, body)
          : false;
        return done ? json({ ok: true }) : json({ error: "ring" }, 422);
      }, { most: 4_100_000 }),
    },
  },
});
