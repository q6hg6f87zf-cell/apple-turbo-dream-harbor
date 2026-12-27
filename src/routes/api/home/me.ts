import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { readRiderSession, requestIsSecure } from "@/lib/auth/discord-native.server";
import { allow, leaveForGood, linkDiscord, makeOwner, meet, readHome, renewSession, saveLook, sessionCookie, saveProfile, saveSettings, setHidden, tokenOf, whoIs } from "@/lib/home/accounts.server";
import { isPreview, members } from "@/lib/home/guard.server";
import type { Home } from "@/lib/home/shape";
import { forgetMemory } from "@/lib/squad/store";

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** Your account: who you are, your answers, your page, and what Tyrone remembers. */
export const Route = createFileRoute("/api/home/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (isPreview()) return json({ state: "guest", practice: true } satisfies Home);
        try {
          const token = tokenOf(request);
          if (!token) return json({ state: "guest" } satisfies Home);
          const sql = await getSql();
          const me = await whoIs(sql, token);
          if (!me) return json({ state: "guest" } satisfies Home);
          const [home, keep] = await Promise.all([readHome(sql, me), renewSession(sql, token)]);
          const res = json(home);
          if (keep !== null) res.headers.append("Set-Cookie", sessionCookie(token, requestIsSecure(request), keep));
          return res;
        } catch (error) {
          console.error("[home me]", error instanceof Error ? error.message : "failed");
          return json({ error: "unavailable" }, 503);
        }
      },
      POST: members("home me", async ({ request, sql, me, body }) => {
        if ("profile" in body) {
          const r = await saveProfile(sql, me, body.profile);
          return r.ok ? json({ ok: true, missing: r.missing }) : json({ error: "check", field: r.field }, 422);
        }
        if (body.done === true) {
          const gap = await meet(sql, me);
          return gap ? json({ error: "check", field: gap }, 422) : json({ ok: true });
        }
        if (body.leave === "for good") {
          await leaveForGood(sql, me.id);
          return json({ ok: true });
        }
        if ("look" in body) return json({ ok: true, look: await saveLook(sql, me, body.look) });
        if ("settings" in body) return json({ ok: true, settings: await saveSettings(sql, me, body.settings) });
        if (!me.met) return json({ error: "new" }, 403);
        if (typeof body.hidden === "boolean") {
          await setHidden(sql, me, body.hidden);
          return json({ ok: true });
        }
        if (typeof body.forget === "string" && me.discordId) {
          await forgetMemory(sql, me.discordId, body.forget.slice(0, 64));
          return json({ ok: true });
        }
        if (body.discord === true) {
          // Set by Discord's own login a moment ago. The browser can't make one up.
          const rider = readRiderSession(request);
          if (!rider || rider.guest) return json({ error: "no discord" }, 409);
          return (await linkDiscord(sql, me.id, rider.did)) ? json({ ok: true }) : json({ error: "taken" }, 409);
        }
        if (typeof body.owner === "string") {
          const code = env("SQUAD_OWNER_CODE");
          if (!code) return json({ error: "no code set" }, 409);
          if (!(await allow(sql, `owner:${me.id}`, 5, 60))) return json({ error: "slow down" }, 429);
          if (!same(code, body.owner.trim())) return json({ error: "no match" }, 401);
          await makeOwner(sql, me.id);
          return json({ ok: true });
        }
        return json({ error: "nothing to change" }, 400);
      }, { newcomers: true }),
    },
  },
});
