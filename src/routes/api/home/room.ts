import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { dropRoom, ledger, receipt, rooms, totals } from "@/lib/home/receipts.server";
import { readSpan } from "@/lib/home/totals";
import { deskOf, inBackground, listen, liveHost, liveKey, readEar, watchMe } from "@/lib/live/ear.server";

const idIn = (v: unknown) => (typeof v === "string" && /^tt_\d{3,30}$/.test(v) ? v : "");
/** LIVE receipts, and the switch that has Tyrone watch a member's own LIVE. */
export const Route = createFileRoute("/api/home/room")({
  server: {
    handlers: {
      GET: members("room", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const id = idIn(q.get("id"));
        if (id) {
          const r = await receipt(sql, me, id, { before: q.get("before") ?? undefined, find: q.get("find") ?? undefined, kind: q.get("kind") ?? undefined, by: q.get("by") ?? undefined, who: q.get("who") ?? undefined, many: Number(q.get("many")) || 60 });
          return r ? json(r) : json({ error: "nobody" }, 404);
        }
        if (q.has("from")) {
          const span = readSpan(q);
          if (!span) return json({ error: "dates" }, 422);
          return json(q.has("gifts") ? await ledger(sql, me, span, { by: q.get("by") ?? "", find: q.get("find") ?? "", from: Number(q.get("skip")) || 0, all: q.has("all") }) : await totals(sql, me, span));
        }
        const [brent, squad, desk] = await Promise.all([rooms(sql, me, "brent"), rooms(sql, me, "squad"), deskOf(sql, me.id)]);
        return json({ brent, squad, watch: { on: Boolean(desk), proven: Boolean(me.proven), host: me.proven || me.profile.tiktok, /** Brent's are always watched, with nothing to switch on. */ always: me.owner && (me.proven || me.profile.tiktok).toLowerCase() === liveHost(), code: me.proven ? "" : me.claim, able: Boolean(liveKey()), state: desk ? (await readEar(sql, desk)).state : "off" } });
      }),
      POST: members("room", async ({ sql, me, body }) => {
        if (typeof body.watch === "boolean") {
          if (!liveKey()) return json({ error: "nokey" }, 409);
          if (body.watch && !me.proven && !me.profile.tiktok) return json({ error: "tiktok" }, 422);
          if ((await watchMe(sql, me.id, body.watch)) === "full") return json({ error: "full" }, 409);
          const desk = body.watch ? await deskOf(sql, me.id) : null;
          if (desk) void inBackground(listen(sql, { desk, now: true }));
          return json({ ok: true });
        }
        if (idIn(body.drop)) return (await dropRoom(sql, me, idIn(body.drop))) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        return json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
