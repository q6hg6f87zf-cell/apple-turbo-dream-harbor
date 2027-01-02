import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import { dayOf } from "./bag";
import { flower, GROWS, lookAt } from "./garden";
import { critter, GOODS, SLOT_NAME, type Item } from "./goods";
import { readPurse } from "./purse.server";
import { NO_PICK, priceOf } from "./shop";
import type { Lookup } from "./tools";

const needs = (g: Item): string => {
  const n = g.need;
  if (n.free) return "free";
  if (n.dust !== undefined) return n.dust + " dust";
  if (n.points !== undefined) return n.points + " Moon Points";
  if (n.lives !== undefined) return n.lives + " LIVEs";
  if (n.streak !== undefined) return n.streak + "-day streak";
  if (n.critters !== undefined) return n.critters + " different critters";
  if (n.critter) return "find " + (critter(n.critter)?.name ?? "a critter");
  return "see the Store";
};

/** Read-only answers from the server's own garden and shop. Never spends anything. */
export async function lookupText(sql: Sql, me: Account, lookups: Lookup[]): Promise<string> {
  if (!lookups.length) return "";
  const now = Date.now();
  const day = dayOf(now);
  const { bag, stats } = await readPurse(sql, me, now);
  const out: string[] = [];
  for (const l of lookups) {
    if (l.kind === "garden") {
      if (l.plant) {
        const q = l.plant.toLowerCase();
        const plants = GROWS.filter((p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)).slice(0, 4);
        out.push(plants.length ? plants.map((p) => p.name + ": " + p.does + " Grows in " + p.hours + " hours." + (p.dust !== undefined ? " Seeds cost " + p.dust + " dust." : "")).join("\n") : "I couldn't find that plant in the garden book.");
      } else if (!bag.garden.own) out.push("Your garden: you haven't got a plot yet.");
      else {
        const beds = bag.garden.beds.map((b, i) => (b ? lookAt(bag.garden, i, now, day) : null));
        const lines = beds.flatMap((b, i) => b ? ["- Bed " + (i + 1) + ": " + (flower(b.k)?.name ?? b.k) + (b.bloom ? ", in flower" : ", growing") + (b.ready ? ", ready to gather" : "") + (b.wet ? "" : ", needs water")] : []);
        out.push("Your garden:\n" + (lines.length ? lines.slice(0, 15).join("\n") : "Nothing is growing in the beds."));
      }
    } else {
      const q = l.query.toLowerCase();
      const matches = GOODS.flatMap((g) => {
        const slot = String(SLOT_NAME[g.slot] ?? g.slot);
        if (!(g.name.toLowerCase().includes(q) || g.slot.toLowerCase().includes(q) || slot.toLowerCase().includes(q) || g.id.toLowerCase().includes(q))) return [];
        const price = priceOf(g, day, stats, bag.picked ?? NO_PICK);
        if (l.maxDust !== undefined && !(g.need.free || (price !== undefined && price <= l.maxDust))) return [];
        return ["- " + g.name + ": " + (price !== undefined ? price + " dust" : needs(g))];
      }).slice(0, 8);
      out.push(matches.length ? "From the Store:\n" + matches.join("\n") + "\nYou have " + bag.dust + " Moon Dust." : "I couldn't find a matching item in the Store.");
    }
  }
  return out.join("\n\n");
}
