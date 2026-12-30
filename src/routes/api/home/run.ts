import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { GATHERS, isDeed } from "@/lib/home/dash";
import { beat, callOut, caughtHim, doDeed, gone, passOn, send, sendHome, startRace, stopRace, whosAbout } from "@/lib/home/dash.server";
import { members } from "@/lib/home/guard.server";
import { inBackground } from "@/lib/live/ear.server";

const name = (v: unknown) => (typeof v === "string" && /^[a-z0-9_]{3,20}$/.test(v) ? v : "");
const id = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0);
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
/** Georgie between phones: where everybody's is, and sending him. An open page asks more often the more there is going on. */
export const Route = createFileRoute("/api/home/run")({
  server: {
    handlers: {
      GET: members("run", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        if (q.has("who")) return json({ who: await whosAbout(sql, me) });
        return json(await beat(sql, me, q.get("home") === "1"));
      }),
      POST: members("run", async ({ sql, me, body }) => {
        switch (body.do) {
          case "gone": await gone(sql, me); return json({ ok: true });
          case "send": { const to = name(body.to); const r = to ? await send(sql, me, to, body.side, body.high) : ({ ok: false, error: "nobody" } as const); return json(r, r.ok ? 200 : 409); }
          case "on": { const to = name(body.to); const r = to && id(body.id) ? await passOn(sql, me, id(body.id), to, body.side, body.high) : ({ ok: false, error: "nobody" } as const); return json(r, r.ok ? 200 : 409); }
          case "home": return json({ ok: Boolean(id(body.id)) && (await sendHome(sql, me, id(body.id))) });
          case "deed": { const r = id(body.id) && isDeed(body.kind) ? await doDeed(sql, me, id(body.id), body.kind) : null; return r ? json({ ok: true, ...r }) : json({ error: "gone" }, 409); }
          case "catch": return json({ ok: Boolean(uuid(body.race)) && (await caughtHim(sql, me, uuid(body.race))) });
          case "race": {
            if (!me.owner) return json({ error: "not yours" }, 403);
            const secs = GATHERS.find((g) => g === body.secs) ?? 60;
            const r = await startRace(sql, me, secs);
            if (!r) return json({ error: "already" }, 409);
            if (body.tell === true) void inBackground(callOut(sql, me, secs));
            return json({ ok: true, id: r });
          }
          case "stop": return me.owner ? json({ ok: await stopRace(sql) }) : json({ error: "not yours" }, 403);
          default: return json({ error: "check" }, 422);
        }
      }),
    },
  },
});
