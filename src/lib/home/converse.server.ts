import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import { links, type Kind } from "./look";
import { lookNote, tools, type Look } from "./look.server";
import { oops } from "./oops.server";
import { thinkWith, type Held } from "./papers.server";
import type { Turn } from "./shape";
import { think } from "./talk.server";

export type Found = { used: Set<Kind>; from: string[] };
type Go = { papers?: Held[]; send?: typeof fetch; cost?(ticks: number): void; /** He's gone to look. */ gone?(k: Kind): void };
/**
 * One answer, by whichever door it needs. If the door with the search in it won't open, he answers from what he knows
 * instead of not at all, and Brent's desk hears why.
 */
export async function* converse(sql: Sql, me: Account, turns: Turn[], system: string, l: Look, found: Found, { papers = [], send = fetch, cost, gone }: Go = {}): AsyncGenerator<string> {
  if (l.web || l.x) {
    for (const bare of [false, true]) {
      let begun = false;
      const saw = (k: Kind) => { if (!found.used.has(k)) { found.used.add(k); gone?.(k); } };
      try {
        for await (const t of thinkWith(turns, system, papers, send, cost, { tools: tools(me, l, bare), ...(!bare && { max_turns: 3 }), saw, from: (urls) => { found.from = links(urls); } })) { begun = true; yield t; }
        if (begun) return;
        throw new Error("Grok sent nothing back.");
      } catch (e) {
        const said = e instanceof Error ? e.message : "failed";
        if (begun || (papers.length && said === "file")) throw e;
        await oops(sql, "server: look", `Looking something up didn't work, so he answered from what he knows: ${said}`).catch(() => undefined);
        // Asked wrongly is worth asking again more simply. Anything else won't get better by asking twice.
        if (bare || !/^(400|422)\b/.test(said)) break;
      }
    }
    system = system.replace(lookNote(l), "LOOKING THINGS UP. You tried to look something up just now and couldn't get through. If the answer depends on something recent, say so.");
    found.used.clear();
    found.from = [];
  }
  yield* papers.length ? thinkWith(turns, system, papers, send, cost) : think(turns, system, send, cost);
}
