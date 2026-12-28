import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";
import { loadMedia, saveMedia } from "@/lib/home/media.server";

/** Photos, GIFs, stickers and voice messages. */
export const Route = createFileRoute("/api/home/media")({
  server: {
    handlers: {
      GET: members("media", async ({ request, sql, me }) => {
        const id = new URL(request.url).searchParams.get("id") ?? "";
        const m = /^[0-9a-f-]{36}$/.test(id) ? await loadMedia(sql, id, me.id) : null;
        if (!m) return json({ error: "nobody" }, 404);
        const head: Record<string, string> = { "Content-Type": m.mime, "Cache-Control": "private, max-age=604800", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'", "Accept-Ranges": "bytes" };
        // Files are always handed over to be saved, never opened on the site itself.
        if (m.name) head["Content-Disposition"] = `attachment; filename="${m.name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(m.name)}`;
        // Safari only plays sound it can ask for in pieces.
        const want = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
        if (!want) return new Response(new Uint8Array(m.body), { headers: head });
        const from = Number(want[1]);
        const to = Math.min(m.body.length - 1, want[2] ? Number(want[2]) : m.body.length - 1);
        if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${m.body.length}` } });
        return new Response(new Uint8Array(m.body.subarray(from, to + 1)), { status: 206, headers: { ...head, "Content-Range": `bytes ${from}-${to}/${m.body.length}` } });
      }),
      POST: members("media", async ({ sql, me, body }) => {
        const id = await saveMedia(sql, me, body);
        return id === "slow down" ? json({ error: "slow down" }, 429) : id ? json({ ok: true, id }) : json({ error: "file" }, 422);
      }, { most: 4_000_000 }),
    },
  },
});
