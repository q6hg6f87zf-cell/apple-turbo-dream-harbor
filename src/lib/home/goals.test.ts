import assert from "node:assert/strict";
import { test } from "node:test";
import { play, readBag, START_BAG, waiting, type Facts } from "./bag";
import { GOALS, nextGoal, owed, tally } from "./goals";

const F: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "jess" } as unknown as Facts;
const NOW = Date.parse("2026-12-29T19:00:00Z");

test("every goal's higher than the last, and pays more", () => {
  GOALS.forEach((g, i) => { const was = GOALS[i - 1]; if (was) assert.ok(g.at > was.at && g.dust > was.dust && g.eggs >= was.eggs, String(g.at)); });
  assert.equal(GOALS[0].eggs, 0);
  assert.ok(GOALS.at(-1)!.eggs > 4);
});
test("each goal pays once, however it's asked for", () => {
  const at = (points: number) => ({ ...F, points });
  assert.deepEqual(play(START_BAG, { do: "goal" }, at(99.9), NOW, 0), { ok: false, error: "nothing" });
  const r = play(START_BAG, { do: "goal" }, at(2100), NOW, 0);
  assert.ok(r.ok);
  const all = tally(owed(2100, 0));
  assert.deepEqual([r.gave.goals, r.gave.dust, r.gave.eggs], [[100, 250, 500, 1000, 2000], all.dust, 1]);
  assert.deepEqual([r.bag.dust, r.bag.eggs, r.bag.goal], [START_BAG.dust + all.dust, START_BAG.eggs + 1, 2000]);
  assert.equal(play(r.bag, { do: "goal" }, at(2100), NOW, 0).ok, false);
  // It's still paid after a trip through the database, and after their points go down.
  const kept = readBag(JSON.parse(JSON.stringify(r.bag)));
  assert.equal(play(kept, { do: "goal" }, at(300), NOW, 0).ok, false);
  assert.equal(waiting(kept, { points: 3600, sessions: [], drop: null }, NOW).goals, 1);
  assert.equal(readBag({ dust: 5 }).goal, 0, "somebody who was here before there were goals starts from the bottom");
});
test("the bar runs from the last goal to the next", () => {
  assert.deepEqual([nextGoal(0).goal!.at, nextGoal(0).far], [100, 0]);
  assert.deepEqual([nextGoal(1500).goal!.at, nextGoal(1500).far, nextGoal(1500).left], [2000, 0.5, 500]);
  assert.equal(nextGoal(1e6).goal, null);
});
