import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env.server";
import { oops } from "./oops.server";
import { getSql, type Sql } from "@/lib/db";
import { testDatabase } from "../../../scripts/database-url.mjs";
import { json } from "@/lib/bridge/auth.server";
import { tokenOf, whoIs, type Account } from "./accounts.server";

/** A browser only sends a different Origin when another site is behind the request. */
export function sameSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  } catch {
    return false;
  }
}
export const addressOf = (request: Request) => request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
/** A preview never touches the live database, so without a test one of its own it can't hold accounts. The page then plays out in the browser only. */
export const isPreview = () => process.env.VERCEL_ENV === "preview" && !testDatabase(process.env);

const hash = (s: string) => createHash("sha256").update(s).digest();
/** Is this the owner code? Always no while there isn't one. */
export const isOwnerCode = (said: unknown) => {
  const code = env("SQUAD_OWNER_CODE");
  return Boolean(code) && typeof said === "string" && timingSafeEqual(hash(code!), hash(said.trim()));
};

type Ctx = { request: Request; sql: Sql; me: Account; body: Record<string, unknown> };
/** Every signed-in route goes through here: right site, real session, readable body, and one place that logs trouble. */
export function members(name: string, run: (c: Ctx) => Promise<Response>, { newcomers = false, owner = false, most = 24_000 } = {}) {
  return async ({ request }: { request: Request }) => {
    if (isPreview()) return json({ error: "practice" }, 503);
    const reads = request.method === "GET";
    if (!reads && !sameSite(request)) return json({ error: "wrong site" }, 403);
    let body: Record<string, unknown> = {};
    if (!reads) {
      try {
        const text = await request.text();
        if (text.length > most) return json({ error: "too big" }, 413);
        body = JSON.parse(text || "{}") as Record<string, unknown>;
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("shape");
      } catch {
        return json({ error: "bad json" }, 400);
      }
    }
    try {
      const sql = await getSql();
      const me = await whoIs(sql, tokenOf(request));
      if (!me) return json({ error: "guest" }, 401);
      if (!me.met && !newcomers) return json({ error: "new" }, 403);
      if (owner && !me.owner) return json({ error: "not yours" }, 403);
      return await run({ request, sql, me, body });
    } catch (error) {
      const said = error instanceof Error ? error.message : "failed";
      console.error(`[${name}]`, said);
      // Onto Brent's desk, if the database is up to it.
      await getSql().then((sql) => oops(sql, `server: ${name}`, said)).catch(() => undefined);
      return json({ error: "unavailable" }, 503);
    }
  };
}
