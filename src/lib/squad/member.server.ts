import { hollowVerifiedUser } from "@/lib/hollow-identity.server";
import { getSql, type Sql } from "@/lib/db";
import { findMember, type Member } from "./store";

export type Viewer =
  | { state: "guest" }
  | { state: "not-member"; name: string; sql: Sql }
  | { state: "member"; member: Member; sql: Sql }
  | { state: "blocked"; response: Response };

/** Who is asking. A Discord login alone is not enough: they must be on Tyrone's member list. */
export async function viewer(request: Request): Promise<Viewer> {
  const who = hollowVerifiedUser(request);
  if (who.response) return who.response.status === 401 ? { state: "guest" } : { state: "blocked", response: who.response };
  if (!/^\d{17,22}$/.test(who.discordId ?? "")) return { state: "guest" };
  const sql = await getSql();
  const member = await findMember(sql, who.discordId!);
  return member ? { state: "member", member, sql } : { state: "not-member", name: who.name ?? "", sql };
}
