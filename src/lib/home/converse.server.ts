import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import { links, type Kind } from "./look";
import { tools, type Look } from "./look.server";
import { oops } from "./oops.server";
import { thinkWith, type Held } from "./papers.server";
import type { Turn } from "./shape";
import { think, type Asking } from "./talk.server";
import { lookupText } from "./lookups.server";
import { noTools, takeTool, type Room, type ToolResult } from "./tools";
import type { Cost } from "./usage";

export type Found = { used: Set<Kind>; from: string[]; tools?: ToolResult };
type Go = {
  /** This person and this moment, sent after the conversation so far. */
  context?: string;
  /** What changed on the site since he last spoke. Sent after the context, apart from every turn. */
  news?: string;
  /** What ties this message to the others in the same conversation, for the cache. */
  conversation?: string;
  /** Turns on structured tools for this room. */
  room?: Room;
  papers?: Held[];
  send?: typeof fetch;
  cost?: Cost;
  /** He's gone to look. */
  gone?(k: Kind): void;
};
export const SORRY = "Sorry, partner, my radio's crackling and I couldn't get that answer out. Give me another holler in a minute.";

/**
 * One answer, by whichever door it needs, asked once. If it fails before he says anything, he apologizes in a line,
 * and Brent's desk hears why.
 */
export async function* converse(sql: Sql, me: Account, turns: Turn[], system: string, l: Look, found: Found, { papers = [], send = fetch, cost, gone, context = "", news = "", conversation = "", room }: Go = {}): AsyncGenerator<string> {
  let begun = false;
  let made = 0;
  const collected = noTools();
  const asking: Asking = {
    conversation,
    news,
    ...(room && {
      room,
      sink: (name: string, args: unknown) => {
        if (takeTool(collected, room, name, args, { remember: me.settings.remember, owner: me.owner })) made++;
      },
    }),
  };
  try {
    let from: AsyncGenerator<string>;
    if (l.web || l.x) {
      const saw = (k: Kind) => { if (!found.used.has(k)) { found.used.add(k); gone?.(k); } };
      from = thinkWith(turns, system, papers, send, cost, { tools: tools(me, l, false), max_turns: 3, saw, from: (urls) => { found.from = links(urls); } }, context, asking);
    } else {
      from = papers.length ? thinkWith(turns, system, papers, send, cost, undefined, context, asking) : think(turns, system, send, cost, context, asking);
    }
    for await (const t of from) { begun = true; yield t; }
    if (!begun && !made) throw new Error("Grok sent nothing back.");
  } catch (e) {
    const said = e instanceof Error ? e.message : "failed";
    if (begun) throw e;
    if (papers.length && said === "file") throw e;
    await oops(sql, l.web || l.x ? "server: look" : "server: talk", `The answer didn't come through: ${said}`).catch(() => undefined);
    found.used.clear();
    found.from = [];
    yield SORRY;
    return;
  }
  found.tools = collected;
  const shown = room === "chat" && collected.lookups.length ? await lookupText(sql, me, collected.lookups).catch(() => "I couldn't check that just now, partner.") : "";
  if (shown) yield (begun ? "\n\n" : "") + shown;
  else if (!begun && made && !collected.acts.some((a) => a.kind === "react")) yield "I've taken care of that, partner.";
}
