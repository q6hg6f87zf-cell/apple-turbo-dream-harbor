import assert from "node:assert/strict";
import { test } from "node:test";
import { claimTestDatabase, databaseUrl, testDatabase, TEST_MARK } from "./database-url.mjs";

const live = "postgres://live", mine = "postgres://test";

test("the live site only ever uses the live database", () => {
  for (const VERCEL_ENV of ["production", undefined]) {
    assert.equal(databaseUrl({ VERCEL_ENV, DATABASE_URL: live, PREVIEW_DATABASE_URL: mine }), live);
    assert.equal(testDatabase({ VERCEL_ENV, DATABASE_URL: live, PREVIEW_DATABASE_URL: mine }), undefined);
  }
});

test("a preview uses its own, even when it can see the live one", () => {
  assert.equal(databaseUrl({ VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: ` ${mine}\n` }), mine);
});

test("without one, or with a blank one, a preview has no test database", () => {
  assert.equal(testDatabase({ VERCEL_ENV: "preview", DATABASE_URL: live }), undefined);
  assert.equal(testDatabase({ VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: "  " }), undefined);
});

const fake = (names) => {
  const ran = [];
  return { ran, query: async (text) => (ran.push(text), { rows: /^select/.test(text) ? names.map((name) => ({ name })) : [] }) };
};

test("an empty database gets marked, a marked one is left be", async () => {
  const fresh = fake([]);
  await claimTestDatabase(fresh);
  assert.match(fresh.ran.at(-1), new RegExp(`create table ${TEST_MARK}`));
  const known = fake([TEST_MARK, "_migrations", "squad_member"]);
  await claimTestDatabase(known);
  assert.equal(known.ran.length, 1);
});

test("a database with somebody's tables in it is refused before anything changes", async () => {
  const full = fake(["_migrations", "vigil_memory"]);
  await assert.rejects(claimTestDatabase(full), /could be the live site's, so nothing was changed/);
  assert.equal(full.ran.length, 1);
});
