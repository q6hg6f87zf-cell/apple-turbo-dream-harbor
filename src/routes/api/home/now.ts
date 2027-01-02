import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allMine, opened } from "@/lib/home/bonus.server";
import { nightly } from "@/lib/home/copies.server";
import { tidyDid } from "@/lib/home/diary.server";
import { members } from "@/lib/home/guard.server";
import { remind } from "@/lib/home/plans.server";
import { tidyChats } from "@/lib/home/rooms.server";
import { newest } from "@/lib/home/fire.server";
import { cry, dropEvent, goTo, happenings, readNow, saveEvent } from "@/lib/home/town.server";
import { deskOf, inBackground, listen } from "@/lib/live/ear.server";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
/** When this machine last wondered whether tonight's copy was due. Once every few minutes is plenty. */
let wondered = 0;
/** The page's heartbeat, every half minute or so: what's on, what's new, and the small jobs that come round. */
export const Route = createFileRoute("/api/home/now")({
  server: {
    handlers: {
      GET: members("now", async ({ request, sql, me }) => {
        if (new URL(request.url).searchParams.has("gifts")) return json({ gifts: await allMine(sql, me) });
        if (new URL(request.url).searchParams.has("calendar")) return json({ all: await happenings(sql, me, 366) });
        const now = await readNow(sql, me, await newest(sql));
        void inBackground(cry(sql));
        void inBackground(remind(sql));
        if (Date.now() - wondered > 300_000) { wondered = Date.now(); void inBackground(nightly(sql)); void inBackground(tidyDid(sql)); void inBackground(tidyChats(sql)); }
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
