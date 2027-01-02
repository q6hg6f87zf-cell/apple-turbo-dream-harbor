import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { dropNote, putSetting, readDesk, rename, setBanned } from "@/lib/home/accounts.server";
import { DROP_MINUTES, type Drop } from "@/lib/home/drops";
import { readHanding } from "@/lib/home/bonus";
import { dustDesk, handOut, ring } from "@/lib/home/bonus.server";
import { checks } from "@/lib/home/check.server";
import { fanDesk, saveFanPlan } from "@/lib/home/fan.server";
import { clearOops, readOops } from "@/lib/home/oops.server";
import { hush } from "@/lib/home/fire.server";
import { ledger, setPaused, setTeam } from "@/lib/home/images.server";
import { gradeDesk, saveGrades } from "@/lib/home/tiktok.server";
import { members } from "@/lib/home/guard.server";
import { tidyStore } from "@/lib/home/media.server";
import { readSwitch, setSwitch } from "@/lib/home/push.server";
import { dropRole, firstRole, giveRole, readRoles, saveRole } from "@/lib/home/roles.server";
import { readDoor } from "@/lib/home/shape";
import { dropFace } from "@/lib/home/world.server";
import { inBackground, liveHost, readEar } from "@/lib/live/ear.server";

/** Brent's desk: the LIVE switch, who's joined, and anything that's been reported. */
export const Route = createFileRoute("/api/home/desk")({
  server: {
    handlers: {
      GET: members("desk", async ({ request, sql, me }) => (new URL(request.url).searchParams.has("dust") ? json(await dustDesk(sql, me)) : new URL(request.url).searchParams.has("fans") ? json(await fanDesk(sql)) : new URL(request.url).searchParams.has("grades") ? json(await gradeDesk(sql)) : new URL(request.url).searchParams.has("pictures") ? json({ ledger: await ledger(sql) }) : new URL(request.url).searchParams.has("roles") ? json({ roles: await readRoles(sql) }) : new URL(request.url).searchParams.has("check") ? json({ checks: await checks(sql) }) : json({ ...(await readDesk(sql)), oops: await readOops(sql), live: Boolean(await readSwitch(sql)), ear: { ...(await readEar(sql)), host: liveHost() } })), { owner: true }),
      POST: members("desk", async ({ sql, me, body }) => {
        const who = readDoor({ username: body.who }).username;
        // Roles: made up here, handed out here, and never more than a name and a colour.
        const role = typeof body.role === "number" && Number.isSafeInteger(body.role) ? body.role : 0;
        if (body.do === "role") { const r = await saveRole(sql, { id: role, name: body.name, color: body.color }); return r === "ok" ? json({ ok: true, roles: await readRoles(sql) }) : json({ error: r }, r === "name" ? 422 : 409); }
        if (body.do === "unrole") return (await dropRole(sql, role)) ? json({ ok: true, roles: await readRoles(sql) }) : json({ error: "nobody" }, 404);
        if (body.do === "first") { await firstRole(sql, role); return json({ ok: true, roles: await readRoles(sql) }); }
        if (body.do === "give" && who) { const r = await giveRole(sql, role, who, body.on !== false); return r === "ok" ? json({ ok: true, roles: await readRoles(sql) }) : json({ error: r }, r === "nobody" ? 404 : 409); }
        if (typeof body.live === "boolean") return json({ ok: true, told: await setSwitch(sql, body.live) });
        if (body.do === "grades") { await saveGrades(sql, body.on === true); return json({ ok: true, ...(await gradeDesk(sql)) }); }
        if (body.do === "fans") { await saveFanPlan(sql, body.plan); return json({ ok: true, ...(await fanDesk(sql)) }); }
        if (body.do === "dust") {
          const h = readHanding(body);
          if (typeof h === "string") return json({ error: h }, 422);
          const got = await handOut(sql, h);
          // The dust's already in their jars. Their phones can take as long as they like.
          void inBackground(ring(sql, got, h));
          return json({ ok: true, n: got.length, ...(await dustDesk(sql, me)) });
        }
        if (body.oops === false) {
          await clearOops(sql);
          return json({ ok: true });
        }
        if (body.eggs === true) {
          const now = Date.now();
          await putSetting(sql, "egg-drop", { id: `brent:${now}`, until: now + DROP_MINUTES * 60_000 } satisfies Drop);
          return json({ ok: true });
        }
        if (typeof body.hush === "number") return (await hush(sql, me, body.hush)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (typeof body.pictures === "boolean") { await setPaused(sql, !body.pictures); return json({ ok: true }); }
        if (body.stow === true) return json({ ok: true, moved: await tidyStore(sql, 12) });
        if (typeof body.team === "boolean" && who) return (await setTeam(sql, who, body.team)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (typeof body.ban === "boolean" && who) return (await setBanned(sql, who, body.ban)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (typeof body.rename === "string") {
          const name = readDoor({ username: body.rename }).username;
          return name && (await rename(sql, me.id, name)) ? json({ ok: true }) : json({ error: "taken" }, 409);
        }
        if (typeof body.face === "string") return (await dropFace(sql, readDoor({ username: body.face }).username)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        if (typeof body.drop === "string") return (await dropNote(sql, me, body.drop)) ? json({ ok: true }) : json({ error: "nobody" }, 404);
        return json({ error: "nothing to do" }, 400);
      }, { owner: true }),
    },
  },
});
