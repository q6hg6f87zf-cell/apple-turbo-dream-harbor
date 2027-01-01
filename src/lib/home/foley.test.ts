import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { foley, KIT, loop, type Noise } from "../../app/foley.ts";

const kinds = Object.keys(KIT) as Noise[];
test("every sound can be made, never clips, and doesn't end in a click", () => {
  for (const k of kinds) for (const rate of [44_100, 48_000]) {
    const d = foley(k, rate);
    let most = 0;
    for (const v of d) { assert.ok(Number.isFinite(v), k); most = Math.max(most, Math.abs(v)); }
    assert.ok(most > 0.008 && most < 0.4, `${k} peaks at ${most}`);
    assert.ok(Math.abs(d[d.length - 1]) < 0.01, `${k} stops dead`);
    // The Moon Egg's two go as long as what they're with.
    assert.ok(d.length < rate * (k === "melting" || k === "legend" ? 10 : 7), `${k} goes on for ${d.length / rate}s`);
  }
  for (const k of ["stream", "dust"] as const) { const d = loop(k, 48_000); assert.ok(d.every(Number.isFinite) && Math.abs(d[0] - d[d.length - 1]) < 0.08, `${k} has a join in it`); }
});
test("a little stone knocks higher than a big one", () => {
  const pitch = (n: number) => { let c = 0; for (let g = 0; g < 6; g += 1) { const d = foley("stone", 48_000, n); for (let i = 1; i < 1200; i += 1) if (d[i] > 0 !== d[i - 1] > 0) c += 1; } return c; };
  assert.ok(pitch(1) > pitch(0.5) && pitch(0.5) > pitch(0));
});
test("the scenes only ask for sounds there are", () => {
  const dir = join(process.cwd(), "src/scene");
  let n = 0;
  for (const f of ["habits.js", "tales.js", "play.js"]) for (const m of readFileSync(join(dir, f), "utf8").matchAll(/hear(?:\(|: )'(\w+)'/g)) { n += 1; assert.ok(kinds.includes(m[1] as Noise), `${f} wants a ${m[1]}`); }
  assert.ok(n > 120);
});
