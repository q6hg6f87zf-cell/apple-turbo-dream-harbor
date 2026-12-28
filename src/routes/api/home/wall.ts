import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { readWall, saveWall, stickOn, takeDown, unstick } from "@/lib/home/board.server";
import { members } from "@/lib/home/guard.server";
import { readDoor } from "@/lib/home/shape";

/** Bulletin boards: anybody's to look at, your own to change, and a sticker to leave on somebody else's. */
export const Route = createFileRoute("/api/home/wall")({
  server: {
    handlers: {
      GET: members("board", async ({ request, sql, me }) => {
        const who = new URL(request.url).searchParams.get("who");
        const wall = await readWall(sql, me, who ? readDoor({ username: who }).username : "");
        return wall ? json({ wall }) : json({ error: "nobody" }, 404);
      }),
      POST: members("board", async ({ sql, me, body }) => {
        const who = readDoor({ username: body.who }).username;
        if (body.do === "save") { const r = await saveWall(sql, me, body.board, typeof body.rev === "number" ? Math.trunc(body.rev) : 0); return r.ok ? json(r) : json({ error: r.error }, r.error === "slow down" ? 429 : r.error === "old" ? 409 : 413); }
        if (body.do === "stick" && who) { const r = await stickOn(sql, me, who, body.stamp); return r === "ok" ? json({ ok: true }) : json({ error: r }, r === "slow down" ? 429 : r === "nobody" ? 404 : 400); }
        if (body.do === "unstick" && who) return (await unstick(sql, me, who)) ? json({ ok: true }) : json({ error: "nothing" }, 404);
        if (body.do === "down" && who) return (await takeDown(sql, me, who, Number(body.id))) ? json({ ok: true }) : json({ error: "not yours" }, 403);
        return json({ error: "nothing to do" }, 400);
      }, { most: 300_000 }),
    },
  },
});
