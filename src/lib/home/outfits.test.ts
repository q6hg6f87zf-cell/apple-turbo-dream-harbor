import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join as path } from "node:path";
import { test } from "node:test";
import { crewOf, goneFor, play, readBag, START_BAG, statsOf, type Bag, type Facts } from "./bag";
import { item, owns, type Stats } from "./goods";
import { MOST_SUITS, ROAD, suited, SUITS, wornOf } from "./journey";
import { MANUAL } from "./manual";
import { dressFor, fitName, fitOf, MOST_FITS, readFits, wears, type Fit } from "./outfits";
import { readSettings, START_SETTINGS } from "./settings";
import { dress, EMPTY_KIT, EMPTY_LOOK, EMPTY_MINI, readLook, TINTS, type Mini } from "./shape";
import { perkBrief, TALES } from "./tales";
import { charmBrief, LENGTHS, packBrief, PACKS } from "./trips";

const ROOT = path(import.meta.dirname, "../../..");
const SOMEBODY: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "x" };
const T0 = Date.UTC(2026, 11, 30, 18);
const bag = (more: Partial<Bag> = {}) => readBag({ ...START_BAG, trips: 1, ...more });
const has = (...got: string[]): Stats => statsOf(bag({ got }), SOMEBODY);
const fit = (id: string, more: object = {}): Fit => ({ id, name: id, ...fitOf({ ...EMPTY_MINI, ...more } as Mini, EMPTY_KIT) });

