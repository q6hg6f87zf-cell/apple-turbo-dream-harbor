import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { dropEpisode, dropStory, mark, newFile, playLink, saveEpisode, saveStory, stories } from "@/lib/home/stories.server";

const idIn = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
/** The Stories app: what's on, a link to play one, where everybody's up to, and Brent's side of it. */
export const Route = createFileRoute("/api/home/stories")({
  server: {
    handlers: {
      GET: members("stories", async ({ request, sql, me }) => {
        const play = new URL(request.url).searchParams.get("play");
        if (play === null) return json(await stories(sql, me));
        const url = idIn(play) ? await playLink(sql, me, play) : null;
        return url ? json({ url }) : json({ error: "nobody" }, 404);
      }),
      POST: members("stories", async ({ sql, me, body }) => {
        const id = idIn(body.id);
        if (body.do === "mark" && id) {
          await mark(sql, me, id, body);
          return json({ ok: true });
        }
        if (!me.owner) return json({ error: "not yours" }, 403);
        if (body.do === "file") {
          const f = newFile(body.kind);
          return f ? json({ ok: true, ...f }) : json({ error: "file" }, 422);
        }
        if (body.do === "episode") {
          const r = await saveEpisode(sql, me, body);
          return typeof r === "string" ? json({ ok: true, id: r }) : json(r, 422);
        }
        if (body.do === "story") return (await saveStory(sql, body)) ? json({ ok: true }) : json({ error: "title" }, 422);
        if (body.do === "drop" && id) return (await dropEpisode(sql, id)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (body.do === "dropstory" && id) return (await dropStory(sql, id)) ? json({ ok: true }) : json({ error: "full" }, 409);
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
