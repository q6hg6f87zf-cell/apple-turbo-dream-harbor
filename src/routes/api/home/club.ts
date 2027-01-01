import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/bridge/auth.server";
import { allow } from "@/lib/home/accounts.server";
import { ARCADE, type Act, type Bag } from "@/lib/home/bag";
import { newest } from "@/lib/home/fire.server";
import { WAYS } from "@/lib/home/goods";
import { flower, isGrove, MOST_SPOTS, PLACES, VASE, type Tend } from "@/lib/home/garden";
import { members } from "@/lib/home/guard.server";
import { SKILLS } from "@/lib/home/growth";
import { FIND_IDS } from "@/lib/home/journey";
import { isHabit } from "@/lib/home/habits";
import { tallyOf } from "@/lib/home/habits.server";
import { LENGTHS } from "@/lib/home/trips";
import { doIt, endGame, openMap, readPurse, scores, solveMap, startGame } from "@/lib/home/purse.server";

const PLAIN = ["goal", "fan", "daily", "live", "drop", "points", "egg", "hatch", "home", "recall", "made", "jar", "speck", "skip"] as const;
/** One thing in the garden, checked the same way. */
function readTend(v: unknown): Tend | null {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const i = typeof b.i === "number" && Number.isInteger(b.i) && ((b.i >= 0 && b.i < MOST_SPOTS) || isGrove(b.i)) ? b.i : -1;
  const k = typeof b.k === "string" && flower(b.k) ? b.k : "";
  switch (b.do) {
    case "plot": case "spot": case "harvest": return { do: b.do };
    case "packet": return k && typeof b.n === "number" && Number.isInteger(b.n) && b.n > 0 && b.n < 10 ? { do: "packet", k, n: b.n } : null;
    case "plant": return k && i >= 0 ? { do: "plant", i, k } : null;
    case "water": return b.at === "all" ? { do: "water", at: "all" } : Array.isArray(b.at) && b.at.length <= PLACES.length ? { do: "water", at: b.at.filter((x): x is number => Number.isInteger(x)) } : null;
    case "gather": case "cut": case "dig": return i >= 0 ? { do: b.do, i } : null;
    case "eat": return k ? { do: "eat", k } : null;
    case "vase": return Array.isArray(b.ks) ? { do: "vase", ks: b.ks.filter((x): x is string => typeof x === "string").slice(0, VASE) } : null;
    default: return null;
  }
}
function readAct(b: Record<string, unknown>): Act | null {
  const plain = PLAIN.find((p) => p === b.do);
  if (plain) return { do: plain };
  if (b.do === "garden") { const act = readTend(b.act); return act && { do: "garden", act }; }
  const way = WAYS.find((w) => w.id === b.way)?.id;
  if (b.do === "track" && way) return { do: "track", way };
  if (b.do === "buy" && typeof b.item === "string") return { do: "buy", item: b.item };
  if (b.do === "play" && typeof b.critter === "string") return { do: "play", critter: b.critter };
  if (b.do === "name" && typeof b.critter === "string" && typeof b.name === "string") return { do: "name", critter: b.critter, name: b.name.slice(0, 200) };
  if (b.do === "make" && typeof b.k === "string") return { do: "make", k: b.k, of: typeof b.of === "string" ? b.of : "" };
  if (b.do === "pour" && typeof b.n === "number" && Number.isInteger(b.n) && b.n > 0) return { do: "pour", n: b.n };
  if ((b.do === "melt" || b.do === "moon") && typeof b.n === "number" && Number.isInteger(b.n) && b.n >= 0) return { do: b.do, n: b.n };
  if (b.do === "toss" && typeof b.id === "number") return { do: "toss", id: Math.trunc(b.id) };
  const l = LENGTHS.find((x) => x.h === b.h);
  if (b.do === "trip" && l && typeof b.to === "string" && typeof b.pal === "string") return { do: "trip", to: b.to, pal: b.pal, h: l.h, pack: typeof b.pack === "string" ? b.pack : "satchel", ...(typeof b.charm === "string" && { charm: b.charm }) };
  if (b.do === "build" && typeof b.id === "string" && /^(pack|keep):[a-z]{2,20}$/.test(b.id)) return { do: "build", id: b.id };
  const find = FIND_IDS.find((k) => k === b.find);
  if (b.do === "treat" && find && typeof b.critter === "string") return { do: "treat", critter: b.critter, find };
  if (b.do === "way" && typeof b.i === "number") return { do: "way", i: Math.trunc(b.i), pick: b.pick === 1 ? 1 : 0 };
  if (b.do === "habit" && isHabit(b.id)) return { do: "habit", id: b.id, ...(typeof b.off === "boolean" && { off: b.off }) };
  const skill = SKILLS.find((k) => k === b.skill);
  if (b.do === "learn" && skill) return { do: "learn", skill };
  return null;
}
/** Moon Club: what you're carrying, and every way to get more. */
export const Route = createFileRoute("/api/home/club")({
  server: {
    handlers: {
      GET: members("club", async ({ request, sql, me }) => {
        const q = new URL(request.url).searchParams;
        const board = [...ARCADE, "map" as const].find((g) => g === q.get("scores"));
        if (board) return json(await scores(sql, me, board));
        if (q.has("map")) return json(await openMap(sql, me));
        if (q.has("habits")) { const p = await readPurse(sql, me); return json({ tally: await tallyOf(sql, me, p.bag, p.facts) }); }
        const [{ bag, facts }, said] = await Promise.all([readPurse(sql, me), newest(sql)]);
        return json({ bag, facts, said });
      }),
      POST: members("club", async ({ sql, me, body }) => {
        const game = ARCADE.find((g) => g === body.game) ?? null;
        const back = async (r: { ok: true; bag: Bag; gave: object } | { ok: false; error: string }) => (r.ok ? json({ ok: true, bag: r.bag, gave: r.gave }) : json({ error: r.error }, 409));
        if (!(await allow(sql, `club:${me.id}`, 240, 60))) return json({ error: "slow down" }, 429);
        if (game && body.do === "start") {
          await startGame(sql, me, game);
          return json({ ok: true });
        }
        if (game && body.do === "end" && typeof body.score === "number" && Number.isInteger(body.score) && body.score >= 0) return back(await endGame(sql, me, game, body.score));
        if (body.do === "map" && typeof body.day === "string" && /^\d{4}-\d\d-\d\d$/.test(body.day)) {
          const r = await solveMap(sql, me, body.day, body.path);
          return r.ok ? json(r) : json({ error: r.error }, 409);
        }
        // They've turned up. The hour's theirs, everything else is counted here.
        if (body.do === "around") {
          const p = await readPurse(sql, me);
          return back(await doIt(sql, me, { do: "around", hour: typeof body.hour === "number" ? Math.trunc(body.hour) : 12, tally: await tallyOf(sql, me, p.bag, p.facts) }));
        }
        const act = readAct(body);
        return act ? back(await doIt(sql, me, act)) : json({ error: "nothing to do" }, 400);
      }),
    },
  },
});
