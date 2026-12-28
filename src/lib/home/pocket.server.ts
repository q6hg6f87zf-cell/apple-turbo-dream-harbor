import type { Sql } from "@/lib/db";
import { MOST_GOALS, MOST_JOTS, readAct, readGoal, readJot, readToday, shift, tally, type Goal, type Jot, type Kind, type Pocket } from "./pocket";

/** Goals and notes. Theirs alone: nobody else sees them, and Tyrone only when it's the two of them. */
type By = "me" | "tyrone";
export async function readPocket(sql: Sql, id: string, today: string): Promise<Pocket> {
  const [goals, ticks, jots] = await Promise.all([
    sql.query<{ id: string; title: string; kind: Kind; target: number; due: string | null; done_at: string | null; by: By }>("select id, title, kind, target, due::text as due, done_at::text as done_at, by from squad_goal where account_id = $1 and not gone and (done_at is null or done_at > now() - interval '60 days') order by done_at is not null, at limit 80", [id]),
    sql.query<{ goal_id: string; day: string; n: number }>("select t.goal_id, t.day::text as day, t.n from squad_goal_tick t join squad_goal g on g.id = t.goal_id where g.account_id = $1 and not g.gone and t.n > 0", [id]),
    sql.query<{ id: string; body: string; pinned: boolean; at: string; by: By }>("select id, body, pinned, moved_at::text as at, by from squad_jot where account_id = $1 and not gone order by pinned desc, moved_at desc limit 300", [id]),
  ]);
  return {
    goals: goals.map((g): Goal => ({ id: g.id, title: g.title, kind: g.kind, target: g.target, due: g.due ?? "", by: g.by, finished: g.done_at ? new Date(g.done_at).toISOString() : "", ...tally(g, ticks.filter((t) => t.goal_id === g.id), today) })),
    jots: jots.map((j): Jot => ({ ...j, at: new Date(j.at).toISOString() })),
  };
}
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "00000000-0000-0000-0000-000000000000");
async function addGoal(sql: Sql, id: string, v: Record<string, unknown>, by: By) {
  const g = readGoal(v);
  if (!g) return false;
  return (await sql.query("insert into squad_goal (account_id, title, kind, target, due, by) select $1, $2, $3, $4, $5::date, $6 where (select count(*) from squad_goal where account_id = $1 and not gone and done_at is null) < $7 returning id", [id, g.title, g.kind, g.target, g.due, by, MOST_GOALS])).length > 0;
}
async function addJot(sql: Sql, id: string, v: unknown, by: By) {
  const body = readJot(v);
  return Boolean(body) && (await sql.query("insert into squad_jot (account_id, body, by) select $1, $2, $3 where (select count(*) from squad_jot where account_id = $1 and not gone) < $4 returning id", [id, body, by, MOST_JOTS])).length > 0;
}
/** One more, or one back. A goal with an end finishes itself, and un-finishes if they take it back. */
async function tick(sql: Sql, id: string, goal: string, today: string, by: number) {
  const g = (await sql.query<{ kind: Kind; target: number }>("select kind, target from squad_goal where id = $1 and account_id = $2 and not gone", [goal, id]))[0];
  if (!g) return false;
  let day = today;
  if (by < 0 && g.kind !== "daily") day = (await sql.query<{ day: string }>("select day::text as day from squad_goal_tick where goal_id = $1 and n > 0 and ($3 = 'once' or day > $2::date - 7) order by day desc limit 1", [goal, today, g.kind]))[0]?.day ?? today;
  await sql.query("insert into squad_goal_tick as t (goal_id, day, n) values ($1, $2::date, greatest(0, $3::int)) on conflict (goal_id, day) do update set n = least(1000, greatest(0, t.n + $3::int))", [goal, day, by]);
  if (g.kind === "once") await sql.query("update squad_goal set done_at = case when (select coalesce(sum(n), 0) from squad_goal_tick where goal_id = $1) >= target then coalesce(done_at, now()) end where id = $1", [goal]);
  return true;
}
export async function onPocket(sql: Sql, id: string, b: Record<string, unknown>, now = Date.now()): Promise<boolean> {
  const today = readToday(b.day, now);
  if (b.do === "goal") return addGoal(sql, id, b, "me");
  if (b.do === "tick") return tick(sql, id, uuid(b.id), today, b.on === false ? -1 : 1);
  if (b.do === "dropgoal") return (await sql.query("update squad_goal set gone = true where id = $1 and account_id = $2 returning id", [uuid(b.id), id])).length > 0;
  if (b.do === "note") {
    if (!b.id) return addJot(sql, id, b.body, "me");
    const body = readJot(b.body);
    return Boolean(body) && (await sql.query("update squad_jot set body = $3, moved_at = now() where id = $1 and account_id = $2 and not gone returning id", [uuid(b.id), id, body])).length > 0;
  }
  if (b.do === "pinnote") return (await sql.query("update squad_jot set pinned = $3 where id = $1 and account_id = $2 returning id", [uuid(b.id), id, b.on === true])).length > 0;
  if (b.do === "dropnote") return (await sql.query("update squad_jot set gone = true where id = $1 and account_id = $2 returning id", [uuid(b.id), id])).length > 0;
  return false;
}
/** Things he offered to write down and they said yes to. Says what really happened, so the page can too. */
export async function tyroneDid(sql: Sql, id: string, acts: { kind: string; text: string }[], today: string): Promise<("goal" | "note" | "tick")[]> {
  const did: ("goal" | "note" | "tick")[] = [];
  for (const a of acts.slice(0, 3)) {
    const x = readAct(a.kind, a.text);
    if (!x) continue;
    if (x.do === "goal" ? await addGoal(sql, id, x.goal, "tyrone") : x.do === "note" ? await addJot(sql, id, x.body, "tyrone") : await tickBy(sql, id, x.title, today)) did.push(x.do);
  }
  return did;
}
async function tickBy(sql: Sql, id: string, title: string, today: string) {
  const g = (await sql.query<{ id: string }>("select id from squad_goal where account_id = $1 and not gone and done_at is null and (lower(title) = lower($2) or lower(title) like '%' || lower($2) || '%') order by lower(title) = lower($2) desc, at limit 1", [id, title.replace(/[%_\\]/g, "").trim()]))[0];
  return g ? tick(sql, id, g.id, today, 1) : false;
}
/** What's in their pockets, in his words. Private chat only. */
export async function pocketBrief(sql: Sql, id: string, today: string): Promise<string> {
  const p = await readPocket(sql, id, today);
  const how = (g: Goal) => (g.kind === "once" ? (g.target > 1 ? `${g.done} of ${g.target} done` : "not done yet") : `${g.kind}${g.target > 1 ? `, ${g.target} times` : ""}: ${g.done >= g.target ? `done ${g.kind === "daily" ? "today" : "this week"}` : `${g.done} of ${g.target} ${g.kind === "daily" ? "today" : "this week"}`}${g.run > 1 ? `, ${g.run} in a row` : ""}`);
  const open = p.goals.filter((g) => !g.finished);
  const lately = p.goals.filter((g) => g.finished && g.finished.slice(0, 10) >= shift(today, -7));
  return [
    `THEIR POCKETS. Under this chat they have Goals, Notes, Memory and a Sketch pad. You can see their goals and notes below. Today is ${today} for them. You may do three things there, only when they've clearly asked or said yes, by ending with a line like one of these, which they never see: [[goal: daily | Drink more water]], [[goal: weekly x3 | Go for a run]], [[goal: once by 2027-03-01 | Finish the shed]], [[note: whatever they wanted written down]], [[done: the goal's name]]. Say in plain words that you've done it. If they missed days, never scold: just pick it back up with them.`,
    open.length ? `Goals:\n${open.slice(0, 15).map((g) => `- ${g.title} (${how(g)}${g.due ? `, by ${g.due}` : ""})`).join("\n")}` : "They haven't set any goals yet.",
    lately.length ? `Finished in the last week: ${lately.map((g) => g.title).join(", ")}.` : "",
    p.jots.length ? `Notes (${p.jots.length} in all, newest or pinned first):\n${p.jots.slice(0, 12).map((j) => `- ${j.body.replace(/\s+/g, " ").slice(0, 220)}`).join("\n")}` : "",
  ].filter(Boolean).join("\n");
}
