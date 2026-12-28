import { createHmac, timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { isPreview } from "@/lib/home/guard.server";
import { desks, inBackground, listen } from "@/lib/live/ear.server";

/**
 * Euler Stream's "they're LIVE" call, for Brent and any member it's set up for, so alerts go out even when nobody has the site open.
 * The message is only a nudge: we go and look for ourselves, so nothing in it is believed.
 */
export const Route = createFileRoute("/api/live/hook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.EULER_WEBHOOK_SECRET?.trim();
        if (!secret || isPreview()) return json({ error: "off" }, 404);
        const raw = await request.text();
        const want = createHmac("sha256", secret).update(raw).digest();
        const got = Buffer.from(request.headers.get("x-webhook-signature") ?? "", "hex");
        if (raw.length > 200_000 || got.length !== want.length || !timingSafeEqual(got, want)) return json({ error: "signature" }, 401);
        const sql = await getSql();
        const said = raw.toLowerCase();
        for (const desk of await desks(sql)) if (desk.host.length > 1 && said.includes(`"${desk.host}"`)) void inBackground(listen(sql, { desk, now: true }));
        void inBackground(listen(sql, { now: true }));
        return json({ ok: true }, 202);
      },
    },
  },
});
