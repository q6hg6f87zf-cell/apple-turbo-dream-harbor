import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { diaryDue, readDiary, wasRead } from "@/lib/home/diary.server";
import { members } from "@/lib/home/guard.server";

/** Your Georgie's diary. Nobody else's, ever. */
export const Route = createFileRoute("/api/home/diary")({
  server: {
    handlers: {
      GET: members("diary", async ({ request, sql, me }) => {
        const before = new URL(request.url).searchParams.get("before") ?? "";
        return json(await readDiary(sql, me, /^\d{4}-\d{2}-\d{2}$/.test(before) ? before : ""));
      }),
      POST: members("diary", async ({ sql, me, body }) => {
        if (body.do === "due") return json(await diaryDue(sql, me, body.off));
        if (body.do === "read") { await wasRead(sql, me); return json({ ok: true }); }
        return json({ error: "check" }, 422);
      }),
    },
  },
});
