import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { bringLink, copies, goBack, lookInside, makeCopy, saveLink } from "@/lib/home/copies.server";
import { members } from "@/lib/home/guard.server";

/** Brent's copies of the site: the list, one more, one for his phone, and the way back to any of them. */
export const Route = createFileRoute("/api/home/backup")({
  server: {
    handlers: {
      GET: members("backup", async ({ sql }) => json(await copies(sql)), { owner: true }),
      POST: members("backup", async ({ sql, me, body }) => {
        if (body.do === "make") {
          if (!(await allow(sql, `copy:${me.id}`, 12, 60))) return json({ error: "slow down" }, 429);
          const made = await makeCopy(sql, "hand");
          return typeof made === "string" ? json({ error: "copy", said: made }, 502) : json({ ok: true, ...(await copies(sql)) });
        }
        if (body.do === "save") { const url = saveLink(body.id); return url ? json({ ok: true, url }) : json({ error: "gone" }, 404); }
        if (body.do === "bring") { const to = bringLink(); return to ? json({ ok: true, ...to }) : json({ error: "copy" }, 409); }
        if (body.do === "look" || body.do === "back") {
          // His account isn't enough on its own. It takes the code it was locked with as well.
          const code = typeof body.code === "string" ? body.code.slice(0, 200) : "";
          if (!(await allow(sql, `copy-code:${me.id}`, 12, 60))) return json({ error: "slow down" }, 429);
          const r = body.do === "look" ? await lookInside(sql, body.id, code) : await goBack(sql, body.id, code);
          return typeof r === "string" ? json({ error: r }, r === "code" ? 401 : r === "gone" ? 404 : r === "file" ? 422 : 503) : json({ ok: true, ...(body.do === "look" ? { inside: r } : r) });
        }
        return json({ error: "nothing to do" }, 400);
      }, { owner: true }),
    },
  },
});
