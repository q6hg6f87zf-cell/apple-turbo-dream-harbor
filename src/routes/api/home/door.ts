import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { allow, byEmail, closeSession, enter, enterDiscord, join, makeOwner, newPassword, openSession, provedEmail, recover, sessionCookie, tokenOf } from "@/lib/home/accounts.server";
import { mailOn, sendCode, useCode } from "@/lib/home/mail.server";
import { oops } from "@/lib/home/oops.server";
import { LANGS, type Lang } from "@/lib/home/settings";
import { addressOf, isOwnerCode, isPreview, sameSite } from "@/lib/home/guard.server";
import { BRENTS, readDoor, TAKEN } from "@/lib/home/shape";
import { expireCookie, readRiderSession, requestIsSecure, RIDER_COOKIE } from "@/lib/auth/discord-native.server";

/** Join, come in, use the spare key, or leave. */
export const Route = createFileRoute("/api/home/door")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (isPreview()) return json({ error: "practice" }, 503);
        if (!sameSite(request)) return json({ error: "wrong site" }, 403);
        let d: ReturnType<typeof readDoor> & { who: string; lang: Lang; owner: string };
        try {
          const raw = (await request.json()) as Record<string, unknown>;
          const r = readDoor(raw);
          // The one box on the login side takes either.
          d = { ...r, owner: typeof raw.owner === "string" ? raw.owner.slice(0, 200) : "", lang: String(raw.lang) in LANGS ? (raw.lang as Lang) : "en", who: r.email || readDoor({ username: raw.email }).username };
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
          /** Brent's own names open with the owner code, and that makes the account the owner's. The rest never open. */
          const kept = async (): Promise<Response | null> => {
            if (!TAKEN.includes(d.username)) return null;
            if (!BRENTS.includes(d.username)) return json({ error: "taken-username" }, 409);
            if (!d.owner) return json({ error: "kept-username" }, 409);
            if (!(await allow(sql, `owner:${ip}`, 5, 60))) return json({ error: "slow down" }, 429);
            return isOwnerCode(d.owner) ? null : json({ error: "owner-code" }, 401);
          };
          if (d.do === "leave") {
            await closeSession(sql, tokenOf(request));
            // Discord's pass goes too, or "Continue with Discord" would walk the next person straight in.
            const out = open("");
            out.headers.append("Set-Cookie", expireCookie(RIDER_COOKIE));
            return out;
          }
          if (d.do === "join") {
            if (!d.email) return json({ error: "email" }, 422);
            if (!d.username) return json({ error: "username" }, 422);
            if (!d.password) return json({ error: "password" }, 422);
            if (!(await allow(sql, `join:${ip}`, 8, 60))) return json({ error: "slow down" }, 429);
            const no = await kept();
            if (no) return no;
            const r = await join(sql, d);
            if (typeof r === "string") return json({ error: `taken-${r}` }, 409);
            if (BRENTS.includes(d.username)) await makeOwner(sql, r.id);
            const sent = mailOn() && (await allow(sql, `mail:${ip}`, 12, 60)) && (await sendCode(sql, r.id, d.email, "verify", d.lang));
            return open(await openSession(sql, r.id, d.keep), { key: r.key, ...(sent && { mail: d.email }) });
          }
          if (d.do === "discord") {
            // Set by Discord's own login a few minutes ago. The browser can't make one up, and an old one won't do.
            const rider = readRiderSession(request);
            if (!rider || rider.guest || Date.now() / 1000 - rider.iat > 1200) return json({ error: "no discord" }, 401);
            if (!(await allow(sql, `enter:${ip}`, 40, 15))) return json({ error: "slow down" }, 429);
            const no = await kept();
            if (no) return no;
            const r = await enterDiscord(sql, rider.did, d.username);
            if (r === "username") return json({ error: "username", field: rider.handle.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 20) }, 422);
            if (typeof r === "string") return json({ error: r === "taken" ? "taken-username" : "no match" }, 409);
            if (r.fresh && BRENTS.includes(d.username)) await makeOwner(sql, r.id);
            return open(await openSession(sql, r.id, d.keep), { fresh: r.fresh });
          }
          if (d.do === "forgot") {
            // Always the same answer, so nobody can use this to find out who has an account.
            if (!d.email) return json({ error: "email" }, 422);
            if (!mailOn()) return json({ error: "no mail" }, 409);
            if (!(await allow(sql, `forgot:${ip}`, 8, 60)) || !(await allow(sql, `forgot:${d.email}`, 4, 60))) return json({ error: "slow down" }, 429);
            const id = await byEmail(sql, d.email);
            if (id) await sendCode(sql, id, d.email, "reset", d.lang);
            return json({ ok: true });
          }
          if (d.do === "reset") {
            if (!d.password) return json({ error: "password" }, 422);
            if (!(await allow(sql, `reset:${ip}`, 20, 60))) return json({ error: "slow down" }, 429);
            const id = d.email ? await byEmail(sql, d.email) : null;
            if (!id || !(await useCode(sql, id, "reset", d.code))) return json({ error: "code" }, 401);
            await provedEmail(sql, id);
            const key = await newPassword(sql, id, d.password);
            return open(await openSession(sql, id, d.keep), { key });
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
          const said = error instanceof Error ? error.message : "failed";
          console.error("[door]", said);
          await getSql().then((sql) => oops(sql, "server: door", said)).catch(() => undefined);
          return json({ error: "unavailable" }, 503);
        }
      },
    },
  },
});
