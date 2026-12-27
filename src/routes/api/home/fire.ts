import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { MARKS } from "@/lib/home/fire";
import { hear, hush, listen, mark, report, seat, settle, speak } from "@/lib/home/fire.server";
import { members } from "@/lib/home/guard.server";
import { CAMPFIRE, EVERYONE_PER_DAY, facts, think } from "@/lib/home/talk.server";

const id = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);
const num = (v: string | null) => (v !== null && /^\d{1,15}$/.test(v) ? Number(v) : null);
const AWAY = "Radio's on the fritz, partner. Holler at me again in a minute.";

/** The campfire. Everybody's chat, with Tyrone within earshot. */
export const Route = createFileRoute("/api/home/fire")({
  server: {
    handlers: {
      GET: members("fire", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        return json(await listen(sql, me, { after: num(q.get("after")), before: num(q.get("before")) }));
      }),
      POST: members("fire", async ({ sql, me, body }) => {
        const at = id(body.id);
        if (body.do === "say") {
          if (!me.owner && (!(await allow(sql, `fire:${me.id}`, 15, 1)) || !(await allow(sql, `fire-day:${me.id}`, 600, 1440)))) return json({ error: "slow down" }, 429);
          const r = await speak(sql, me, body.text, body.to);
          return r ? json({ ok: true, ...r }) : json({ error: "text" }, 422);
        }
        if (!at) return json({ error: "nothing to do" }, 400);
        if (body.do === "wake") {
          // The browser that said his name keeps this open while he thinks. Everybody else sees his seat fill up.
          const s = await seat(sql, me, at);
          if (!s) return json({ ok: true });
          let words = "";
          try {
            if (!process.env.XAI_API_KEY?.trim()) throw new Error("no key");
            if ((!me.owner && !(await allow(sql, `fire-tyrone:${me.id}`, 80, 1440))) || !(await allow(sql, "talk:everyone", EVERYONE_PER_DAY, 1440))) words = "That's plenty out of me for one day, partner. I'll be here tomorrow.";
            else {
              const known = await facts(sql, me, [...s.before.slice(-4).map((b) => b.body), s.asked].join("\n"));
              for await (const w of think(hear(s.before, me.profile.callName, s.asked), known, fetch, CAMPFIRE)) words += w;
            }
          } catch (error) {
            console.error("[fire]", error instanceof Error ? error.message : "failed");
          }
          await settle(sql, s.id, words.trim().replace(/^Tyrone:\s*/i, "") || AWAY);
          return json({ ok: true });
        }
        if (body.do === "mark") {
          const m = MARKS.find((x) => x === body.mark);
          if (!m) return json({ error: "nothing to do" }, 400);
          await mark(sql, me, at, m, body.on !== false);
          return json({ ok: true });
        }
        if (body.do === "drop") return (await hush(sql, me, at)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (body.do === "flag") {
          await report(sql, at);
          return json({ ok: true });
        }
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
