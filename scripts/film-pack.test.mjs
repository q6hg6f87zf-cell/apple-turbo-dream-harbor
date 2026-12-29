import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { playbook } from "./film-pack.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("what Tyrone reads about video is what's in docs/film", () => {
  assert.deepEqual(JSON.parse(read("src/lib/home/film/playbook.json")), playbook(), "run: node scripts/film-pack.mjs");
});
test("the cast he can use is the cast on the site", () => {
  const made = createHash("sha256");
  for (const f of ["cast", "mini", "tyrone", "fx", "critters3d", "grow3d", "packs", "wheels", "auras", "sewing", "hats", "tops", "backs", "flowers"]) made.update(read(`src/scene/${f}.js`));
  assert.equal(read("public/film/cast.sum").trim(), made.digest("hex"), "src/scene changed: run node scripts/film-pack.mjs <path to esbuild>");
});
