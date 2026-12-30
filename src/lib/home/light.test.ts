import assert from "node:assert/strict";
import { test } from "node:test";
import atlas from "./atlas.json";
import { inside, lightOf } from "./light";
import { COUNTRIES, countryName, REGIONS } from "./places";
import { EMPTY_PROFILE, editProfile, readProfile, tidyPin, type Profile } from "./shape";
import shapes from "./shapes.json";
import { rollFor, shownLight } from "./world.server";

const from = (c: Partial<Profile>): Profile => ({ ...EMPTY_PROFILE, callName: "Moose", map: "on", country: "CA", region: "Alberta", show: ["region"], ...c });
const S = shapes as unknown as { c: Record<string, [number, number[][]]>; r: Record<string, Record<string, [number, number[][]]>> };
const ids = Array.from({ length: 400 }, (_, i) => `someone-${i}`);

test("without a pin it's a random spot in their state, all over it, and always the same one", () => {
  const all = ids.map((id) => lightOf(from({}), rollFor(id, from({})))!);
  // Alberta: 49 to 60 north, 110 to 120 west.
  assert.ok(all.every((l) => l.lat > 49 && l.lat < 60 && l.lon > -120 && l.lon < -110 && !l.pinned && l.where === "Alberta, Canada" && l.area === "Alberta"));
  const [lats, lons] = [all.map((l) => l.lat), all.map((l) => l.lon)];
  assert.ok(Math.max(...lats) - Math.min(...lats) > 8 && Math.max(...lons) - Math.min(...lons) > 7, "spread right across it");
  assert.ok(new Set(all.map((l) => `${l.lat},${l.lon}`)).size > 390);
  assert.deepEqual(lightOf(from({}), rollFor("someone-1", from({}))), all[1]);
  for (const [r, la0, la1, lo0, lo1] of [["Colorado", 37, 41, -109.06, -102.04], ["Wyoming", 41, 45, -111.06, -104.05], ["Texas", 25.8, 36.5, -106.7, -93.5], ["Florida", 24.5, 31.1, -87.7, -80]] as const)
    for (const id of ids) { const p = from({ country: "US", region: r }); const l = lightOf(p, rollFor(id, p))!; assert.ok(l.lat > la0 && l.lat < la1 && l.lon > lo0 && l.lon < lo1, `${r} ${l.lat} ${l.lon}`); }
});
test("nothing about where they really live gets into it", () => {
  // The town they gave, shown or not, never moves the light and is never named by it. Their page can still say it.
  for (const id of ids.slice(0, 50)) {
    const plain = lightOf(from({}), rollFor(id, from({})));
    for (const show of [["region"], ["region", "city"]] as Profile["show"][]) { const p = from({ city: "Jasper", show }); assert.deepEqual(lightOf(p, rollFor(id, p)), plain); }
  }
  // Somebody who keeps their state to themselves only shows a country, and the spot can be anywhere in it.
  const shy = from({ city: "Jasper", show: [] });
  const all = ids.map((id) => lightOf(shy, rollFor(id, shy))!);
  assert.ok(all.every((l) => l.where === "Canada" && l.area === "Canada"));
  assert.ok(all.filter((l) => l.lon > -110 || l.lon < -120).length > 200, "most of Canada isn't Alberta");
});
test("a pin is where they put it, to about a kilometre, and only while they want it", () => {
  assert.deepEqual(tidyPin({ lat: 52.873412, lon: -118.081234 }), { lat: 52.87, lon: -118.08 });
  assert.deepEqual(tidyPin({ lat: 10, lon: 190 }), { lat: 10, lon: -170 });
  for (const bad of [null, "52,-118", {}, { lat: "52", lon: -118 }, { lat: NaN, lon: 0 }, { lat: 89, lon: 0 }, { lat: 1, lon: Infinity }]) assert.equal(tidyPin(bad), null);
  const edit = (p: Profile, c: object) => { const r = editProfile(p, c); assert.ok(r.ok); return r.ok ? r.value : p; };
  const pinned = edit(from({}), { pin: { lat: 52.873412, lon: -118.081234 } });
  const l = lightOf(pinned, rollFor("x", pinned))!;
  assert.deepEqual([l.lat, l.lon, l.pinned, l.where], [52.87, -118.08, true, "Alberta, Canada"]);
  // The town's only named if they show it.
  assert.equal(lightOf({ ...pinned, city: "Jasper" }, [0, 0, 0])!.where, "Alberta, Canada");
  assert.equal(lightOf({ ...pinned, city: "Jasper", show: ["region", "city"] }, [0, 0, 0])!.where, "Jasper, Alberta, Canada");
  assert.deepEqual(readProfile(JSON.parse(JSON.stringify(pinned))).pin, { lat: 52.87, lon: -118.08 });
  assert.equal(readProfile({ ...EMPTY_PROFILE, pin: { lat: 1, lon: 1 } }).pin, null, "not on the map, no pin");
  // Off the map, taken out, or moved away: it's gone, not hidden.
  assert.equal(edit(pinned, { map: "off" }).pin, null);
  assert.equal(edit(edit(pinned, { map: "off" }), { map: "on" }).pin, null);
  assert.equal(edit(pinned, { pin: null }).pin, null);
  assert.equal(edit(pinned, { ...pinned, region: "Ontario" }).pin, null);
  assert.equal(edit(pinned, { ...pinned, country: "US", region: "Texas" }).pin, null);
  assert.deepEqual(edit(pinned, { ...pinned, callName: "Jess" }).pin, pinned.pin, "changing anything else leaves it be");
  assert.equal(shownLight({ id: "x", profile: { ...pinned, map: "off" } }), null);
});
test("every place anybody can pick has somewhere to be", () => {
  const known = (atlas as unknown as { c: Record<string, unknown> }).c;
  for (const c of COUNTRIES) for (const region of REGIONS[c] ?? [""]) {
    const p = from({ country: c, region });
    for (const roll of [[0, 0, 0], [0.999999, 0.999999, 0.999999], [0.5, 0.5, 0.5]] as [number, number, number][]) {
      const l = lightOf(p, roll);
      if (!known[c]) { assert.equal(l, null); continue; }
      assert.ok(l && Number.isFinite(l.lat) && Number.isFinite(l.lon) && Math.abs(l.lat) <= 80 && Math.abs(l.lon) <= 180, `${countryName(c)} ${region}`);
    }
  }
  // Always in one of the squares, at both ends of every row.
  for (const s of [...Object.values(S.c), ...Object.values(S.r).flatMap((r) => Object.values(r))]) for (let i = 0; i < 40; i += 1) {
    const [size, rows] = s;
    const { lat, lon } = inside(s, [i / 40, (i * 7 % 40) / 40, (i * 13 % 40) / 40]);
    assert.ok(rows.some((r) => lat >= r[0] * size - 0.006 && lat <= (r[0] + 1) * size + 0.006 && r.some((x, k) => k % 2 === 1 && lon >= x * size - 0.006 && lon <= (x + r[k + 1]) * size + 0.006)), `${lat},${lon}`);
  }
});
