import assert from "node:assert/strict";
import { test } from "node:test";
import { raspberry, room, sing, TAKES } from "../../app/georgie-voice.ts";

/** Georgie has to sound like Georgie. These numbers came out of the synth that made his videos. */
test("his hello is the one from The Echo, sample for sample", () => {
  const d = sing(TAKES.hello[0], 48_000);
  for (const [i, v] of [[1000, 0.83337], [3000, 0.52994], [7000, -0.62781], [13000, 0.26343], [17000, -0.10982], [22000, -0.42922], [26000, -0.1615]] as const) assert.ok(Math.abs(d[i] - v) < 1e-4, `sample ${i}: ${d[i]} should be ${v}`);
});
test("everything he says is short, starts and ends quiet, and never clips at the level he's played", () => {
  for (const [mood, takes] of Object.entries(TAKES)) {
    assert.ok(takes.length > 0, mood);
    for (const rate of [44_100, 48_000]) for (const k of [0.86, 1, 1.16]) for (const t of takes) {
      const d = sing(t, rate, k);
      assert.ok(d.length > rate * 0.1 && d.length < rate * 1.7, `${mood} is ${d.length / rate}s`);
      assert.ok(d.every((v) => Number.isFinite(v) && Math.abs(v) < 2), mood);
      assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(d[d.length - 1]) < 0.02, `${mood} would click`);
    }
  }
  assert.ok(raspberry(48_000).every((v) => Number.isFinite(v) && Math.abs(v) < 12));
  for (const side of room(48_000)) assert.ok(side.every(Number.isFinite) && side.some((v) => v !== 0));
});
