import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allMine, opened } from "@/lib/home/bonus.server";
import { members } from "@/lib/home/guard.server";
import { newest } from "@/lib/home/fire.server";
import { cry, dropEvent, goTo, happenings, readNow, saveEvent } from "@/lib/home/town.server";
import { deskOf, inBackground, listen } from "@/lib/live/ear.server";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
/** The page's heartbeat, every half minute or so: what's on, what's new, and the small jobs that come round. */
export const Route = createFileRoute("/api/home/now")({
  server: {
    handlers: {
      GET: members("now", async ({ request, sql, me }) => {
        if (new URL(request.url).searchParams.has("gifts")) return json({ gifts: await allMine(sql, me) });
        if (new URL(request.url).searchParams.has("calendar")) return json({ all: await happenings(sql, me, 366) });
        const now = await readNow(sql, me, await newest(sql));
        void inBackground(cry(sql));
        for (const id of now.knocks) void inBackground(deskOf(sql, id).then((desk) => desk && listen(sql, { desk })));
        return json({ ...now, knocks: [] });
      }),
      POST: members("now", async ({ sql, me, body }) => {
        if (body.do === "going" && uuid(body.id)) {
          await goTo(sql, me, uuid(body.id), body.on !== false);
          return json({ ok: true });
        }
        if (body.do === "opened" && typeof body.id === "number" && Number.isSafeInteger(body.id)) {
          await opened(sql, me, body.id, body.thanks === true);
          return json({ ok: true });
        }
        if (!me.owner) return json({ error: "not yours" }, 403);
        const done = body.do === "event" ? await saveEvent(sql, body) : body.do === "drop" && uuid(body.id) ? await dropEvent(sql, uuid(body.id)) : false;
        return done ? json({ ok: true }) : json({ error: "check" }, 422);
      }),
    },
  },
});
