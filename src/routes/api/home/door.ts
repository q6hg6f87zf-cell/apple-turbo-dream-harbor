import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { allow, closeSession, enter, join, openSession, recover, sessionCookie, tokenOf } from "@/lib/home/accounts.server";
import { addressOf, isPreview, sameSite } from "@/lib/home/guard.server";
import { readDoor, TAKEN } from "@/lib/home/shape";
import { requestIsSecure } from "@/lib/auth/discord-native.server";

/** Join, come in, use the spare key, or leave. */
export const Route = createFileRoute("/api/home/door")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (isPreview()) return json({ error: "practice" }, 503);
        if (!sameSite(request)) return json({ error: "wrong site" }, 403);
        let d: ReturnType<typeof readDoor> & { who: string };
        try {
          const raw = (await request.json()) as Record<string, unknown>;
          const r = readDoor(raw);
          // The one box on the login side takes either.
          d = { ...r, who: r.email || readDoor({ username: raw.email }).username };
        } catch {
          return json({ error: "bad json" }, 400);
        }
        const secure = requestIsSecure(request);
        const open = (token: string, extra: object = {}) => {
          const res = json({ ok: true, ...extra });
          res.headers.append("Set-Cookie", sessionCookie(token, secure, d.keep));
          return res;
        };
        try {
          const sql = await getSql();
          const ip = addressOf(request);
          if (d.do === "leave") {
            await closeSession(sql, tokenOf(request));
            return open("");
          }
          if (d.do === "join") {
            if (!d.email) return json({ error: "email" }, 422);
            if (!d.username) return json({ error: "username" }, 422);
            if (TAKEN.includes(d.username)) return json({ error: "taken-username" }, 409);
            if (!d.password) return json({ error: "password" }, 422);
            if (!(await allow(sql, `join:${ip}`, 8, 60))) return json({ error: "slow down" }, 429);
            const r = await join(sql, d);
            if (typeof r === "string") return json({ error: `taken-${r}` }, 409);
            return open(await openSession(sql, r.id, d.keep), { key: r.key });
          }
          if (d.do === "enter") {
            if (!d.who || !d.password) return json({ error: "no match" }, 401);
            if (!(await allow(sql, `enter:${ip}`, 40, 15)) || !(await allow(sql, `enter:${d.who}`, 10, 15))) return json({ error: "slow down" }, 429);
            const id = await enter(sql, d.who, d.password);
            return id ? open(await openSession(sql, id, d.keep)) : json({ error: "no match" }, 401);
          }
          if (d.do === "recover") {
            if (!d.email || !d.key) return json({ error: "no match" }, 401);
            if (!d.password) return json({ error: "password" }, 422);
            if (!(await allow(sql, `key:${ip}`, 10, 60)) || !(await allow(sql, `key:${d.email}`, 10, 60))) return json({ error: "slow down" }, 429);
            const r = await recover(sql, d.email, d.key, d.password);
            return r ? open(await openSession(sql, r.id, d.keep), { key: r.key }) : json({ error: "no match" }, 401);
          }
          return json({ error: "nothing to do" }, 400);
        } catch (error) {
          console.error("[door]", error instanceof Error ? error.message : "failed");
          return json({ error: "unavailable" }, 503);
        }
      },
    },
  },
});
