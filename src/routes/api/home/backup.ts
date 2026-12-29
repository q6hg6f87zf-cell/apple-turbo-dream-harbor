import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { members } from "@/lib/home/guard.server";

/**
 * A copy of everything, for Brent to keep. The page asks table by table and saves it as one file.
 * Passwords, login tokens and spare keys never leave the database, not even as hashes.
 */
const TABLES: Record<string, string> = {
  squad_account: "id, email, email_ok, username, is_owner, hidden, banned, discord_id, person_key, proven, profile, page, settings, met_at, created_at, seen_at",
  squad_purse: "*", squad_doc: "*", squad_note: "*", squad_five: "*", squad_say: "*", squad_say_mark: "*", squad_poll: "*", squad_vote: "*", squad_sticker: "*", squad_event: "*", squad_event_in: "*", squad_draw: "*", squad_entry: "*",
  squad_story: "*", squad_episode: "*", squad_watch: "*", squad_score: "*", squad_puzzle: "*", squad_visit: "*", squad_romp: "*", squad_ticket: "*", squad_ticket_note: "*",
  squad_ring: "id, name, about, shelf, mime, side, bytes, sha, open, reach, shipped, ready, retired, at", squad_media: "id, account_id, mime, w, h, seconds, name, greatest(bytes, octet_length(body)) as bytes, kept, at",
  squad_person: "*", squad_live: "*", live_visit: "*", live_tie: "*", live_base: "*", live_room: "*", live_guest: "*", live_moment: "*", live_crowd: "*", live_gift: "*", live_face: "person_key, src, mime, stamp, octet_length(body) as bytes, at", squad_goal: "*", squad_goal_tick: "*", squad_jot: "*", squad_ring_set: "*", squad_ring_worn: "*",
  squad_image: "*", squad_film: "*", squad_film_scene: "*", squad_film_lesson: "*", squad_say_tongue: "*", squad_paper: "*", squad_team: "*", squad_spend: "*", squad_wall: "*", squad_wall_stamp: "*", squad_role: "*", squad_role_who: "*", squad_bonus: "*",
};
const PAGE = 2000;
export const Route = createFileRoute("/api/home/backup")({
  server: {
    handlers: {
      GET: members("backup", async ({ request, sql }) => {
        const q = new URL(request.url).searchParams;
        const t = q.get("table");
        if (!t) return json({ tables: Object.keys(TABLES) });
        if (!Object.hasOwn(TABLES, t)) return json({ error: "nobody" }, 404);
        const from = Math.max(0, Math.trunc(Number(q.get("from")) || 0));
        const rows = await sql.query(`select ${TABLES[t]} from ${t} order by 1, 2 limit ${PAGE} offset ${from}`);
        return json({ rows, next: rows.length === PAGE ? from + PAGE : null });
      }, { owner: true }),
    },
  },
});
