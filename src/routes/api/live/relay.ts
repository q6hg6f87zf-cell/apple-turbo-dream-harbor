import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { getSql } from "@/lib/db";
import { isPreview } from "@/lib/home/guard.server";
import { inBackground, listen, relay } from "@/lib/live/ear.server";

/**
 * "Is it anybody's turn to listen?" A shift that's ending asks this, and so can any free timer on the internet, once a minute.
 * It needs no password because it can't do any harm: it takes nothing, tells nothing, and starts a listener only when one's due.
 */
const go = async () => {
  if (isPreview()) return json({ ok: true });
  try {
    const sql = await getSql();
    for (const desk of await relay(sql)) void inBackground(listen(sql, { desk, now: true }));
  } catch (error) {
    console.error("[relay]", error instanceof Error ? error.message : "failed");
    return json({ ok: false }, 503);
  }
  return json({ ok: true }, 202);
};
export const Route = createFileRoute("/api/live/relay")({ server: { handlers: { GET: go, POST: go } } });
