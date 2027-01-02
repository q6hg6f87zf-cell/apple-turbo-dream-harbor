import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { discordConfigured, readRiderSession, requestIsSecure } from "@/lib/auth/discord-native.server";
import { allow, leaveForGood, linkDiscord, makeOwner, meet, newPassword, provedEmail, readHome, rightPassword, setEmail, renewSession, saveLook, sessionCookie, saveProfile, saveSettings, setHidden, tokenOf, whoIs } from "@/lib/home/accounts.server";
import { keepBasics } from "@/lib/home/docs.server";
import { greet } from "@/lib/home/fire.server";
import { isPreview, members } from "@/lib/home/guard.server";
import { mailOn, sendCode, useCode } from "@/lib/home/mail.server";
import { takeBack } from "@/lib/home/papers.server";
import { readDoor, type Home } from "@/lib/home/shape";
import { forgetMemory } from "@/lib/squad/store";
import { homeZone } from "@/lib/home/zone";

const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** Your account: who you are, your answers, your page, and what Tyrone remembers. */
export const Route = createFileRoute("/api/home/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (isPreview() || (process.env.VERCEL_ENV === "preview" && new URL(request.url).searchParams.has("practice"))) return json({ state: "guest", practice: true } satisfies Home);
        try {
          const token = tokenOf(request);
          if (!token) return json({ state: "guest", discord: discordConfigured(), mail: mailOn() } satisfies Home);
          const sql = await getSql();
          const me = await whoIs(sql, token);
          if (!me) return json({ state: "guest", discord: discordConfigured(), mail: mailOn() } satisfies Home);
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
          if (r.ok && me.met) await keepBasics(sql, me.id, r.profile).catch((e: unknown) => console.error("[memory]", e instanceof Error ? e.message : "failed"));
          return r.ok ? json({ ok: true, missing: r.missing }) : json({ error: "check", field: r.field }, 422);
        }
        if (body.done === true) {
          const gap = await meet(sql, me);
          if (gap) return json({ error: "check", field: gap }, 422);
          // On the page before they've said a word to him, so he knows them from the first hello.
          if (!me.met) await keepBasics(sql, me.id, me.profile, new Date().toLocaleDateString("en-CA", { timeZone: homeZone(), month: "long", day: "numeric", year: "numeric" })).catch((e: unknown) => console.error("[memory]", e instanceof Error ? e.message : "failed"));
          await greet(sql, me).catch((e: unknown) => console.error("[hello]", e instanceof Error ? e.message : "failed"));
          return json({ ok: true });
        }
        if (body.leave === "for good") {
          await takeBack(sql, me.id, "all").catch(() => 0);
          await leaveForGood(sql, me.id);
          return json({ ok: true });
        }
        // ---- their address and password ----
        if (typeof body.mailcode === "string") {
          if (!(await useCode(sql, me.id, "verify", body.mailcode.replace(/\D/g, "")))) return json({ error: "code" }, 401);
          await provedEmail(sql, me.id);
          return json({ ok: true });
        }
        if ("mail" in body) {
          const to = readDoor({ email: body.mail }).email || me.email;
          if (!mailOn()) return json({ error: "no mail" }, 409);
          if (!to) return json({ error: "email" }, 422);
          if (!(await allow(sql, `code:${me.id}`, 6, 60))) return json({ error: "slow down" }, 429);
          if (to !== me.email) {
            // Moving a proved address needs the password. A first one, or one that was mistyped, doesn't.
            if (me.emailOk && me.hasPassword && !(await rightPassword(sql, me.id, String(body.was ?? "")))) return json({ error: "no match" }, 401);
            if (!(await setEmail(sql, me.id, to))) return json({ error: "taken-email" }, 409);
          }
          return (await sendCode(sql, me.id, to, "verify", me.settings.lang)) ? json({ ok: true, to }) : json({ error: "not sent" }, 502);
        }
        if (typeof body.password === "string") {
          const next = readDoor({ password: body.password }).password;
          if (!next) return json({ error: "password" }, 422);
          if (!(await allow(sql, `pass:${me.id}`, 8, 60))) return json({ error: "slow down" }, 429);
          if (me.hasPassword && !(await rightPassword(sql, me.id, String(body.was ?? "")))) return json({ error: "no match" }, 401);
          return json({ ok: true, key: await newPassword(sql, me.id, next, tokenOf(request)) });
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
