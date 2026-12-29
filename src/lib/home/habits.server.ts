import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import type { Bag, Facts } from "./bag";
import { dearest, NO_TALLY, type Tally } from "./habits";
import { EVER } from "./purse.server";

/** What he's been watching, counted from what's already written down. Days, mostly, so a busy afternoon isn't worth a habit. */
export async function tallyOf(sql: Sql, me: Account, bag: Bag, facts: Pick<Facts, "lives">): Promise<Tally> {
  const [r] = await sql.query<{ talks: number; fires: number; games: number; visits: number; fives: number }>(
    `select
       (select count(distinct t.at::date)::int from squad_turn t join squad_thread h on h.id = t.thread_id where h.account_id = $1 and t.who = 'me') as talks,
       (select count(distinct s.at::date)::int from squad_say s where s.account_id = $1) as fires,
       (select count(distinct s.day)::int from squad_score s where s.account_id = $1 and s.day <> $2 and s.game <> 'map') as games,
       (select count(*)::int from squad_visit v where v.guest_id = $1) as visits,
       (select count(*)::int from squad_five f where f.from_id = $1) as fives`, [me.id, EVER]);
  const n = (v: unknown) => Number(v ?? 0);
  return {
    ...NO_TALLY,
    nightcap: bag.habits.days.late, mug: bag.habits.days.early, copycat: bag.bond[dearest(bag.bond)] ?? 0,
    hat: n(r?.talks), can: bag.habits.days.water + Object.keys(bag.garden.book).length, cards: n(r?.games), map: bag.trips,
    stones: Object.keys(bag.critters).length, mallow: n(r?.fires), seat: facts.lives, stars: bag.maps, present: n(r?.visits) + n(r?.fives),
  };
}
