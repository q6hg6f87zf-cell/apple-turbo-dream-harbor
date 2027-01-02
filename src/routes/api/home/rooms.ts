import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { members } from "@/lib/home/guard.server";
import { cardIn } from "@/lib/home/links";
import { lookUp } from "@/lib/home/links.server";
import { mayBig } from "@/lib/home/fire.server";
import { markAt } from "@/lib/home/marks";
import { NEWS } from "@/lib/home/rooms";
import { addTo, amendIn, answerIn, backRoom, changePlanIn, dropIn, endPollIn, leaveRoom, makeRoom, markIn, muteRoom, nameRoom, newsCard, openNews, openRoom, planIn, pollIn, reportIn, ringNews, ringRoom, roomFans, rooms, roomSearch, roomShared, roomThread, sayIn, takeOut, voteIn } from "@/lib/home/rooms.server";
import { readDoor } from "@/lib/home/shape";
import { inBackground } from "@/lib/live/ear.server";

const STATUS: Record<string, number> = { "slow down": 429, nobody: 404, text: 422, poll: 422, plan: 422, check: 422, few: 422, age: 403, off: 403, quiet: 403 };
const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0);
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) ? v : null);
/** A group, or the updates chat, which goes by its name. */
const which = (v: unknown) => (v === NEWS ? NEWS : uuid(v));
const num = (v: string | null) => (v !== null && /^\d{1,15}$/.test(v) ? Number(v) : null);
/** Group chats, only for the people in them, and the updates chat, which everybody can read. */
export const Route = createFileRoute("/api/home/rooms")({
  server: {
    handlers: {
      GET: members("messages", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        if (!q.has("in")) { const [all, news] = await Promise.all([rooms(sql, me), newsCard(sql, me)]); return json({ rooms: all, news }); }
        const room = which(q.get("in"));
        if (!room) return json({ error: "nobody" }, 404);
        if (q.has("shared")) return json({ said: await roomShared(sql, me, room, num(q.get("before"))) });
        if (q.get("find")) return json({ said: await roomSearch(sql, me, room, String(q.get("find"))) });
        if (q.has("fans")) return json({ fans: await roomFans(sql, me, room, num(q.get("fans")) ?? 0) });
        if (q.has("thread")) return json(await roomThread(sql, me, room, num(q.get("thread")) ?? 0));
        const r = await openRoom(sql, me, room, { after: num(q.get("after")), before: num(q.get("before")), around: num(q.get("around")), open: q.has("open"), writing: q.has("writing") });
        return r ? json(r) : json({ error: "nobody" }, 404);
      }),
      POST: members("messages", async ({ sql, me, body }) => {
        const no = (error: string, more: object = {}) => json({ error, ...more }, STATUS[error] ?? 409);
        if (body.do === "make") { const r = await makeRoom(sql, me, body); return r.ok ? json(r) : no(r.error, { no: r.no }); }
        const room = which(body.room);
        if (!room) return no("nobody");
        const at = int(body.id);
        const ok = (done: boolean, error = "nobody") => (done ? json({ ok: true }) : no(error));
        if (body.do === "say") {
          const r = await sayIn(sql, me, room, body.text, body.to, uuid(body.nonce), { media: body.media, sticker: uuid(body.sticker), gif: body.gif });
          if (!r.ok) return no(r.error);
          // Neither of these holds up the message.
          if (!r.again) { void inBackground(room === NEWS ? (body.ring === true ? ringNews(sql, me) : Promise.resolve(0)) : ringRoom(sql, me, room, r.id)); if (typeof body.text === "string" && cardIn(body.text)) void inBackground(lookUp(sql, me, r.id, fetch, "squad_room_say")); }
          return json({ ok: true, id: r.id });
        }
        if (body.do === "poll") { const r = await pollIn(sql, me, room, body); if (r.ok && room !== NEWS) void inBackground(ringRoom(sql, me, room, r.id)); return r.ok ? json(r) : no(r.error); }
        if (body.do === "plan") { const r = await planIn(sql, me, room, body); if (r.ok) void inBackground(ringRoom(sql, me, room, r.id, fetch, "plan")); return r.ok ? json(r) : no(r.error); }
        if (body.do === "answer") return (await allow(sql, `answer:${me.id}`, 40, 1)) ? ok(await answerIn(sql, me, room, at, body.pick), "closed") : no("slow down");
        if (body.do === "replan" || body.do === "unplan") { const r = await changePlanIn(sql, me, room, at, body.do === "replan" ? body : null); return r === "ok" ? json({ ok: true }) : no(r); }
        if (body.do === "vote") return ok(await voteIn(sql, me, room, Number(body.id) || 0, body.pick), "closed");
        if (body.do === "endpoll") return ok(await endPollIn(sql, me, Number(body.id) || 0));
        if (body.do === "add") { const r = await addTo(sql, me, room, body.who); return r.ok ? json(r) : no(r.error, { no: r.no }); }
        if (body.do === "leave") return ok(await leaveRoom(sql, me, room));
        if (body.do === "out") return ok(await takeOut(sql, me, room, readDoor({ username: body.who }).username));
        if (body.do === "name" || body.do === "back") {
          if (!(await allow(sql, `room-look:${me.id}`, 60, 60))) return no("slow down");
          return ok(body.do === "name" ? await nameRoom(sql, me, room, body.name) : await backRoom(sql, me, room, body.back ?? null, body.alone === true));
        }
        if (body.do === "open" && room === NEWS) return ok(await openNews(sql, me, body.on === true));
        if (body.do === "mute") return ok(await muteRoom(sql, me, room, body.on === true));
        if (body.do === "report") { const r = await reportIn(sql, me, room, readDoor({ username: body.who }).username, body.why, body.note, body.ids); return r === "ok" ? json({ ok: true }) : no(r); }
        if (!at) return json({ error: "nothing to do" }, 400);
        if (body.do === "edit") {
          if (!(await amendIn(sql, me, room, at, body.text))) return no("text");
          if (typeof body.text === "string" && cardIn(body.text)) void inBackground(lookUp(sql, me, at, fetch, "squad_room_say"));
          return json({ ok: true });
        }
        if (body.do === "mark") {
          const m = markAt(body.mark);
          if (!m) return json({ error: "nothing to do" }, 400);
          if (!(await allow(sql, `mark:${me.id}`, 90, 1))) return no("slow down");
          const big = body.big === true && body.on !== false && (await mayBig(sql, me));
          return (await markIn(sql, me, room, at, m.k, body.on !== false, big)) ? json({ ok: true, big }) : no("full");
        }
        if (body.do === "drop") return ok(await dropIn(sql, me, at));
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
