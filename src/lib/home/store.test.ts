import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { DOORS, goesWith, stock, wayTo } from "./aisles";
import { GOODS, HOUSE_SLOTS, item, SLOT_NAME, type Item, type Slot } from "./goods";
import { knows, MANUAL } from "./manual";
import { WORN } from "./shop";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const shelves = DOORS.flatMap((d) => d.parts.flatMap((p) => p.slots));

test("every kind of thing there is has a place in the Store", () => {
  assert.deepEqual([...new Set(shelves)].sort(), Object.keys(SLOT_NAME).sort());
  // Each thing's behind exactly one round picture, and one door.
  const all = DOORS.flatMap((d) => d.parts.flatMap(stock)).map((g) => g.id);
  assert.equal(new Set(all).size, all.length, "nothing's on two shelves");
  assert.deepEqual([...all].sort(), GOODS.filter((g) => !g.need.free).map((g) => g.id).sort());
  assert.equal(new Set(DOORS.flatMap((d) => d.parts.map((p) => p.id))).size, DOORS.flatMap((d) => d.parts).length);
});
test("anything can be opened straight at, from anywhere", () => {
  for (const g of GOODS) { const w = wayTo(g.id)!; assert.ok(w.part.slots.includes(g.slot) && w.door.parts.includes(w.part), g.id); assert.equal(w.id, g.need.free ? "" : g.id); }
  assert.equal(wayTo("hat")?.door.id, "georgie");
  assert.equal(wayTo("furn")?.part.inn, true);
  assert.equal(wayTo("nonsense"), null);
});
test("everything on a shelf has its picture taken", () => {
  const pic = (g: Item) => (WORN.includes(g.slot) ? `store/${g.slot}-` : g.slot === "prop" ? "things/" : g.slot === "furn" || (HOUSE_SLOTS as readonly string[]).includes(g.slot) ? `house/${g.slot}-` : g.slot === "place" ? "far/s/" : g.slot === "border" ? "things/b-" : g.slot === "backdrop" ? "camp/w-" : "");
  for (const g of GOODS) { const at = pic(g); const k = g.id.split(":")[1]; if (at && k !== "none") assert.ok(existsSync(path.join(ROOT, `public/${at}${k}.webp`)), g.id); }
});
test("what goes with a piece of furniture is something else, and something they haven't got", () => {
  for (const g of GOODS.filter((x) => x.slot === "furn" && x.need.dust)) { const w = goesWith(g, (id) => id === "furn:plaidrug"); assert.ok(w.length >= 3, g.id); assert.ok(w.every((x) => x.id !== g.id && x.id !== "furn:plaidrug" && x.need.dust), g.id); assert.equal(new Set(w.map((x) => x.id)).size, w.length); }
  assert.deepEqual(goesWith(item("hat:wizard")!, () => false), []);
});
test("the Store never works out a price for itself", () => {
  for (const f of ["Store", "TryOn", "Widgets"]) assert.ok(!/OFF\b|\* ?0\.8|0\.2\b/.test(read(`src/app/${f}.tsx`)), f);
  assert.match(read("src/lib/home/bag.ts"), /const price = priceOf\(g, day, s, b\.picked\)/);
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
  const where: Partial<Record<Slot, string>> = { hat: read("src/scene/hats.js"), top: read("src/scene/tops.js"), back: read("src/scene/backs.js"), wheel: read("src/scene/wheels.js"), aura: read("src/scene/auras.js"), finish: part("FIN", "const LOOK"), prop: read("src/scene/things.js"), border: read("src/scene/plot.js"), pack: read("src/scene/packs.js") };
  for (const g of GOODS) { const s = where[g.slot]; const k = g.id.split(":")[1]; if (s && k !== "none") assert.ok(has(s, k), g.id); }
  for (const g of GOODS.filter((x) => x.slot === "prop")) assert.ok(existsSync(path.join(ROOT, `public/things/${g.id.slice(5)}.webp`)), g.id);
});
test("Tyrone knows the Store, and that helping Brent buys nothing", () => {
  assert.ok(MANUAL.some((m) => m.id === "store"));
  assert.match(knows("where do I buy a hat?"), /all of it's in the Store app[\s\S]*Party hat \(30 dust\)/);
  assert.match(knows("can I donate to Brent?"), /PayPal[\s\S]*never gets anybody dust/);
});
test("Tyrone can explain the window, the ribbon and trying things on", () => {
  const all = knows("what's in the store today, and can I save up for something?");
  for (const say of [/fifth off/, /one pick a day/, /ribbon/, /right where you've been looking/, /nothing ever leaves the Store/]) assert.match(all, say);
  assert.match(knows("how do I get the neon star?"), /Neon star \(finish chapter 3 of the journey\)/);
  assert.ok(!/undefined/.test(knows("how much does a hat cost for his house?")));
});
