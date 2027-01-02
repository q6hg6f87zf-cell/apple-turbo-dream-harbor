import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { isPreview } from "@/lib/home/guard.server";
import { remind } from "@/lib/home/plans.server";
import { inBackground, listen, relay } from "@/lib/live/ear.server";

/**
 * "Is it anybody's turn to listen?" A shift that's ending asks this, and so can any free timer on the internet, once a minute.
 * It rings anybody whose plan's about to start as well, so with a timer set up that works with nobody on the site.
 * It needs no password because it can't do any harm: it takes nothing, tells nothing, and does only what's due.
 */
const go = async () => {
  if (isPreview()) return json({ ok: true });
  try {
    const sql = await getSql();
    void inBackground(remind(sql));
    for (const desk of await relay(sql)) void inBackground(listen(sql, { desk, now: true }));
  } catch (error) {
    console.error("[relay]", error instanceof Error ? error.message : "failed");
    return json({ ok: false }, 503);
  }
  return json({ ok: true }, 202);
};
export const Route = createFileRoute("/api/live/relay")({ server: { handlers: { GET: go, POST: go } } });
