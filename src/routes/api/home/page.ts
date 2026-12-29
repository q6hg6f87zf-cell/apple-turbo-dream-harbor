import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow, dropNote, flagNote, giveFive, leaveNote, readFolks, readPage, visit } from "@/lib/home/accounts.server";
import { dayOf } from "@/lib/home/bag";
import { doIt, giveTo, splashFor } from "@/lib/home/purse.server";
import { members } from "@/lib/home/guard.server";
import { ringBell } from "@/lib/home/romp.server";
import { readDoor, readNote, tidy } from "@/lib/home/shape";
import { inBackground } from "@/lib/live/ear.server";

/** Members' pages: read one, look through them all, give a high five, leave a note on the porch. */
export const Route = createFileRoute("/api/home/page")({
  server: {
    handlers: {
      GET: members("home page", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        if (q.has("find")) return json({ folks: await readFolks(sql, tidy(q.get("find"), 24)) });
        const page = await readPage(sql, me, readDoor({ username: q.get("who") }).username);
        return page ? json({ page }) : json({ error: "nobody" }, 404);
      }),
      POST: members("home page", async ({ sql, me, body }) => {
        const who = readDoor({ username: body.who }).username;
        const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/.test(body.id) ? body.id : "";
        if (body.do === "five") return (await giveFive(sql, me, who)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (body.do === "visit") {
          const r = await visit(sql, me, who, dayOf(Date.now()));
          if (r !== "ok") return json({ error: r }, r === "nobody" ? 404 : 409);
          void inBackground(ringBell(sql, me, who));
          const g = await doIt(sql, me, { do: "visit" });
          return json({ ok: true, dust: g.ok ? g.gave.dust : 0 });
        }
        // A drop of water on their garden, or a flower out of yours.
        if (body.do === "splash" || body.do === "give") {
          if (!(await allow(sql, `garden:${me.id}`, 30, 60))) return json({ error: "slow down" }, 429);
          const r = body.do === "splash" ? await splashFor(sql, me, who) : await giveTo(sql, me, who, typeof body.k === "string" ? body.k : "");
          return r.ok ? json({ ok: true, bag: r.bag, gave: r.gave }) : json({ error: r.error }, r.error === "nobody" ? 404 : 409);
        }
        if (body.do === "note") {
          const text = readNote(body.text);
          if (!text) return json({ error: "text" }, 422);
          if (!(await allow(sql, `note:${me.id}`, 20, 1440))) return json({ error: "slow down" }, 429);
          return (await leaveNote(sql, me, who, text)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        }
        if (body.do === "drop" && id) return (await dropNote(sql, me, id)) ? json({ ok: true }) : json({ error: "not yours" }, 403);
        if (body.do === "flag" && id) {
          await flagNote(sql, id);
          return json({ ok: true });
        }
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
