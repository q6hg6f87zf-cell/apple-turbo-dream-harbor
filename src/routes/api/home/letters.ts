import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { amendLetter, answerWith, box, changePlanWith, checkAge, clear, hangBack, letterDesk, markOn, mute, nudge, planWith, playWith, report, say, setGate, settled, takeBack, thread } from "@/lib/home/notes.server";
import { allow } from "@/lib/home/accounts.server";
import { mayBig } from "@/lib/home/fire.server";
import { members } from "@/lib/home/guard.server";
import { readDoor } from "@/lib/home/shape";

const STATUS: Record<string, number> = { "slow down": 429, nobody: 404, text: 422, check: 422, plan: 422, date: 422, differs: 409, age: 403, no: 403, off: 403, shut: 403, barred: 403, wait: 403 };
const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0);
/** Private messages between friends. Yours and theirs, and nobody else's. */
export const Route = createFileRoute("/api/home/letters")({
  server: {
    handlers: {
      GET: members("messages", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        if (q.has("desk")) return me.owner ? json(await letterDesk(sql)) : json({ error: "not yours" }, 403);
        if (!q.has("with")) return json(await box(sql, me));
        const n = (k: string) => { const v = Number(q.get(k)); return q.has(k) && Number.isSafeInteger(v) && v >= 0 ? v : undefined; };
        const t = await thread(sql, me, readDoor({ username: q.get("with") }).username, { after: n("after"), before: n("before"), writing: q.get("w") === "1" });
        return t ? json(t) : json({ error: "nobody" }, 404);
      }),
      POST: members("messages", async ({ sql, me, body }) => {
        const who = readDoor({ username: body.who }).username;
        const say2 = (error: string) => json({ error }, STATUS[error] ?? 409);
        if (body.do === "age") { const g = await checkAge(sql, me, body.y, body.m, body.d); return g === "in" ? json({ ok: true }) : say2(g); }
        if (body.do === "back") return (await takeBack(sql, me, int(body.id))) ? json({ ok: true }) : say2("nobody");
        if (body.do === "mark") { const big = body.big === true && Boolean(body.mark) && (await mayBig(sql, me)); return (await markOn(sql, me, int(body.id), body.mark, big)) ? json({ ok: true, big }) : say2("nobody"); }
        if (body.do === "edit") return (await allow(sql, `fix:${me.id}`, 30, 10)) ? ((await amendLetter(sql, me, int(body.id), body.text)) ? json({ ok: true }) : say2("late")) : say2("slow down");
        if (body.do === "answer") return (await allow(sql, `answer:${me.id}`, 40, 1)) ? ((await answerWith(sql, me, int(body.id), body.pick)) ? json({ ok: true }) : say2("closed")) : say2("slow down");
        if (body.do === "replan" || body.do === "unplan") { const r = await changePlanWith(sql, me, int(body.id), body.do === "replan" ? body : null); return r === "ok" ? json({ ok: true }) : say2(r); }
        if (me.owner && body.do === "gate" && who) return (await setGate(sql, who, body.off === true)) ? json({ ok: true }) : say2("nobody");
        if (me.owner && body.do === "settled") return json({ ok: await settled(sql, int(body.id)) });
        if (!who) return say2("nobody");
        if (body.do === "say" || body.do === "play") {
          const r = body.do === "say" ? await say(sql, me, who, body.text, typeof body.nonce === "string" && /^[\w-]{8,60}$/.test(body.nonce) ? body.nonce : null, fetch, { media: body.media, gif: body.gif, to: body.to }) : await playWith(sql, me, who, body);
          return r.ok ? json(r) : say2(r.error);
        }
        if (body.do === "plan") { const r = await planWith(sql, me, who, body); return r.ok ? json(r) : say2(r.error); }
        if (body.do === "hang") {
          if (!(await allow(sql, `room-look:${me.id}`, 60, 60))) return say2("slow down");
          const r = await hangBack(sql, me, who, body.back ?? null, body.both === true);
          return r === "ok" ? json({ ok: true }) : say2(r);
        }
        if (body.do === "mute") return json({ ok: await mute(sql, me, who, body.on === true) });
        if (body.do === "clear") return json({ ok: await clear(sql, me, who) });
        if (body.do === "nudge") { const r = await nudge(sql, me, who); return r === "ok" ? json({ ok: true }) : say2(r); }
        if (body.do === "report") { const r = await report(sql, me, who, body.why, body.note, body.ids); return r === "ok" ? json({ ok: true }) : say2(r); }
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
