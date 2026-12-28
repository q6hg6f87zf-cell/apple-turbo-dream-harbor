// @ts-check
/**
 * Which database this build talks to. One answer for the migrator, the site
 * and sign-in, so they can never disagree.
 *
 * - Live site (and local): `DATABASE_URL`.
 * - A preview with `PREVIEW_DATABASE_URL`: that one, and never the live one.
 *   This is how the preview gets real accounts and a real Grok before launch.
 * - A preview without it: practice mode, where everything stays in the browser.
 */

/** @typedef {Record<string, string | undefined>} Env */

/** The preview's own test database, if it has been given one. @param {Env} env */
export const testDatabase = (env) => (env.VERCEL_ENV === "preview" && env.PREVIEW_DATABASE_URL?.trim()) || undefined;

/** @param {Env} env @returns {string | undefined} */
export const databaseUrl = (env) => testDatabase(env) ?? (env.DATABASE_URL?.trim() || undefined);

/** The table that says "this one is only for testing". */
export const TEST_MARK = "_only_for_testing";

/**
 * Makes sure a test database really is one. A brand-new empty one gets marked
 * the first time. Anything else that has tables but no mark could be the live
 * database pasted in by mistake, so the build stops before it changes anything.
 * @param {{ query: (text: string) => Promise<{ rows: any[] }> }} client
 */
export async function claimTestDatabase(client) {
  const tables = (await client.query("select tablename as name from pg_tables where schemaname not in ('pg_catalog', 'information_schema') and schemaname not like 'neon%'")).rows.map((r) => r.name);
  if (tables.includes(TEST_MARK)) return;
  if (tables.length) throw new Error(`PREVIEW_DATABASE_URL points at a database that already has tables in it (${tables.length}), and it isn't marked as a test one. It could be the live site's, so nothing was changed. Use a brand-new, empty database.`);
  await client.query(`create table ${TEST_MARK} (since timestamptz not null default now())`);
}
