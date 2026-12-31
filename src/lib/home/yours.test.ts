import assert from "node:assert/strict";
import { test } from "node:test";
import { play, readBag, START_BAG, type Facts } from "./bag";
import { CRITTERS } from "./goods";
import { MOST_GIVEN, namesOf, readGiven } from "./growth";
import { freshBig, type Tally } from "./marks";
import { understand } from "./play";
import { MOST_PINS, readPins } from "./settings";

const F: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "jess" };
const NOW = Date.parse("2026-12-31T20:00:00Z");
const [one, two] = CRITTERS.map((c) => c.id);

test("naming a critter: only ones they've found, one tidy line, no links, and back again", () => {
  const bag = readBag({ ...START_BAG, critters: { [one]: 1 } });
  const named = play(bag, { do: "name", critter: one, name: "  Biscuit \n the\u202e 2nd " }, F, NOW, () => 0.5);
  assert.ok(named.ok);
  assert.equal(named.bag.named[one], "Biscuit the 2nd");
  assert.equal(readBag(JSON.parse(JSON.stringify(named.bag))).named[one], "Biscuit the 2nd", "it's still there next time");
  assert.equal(play(bag, { do: "name", critter: two, name: "Bo" }, F, NOW, () => 0.5).ok, false);
  assert.equal(play(bag, { do: "name", critter: one, name: "visit evil.com" }, F, NOW, () => 0.5).ok, false);
  const back = play(named.bag, { do: "name", critter: one, name: "" }, F, NOW, () => 0.5);
  assert.ok(back.ok && !(one in back.bag.named));
  assert.equal([...readGiven("a".repeat(50))].length, MOST_GIVEN);
  assert.equal(readGiven("..."), "");
  assert.deepEqual(namesOf({ [one]: "Bo", [two]: "Al" }, [two]), { [two]: "Al" }, "a visitor gets the ones that are out, and no others");
});

test("Georgie knows them by name, as a whole word", () => {
  const names = [{ id: one, kind: "meet" as const, name: "Bo", own: true }];
  assert.match(JSON.stringify(understand("go and see bo", names)), new RegExp(`"${one}"`));
  assert.doesNotMatch(JSON.stringify(understand("what's all that about", names)), new RegExp(`"${one}"`));
});

test("pinned chats: updates to start with, nothing odd, and nine at most", () => {
  assert.deepEqual(readPins(undefined), ["news"]);
  assert.deepEqual(readPins([]), [], "taking it down sticks");
  assert.deepEqual(readPins(["@maple_jo", "@maple_jo", "javascript:1", "g:12", 4]), ["@maple_jo", "g:12"]);
  assert.equal(readPins(Array.from({ length: 30 }, (_, n) => `@some_${n}`)).length, MOST_PINS);
});

test("a big reaction is shown once: the newest, and never on something that's gone", () => {
  const m = (at: number): Tally => ({ heart: [1, false, 1, 1, at] });
  assert.deepEqual(freshBig([{ id: 1, marks: m(50) }, { id: 2, marks: m(90) }, { id: 3, gone: true, marks: m(99) }], 10), { id: 2, k: "heart", at: 90 });
  assert.equal(freshBig([{ id: 2, marks: m(90) }], 90), null);
});
