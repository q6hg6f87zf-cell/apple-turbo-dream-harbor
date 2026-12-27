import { getSql, type Sql } from "@/lib/db";
import { tokenOf, whoIs, type Account } from "@/lib/home/accounts.server";
import { isPreview } from "@/lib/home/guard.server";

/** Who is asking. Names are for people Tyrone has met. */
export async function viewer(request: Request): Promise<{ state: "guest" | "new" } | { state: "in"; me: Account; sql: Sql }> {
  if (isPreview()) return { state: "guest" };
  const token = tokenOf(request);
  if (!token) return { state: "guest" };
  const sql = await getSql();
  const me = await whoIs(sql, token);
  return !me ? { state: "guest" } : me.met ? { state: "in", me, sql } : { state: "new" };
}
