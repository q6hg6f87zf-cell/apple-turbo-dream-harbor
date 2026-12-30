import assert from "node:assert/strict";
import { test } from "node:test";
import { ballBeats, check, combos, howLong, lock, play, run, sha256, wheelBeats, type Deal, type Entry } from "./draws.ts";

const who = (n: number, tickets = 1): Entry[] => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, tickets }));
const deal = (style: "wheel" | "balls", l: Entry[]) => { const d = lock(style, l, sha256("s")); assert.ok(typeof d === "object"); return d; };

test("a knockout: everybody but the winners goes out, one ticket a spin, and never the winner's last", () => {
  for (const n of [1, 2, 3, 7, 40]) for (const t of [1, 3]) for (const want of [1, 2]) {
    const d = deal("wheel", who(n, t));
    const r = play({ style: "wheel", knockout: true, winners: want }, d, `k${n}${t}${want}`);
    const left = new Map(d.entries.map((e) => [e.name, e.tickets]));
    r.steps.forEach((s, i) => { left.set(s, left.get(s)! - 1); assert.ok(left.get(s)! >= 0); const up = [...left.values()].filter(Boolean).length; assert.ok(i === r.steps.length - 1 ? up === Math.min(want, n) : up > Math.min(want, n), "it stops the moment only the winners are left"); });
    assert.deepEqual([...left].filter(([, x]) => x).map(([x]) => x).sort(), [...r.winners].sort());
  }
});
test("the shows: moments in order, a wait for the last ball, and never an endless one", () => {
  for (const n of [1, 2, 3, 5, 10]) {
    const b = ballBeats(Array.from({ length: n }, () => ({ name: "x" })), 5);
    b.forEach((g, i) => { assert.equal(g.start, i ? b[i - 1].end : 0); g.picks.forEach((p, j) => assert.ok(p > (j ? g.picks[j - 1] + g.ride : g.start), "a ball's landed before the next one goes")); assert.ok(g.named > g.picks[4] + g.ride && g.end > g.named); });
    assert.ok(b[n - 1].end < 130);
  }
  for (const n of [0, 1, 5, 12, 300, 20_000]) { const w = wheelBeats(n, true); assert.equal(w.spins.length, n); assert.ok(howLong({ style: "wheel", knockout: true, winners: 1 }, { steps: Array(n).fill("x") as string[] }, 0) < 62); }
});
test("a draw from before still checks out the way it was drawn", () => {
  const secret = "old secret";
  const seal = sha256(secret);
  const now = deal("balls", who(9));
  const d: Deal = { ...now, seed: "", n: 10, k: 3, each: 13, v: undefined };
  d.seed = (lock("balls", who(9), seal) as Deal).seed;
  const how = { style: "balls", knockout: false, winners: 2 } as const;
  const r = run(how, d, secret);
  const held = combos(d.entries, 10, 3, d.seed, 13);
  for (const x of r.balls!.draws) assert.equal(x.name ?? "", [...new Set([held.get([...x.nums].sort((a, b) => a - b).join("-")) ?? ""])].filter((q) => r.winners.includes(q) && x.name === q)[0] ?? "");
  assert.deepEqual(check({ ...how, seal, deal: d, result: r }), { seal: true, list: true, result: true });
});