test("an outfit keeps all of him, and half of one isn't kept at all", () => {
  const f = fit("north", { hat: "toque", paint: "#112233" });
  assert.deepEqual(Object.keys(f.mini).slice(0, 4), [...TINTS], "the same four colours as everywhere else");
  assert.deepEqual(readFits([f]), [f]);
  assert.deepEqual(readFits([{ ...f, mini: { ...f.mini, hat: "crown of thorns" } }, { ...f, mini: { ...f.mini, paint: "red" } }, { ...f, kit: {} }, { ...f, id: "" }, 7, null]), []);
  assert.deepEqual(readFits("nope"), []);
  assert.equal(readFits([f, f]).length, 1, "one of each");
  assert.equal(readFits(Array.from({ length: 30 }, (_, i) => fit(`f${i}`))).length, MOST_FITS);
  assert.equal(fitName("  LIVE \n night <b>  "), "LIVE night b");
  assert.equal(readFits([{ ...f, name: "x".repeat(90) }])[0].name.length, 20);
  assert.equal(readFits([{ ...f, name: "" }])[0].name, "Outfit");
  // Nothing rides along that doesn't belong: a built-up pack is worked out from their bag, not from an outfit.
  assert.ok(!("lv" in readFits([{ ...f, kit: { ...f.kit, lv: 5 } }])[0].kit));
});
test("they're private: kept with settings, and never on anybody's page", () => {
  const f = fit("north");
  assert.deepEqual(START_SETTINGS.fits, []);
  assert.deepEqual(readSettings({ fits: [f] }).fits, [f]);
  assert.deepEqual(readSettings({ ...readSettings({ fits: [f] }), lang: "fr" }).fits, [f], "changing something else leaves them alone");
  assert.ok(!("fits" in readLook({ ...EMPTY_LOOK, fits: [f] })));
});
test("putting one on goes through the same check as anything else", () => {
  const f = readFits([fit("rich", { hat: "crown", finish: "gold" })])[0];
  const on = dress(readLook({ ...EMPTY_LOOK, mini: { ...EMPTY_MINI, ...f.mini }, kit: f.kit }), has());
  assert.deepEqual([on.mini.hat, on.mini.finish], ["none", "candy"]);
  const mine = { ...EMPTY_MINI, hat: "toque" };
  assert.ok(wears(fit("a", { hat: "toque" }), mine, EMPTY_KIT) && !wears(fit("a"), mine, EMPTY_KIT) && !wears(fit("a", { hat: "toque" }), mine, { ...EMPTY_KIT, patch: "lake" }));
});
test("dressed for a place: only what's theirs, one to a slot, and nothing taken off that already suits", () => {
  const all = has("hat:toque", "wheel:snowtire", "top:snowflake", "aura:snow");
  const lake = dressFor("lake", EMPTY_MINI, all);
  assert.deepEqual(lake.added, ["hat:toque", "wheel:snowtire", "top:snowflake"]);
  assert.equal(suited("lake", wornOf(lake.mini)).length, MOST_SUITS);
  assert.equal(lake.mini.aura, "none", "three is as much as helps, so the rest is left alone");
  assert.deepEqual(dressFor("lake", lake.mini, all).added, [], "nothing left to do");
  const some = dressFor("lake", { ...EMPTY_MINI, aura: "snow", hat: "party" }, has("aura:snow", "hat:party", "wheel:snowtire"));
  assert.deepEqual([some.on, some.added, some.mini.hat], [["aura:snow"], ["wheel:snowtire"], "party"]);
  assert.deepEqual(dressFor("lake", EMPTY_MINI, has()), { mini: EMPTY_MINI, on: [], added: [] });
  // Everywhere there is, with everything there is and with nothing.
  for (const p of ROAD) for (const s of [{ ...has(), owner: true }, has()]) {
    const d = dressFor(p, EMPTY_MINI, s);
    assert.ok(d.added.length <= MOST_SUITS && d.added.every((x) => owns(x, s) && SUITS[p].includes(x)), p);
    assert.equal(new Set(d.added.map((x) => x.split(":")[0])).size, d.added.length, p);
    assert.equal(suited(p, wornOf(d.mini)).length >= Math.min(MOST_SUITS, d.added.length), true, p);
    assert.ok(d.added.every((x) => item(x)));
  }
});
test("the time on the button is the time he's gone", () => {
  for (const l of LENGTHS) for (const fuel of [{ at: 0, n: 0 }, { at: T0, n: 96 }]) {
    const b = bag({ been: { pines: 3 }, critters: { "snowshoe-hare": 1 }, fuel });
    const r = play(b, { do: "trip", to: "lake", pal: "snowshoe-hare", h: l.h, pack: "satchel" }, SOMEBODY, T0, 0.5);
    assert.ok(r.ok);
    assert.equal(r.bag.trip!.back - T0, goneFor(b, l.h, crewOf(b, "snowshoe-hare", "satchel", "lake"), T0));
  }
});
test("everything he can take says what it does in a few words", () => {
  for (const s of [...Object.keys(PACKS).map((k) => packBrief(k, 5)), ...ROAD.map((p) => charmBrief(p, 5)), ...Object.keys(TALES).map((c) => perkBrief(c, 2))]) assert.ok(s && s.length <= 20 && /\d/.test(s), s);
  assert.equal(packBrief("ranger"), "+15% dust");
  assert.equal(perkBrief("river-otter"), "+25% dust");
});
test("every page in his app has its own help, and Tyrone knows about outfits", () => {
  const src = readFileSync(path(ROOT, "src/app/Georgie.tsx"), "utf8") + readFileSync(path(ROOT, "src/app/Growing.tsx"), "utf8");
  const spots = [...new Set([...src.matchAll(/"(mini\.\w+)"/g)].map((m) => m[1]))];
  assert.deepEqual(spots.sort(), ["mini.cards", "mini.dress", "mini.habits", "mini.map", "mini.skills", "mini.trips"]);
  for (const s of spots) assert.ok(MANUAL.some((m) => m.id === s), s);
  const said = MANUAL.filter((m) => m.id.startsWith("mini.")).flatMap((m) => m.how).join(" ");
  assert.match(said, /Save this one/);
  assert.doesNotMatch(said, /\bAlbum\b|under Trips|tap Trips/, "nothing sends anybody to a page that's gone");
});
