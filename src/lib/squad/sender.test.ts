import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { parseSync } from "./contract";

/** Tyrone's sender and the site's reader live in different repos. This keeps them speaking the same language. */
const { payload } = createRequire(import.meta.url)("../../../integrations/tyrone-bot/websiteSync.js");
const A = "111111111111111111";
const person = (key: string, points: number, extra = {}) => ({ key, name: `N${key}`, handle: "secret_handle", avatarUrl: "https://secret/x.jpg", diamonds: 777, points, comments: 3, likes: 5, shares: 0, lives: 1, ranks: { points: { movement: 2 } }, ...extra });
const rows = [person("p1", 10.04), person("p2", 4, { name: "\u202e" }), ...Array.from({ length: 700 }, (_, i) => person(`x${i}`, 0.1, { comments: 0, likes: 0 }))];
const hex = (key: string) => `moon_${Buffer.from(key.padEnd(9, "_")).toString("hex").slice(0, 18)}`;
const deps = (over = {}) => ({
  snapshot: (_g: string, p: string) => ({ rows, bounds: { key: `${p}:1:`, label: p, start: 100, end: 200 } }),
  publicRow: (r: { key: string }) => ({ key: hex(r.key) }),
  tiktokId: () => "",
  mine: (_b: unknown, id: string) => (id === A ? rows.at(-1) : null),
  openSessions: () => [{ sessionId: "tls_a", status: "LIVE", startedAt: 5, currentViewers: 12.7, peakViewers: 40, totalLikes: 9, observedComments: 2, observedShares: undefined }],
  startTimes: () => [50, 150, 199, 200],
  riders: () => [{ userId: A, given: "Ann" }, { userId: "nope", given: "Bad" }],
  standingsOn: () => true,
  ...over,
});

test("what Tyrone sends is what the site accepts", () => {
  const sent = payload("g", { boards: true, members: true }, deps());
  const got = parseSync(sent);
  assert.ok(got.ok, got.ok ? "" : got.error);
  const v = got.value;
  assert.deepEqual(v.boards.map((b) => b.period), ["live", "today", "week", "month", "all"]);
  assert.equal(v.boards[0].totals.people, 702);
  assert.equal(v.boards[0].totals.lives, 2);
  assert.equal(v.boards[0].rows[0].points, 10);
  assert.equal(v.boards[0].rows[1].name, "Moon Squad member");
  assert.deepEqual(v.members, [{ discordId: A, name: "Ann", person: hex("x699") }]);
  assert.ok(v.boards[0].rows.some((r) => r.key === hex("x699")), "a linked member is sent even from the bottom of the board");
  assert.equal(v.live?.viewers, 12);
});

test("gift totals, handles and photos never leave the bot", () => {
  assert.doesNotMatch(JSON.stringify(payload("g", { boards: true, members: true }, deps())), /777|diamonds|secret/);
});

test("the ten-second LIVE message is tiny, and closed standings stay closed", () => {
  assert.ok(JSON.stringify(payload("g", {}, deps())).length < 300);
  const off = payload("g", { boards: true, members: true }, deps({ standingsOn: () => false }));
  assert.deepEqual(off.boards, []);
  assert.equal(off.members[0].person, null);
});
