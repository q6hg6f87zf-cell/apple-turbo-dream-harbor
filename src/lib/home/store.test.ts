import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { GOODS, SLOT_NAME, type Slot } from "./goods";
import { knows, MANUAL } from "./manual";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const store = read("src/app/Store.tsx");
const shelves = [...store.slice(store.indexOf("export const SHELVES"), store.indexOf("export const shelfOf")).matchAll(/slots: \[([^\]]+)\]/g)].flatMap((m) => [...m[1].matchAll(/"(\w+)"/g)].map((q) => q[1]));

test("every kind of thing there is has a place in the Store, once", () => {
  assert.deepEqual([...shelves].sort(), Object.keys(SLOT_NAME).sort());
  for (const g of GOODS) assert.ok(shelves.includes(g.slot), g.id);
});
test("nothing's sold anywhere but the Store, and other screens only show what's owned", () => {
  for (const f of ["Workshop", "Flair", "Studio", "Playground", "Wall"]) {
    const s = read(`src/app/${f}.tsx`);
    assert.ok(!/do: "buy"|<Price|"locked"|need\.dust/.test(s), f);
    assert.ok(/<More /.test(s), `${f} has no way to the Store`);
  }
  assert.match(read("src/app/Club.tsx"), /do: "egg"/, "Moon Club still has eggs");
});
test("everything that's an object can be shown by itself", () => {
  const mini = read("src/scene/mini.js");
  const part = (n: string, end: string) => mini.slice(mini.indexOf(`const ${n} = {`), mini.indexOf(end, mini.indexOf(`const ${n} = {`)));
  const has = (s: string, k: string) => new RegExp(`(^|[{,\\s])${k}(\\(|:)`).test(s);
  const where: Partial<Record<Slot, string>> = { hat: part("HATS", "const TOPS"), top: part("TOPS", "let mothArt"), back: part("BACKS", "/** What he rolls on"), wheel: read("src/scene/wheels.js"), aura: read("src/scene/auras.js"), finish: part("FIN", "const LOOK"), prop: read("src/scene/things.js"), border: read("src/scene/plot.js"), pack: read("src/scene/packs.js") };
  for (const g of GOODS) { const s = where[g.slot]; const k = g.id.split(":")[1]; if (s && k !== "none") assert.ok(has(s, k), g.id); }
  for (const g of GOODS.filter((x) => x.slot === "prop")) assert.ok(existsSync(path.join(ROOT, `public/things/${g.id.slice(5)}.webp`)), g.id);
});
test("Tyrone knows the Store, and that helping Brent buys nothing", () => {
  assert.ok(MANUAL.some((m) => m.id === "store"));
  assert.match(knows("where do I buy a hat?"), /all of it's in the Store app[\s\S]*Party hat \(30 dust\)/);
  assert.match(knows("can I donate to Brent?"), /PayPal[\s\S]*never gets anybody dust/);
});
