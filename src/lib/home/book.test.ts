import assert from "node:assert/strict";
import { test } from "node:test";
import { amend, amendAll, leavesOf, linesOf, readEdits, sameLine, type Edit, type Line, type Side, type Tab } from "./book";
import { BLANK_MEMORY, openHalf, readMemo, writeMemo } from "./docs";

const at = (side: Side, tab: Tab, text: string): Line => ({ side, tab, text });
const page = "# My memory\n\n## The basics\n- Goes by Jess\n- Birthday is March 9 (just us)\n\n## Likes and dislikes\n- Loves saskatoon jam\n- Can't stand raisins\n- Prefers dogs (just us)\n\n## Squad lore\n- Won the snowball war\n\n## Campfire notes\n- Has a cat called Toast\n- Marked by hand (just us)\n\n## Just between us\n- Job interview on March 4\n";

test("every line is on one side or the other, once", () => {
  const l = linesOf(page);
  assert.equal(l.length, 9);
  assert.deepEqual(l.filter((x) => x.side === "quiet"), [at("quiet", "basics", "Birthday is March 9"), at("quiet", "likes", "Prefers dogs"), at("quiet", "notes", "Job interview on March 4"), at("quiet", "notes", "Marked by hand")]);
  // What the campfire side shows is what the campfire gets, and nothing else.
  for (const x of l) assert.equal(openHalf(page).includes(x.text), x.side === "open", x.text);
});
test("a line changes where it stands, and moving it across is all it takes to change who may hear it", () => {
  const change = amend(page, { was: at("open", "likes", "Loves saskatoon jam"), now: at("open", "likes", "Loves plum jam") });
  assert.ok(change.md.includes("dislikes\n- Loves plum jam\n- Can't stand raisins\n"));
  const hide = amend(page, { was: at("open", "likes", "Loves saskatoon jam"), now: at("quiet", "likes", "Loves saskatoon jam") });
  assert.ok(hide.md.includes("- Loves saskatoon jam (just us)\n") && !openHalf(hide.md).includes("saskatoon"));
  const note = amend(page, { was: at("open", "notes", "Has a cat called Toast"), now: at("quiet", "notes", "Has a cat called Toast") });
  assert.ok(readMemo(note.md).us.some((x) => x.text === "Has a cat called Toast") && !openHalf(note.md).includes("Toast"));
  const show = amend(page, { was: at("quiet", "notes", "Marked by hand"), now: at("open", "notes", "Marked by hand") });
  assert.ok(openHalf(show.md).includes("Marked by hand"));
});
test("undo puts the page back exactly, whatever was done", () => {
  const clean = writeMemo(readMemo(page));
  const did: Edit[] = [
    { was: at("open", "likes", "Loves saskatoon jam") },
    { was: at("open", "likes", "Can't stand raisins"), now: at("open", "likes", "Can't stand prunes") },
    { was: at("open", "likes", "Loves saskatoon jam"), now: at("quiet", "likes", "Loves saskatoon jam") },
    { was: at("open", "likes", "Loves saskatoon jam"), now: at("quiet", "notes", "Loves saskatoon jam") },
    { was: at("quiet", "notes", "Job interview on March 4"), now: at("open", "lore", "Got the job") },
    { now: at("quiet", "lore", "Something new") },
  ];
  for (const e of did) { const r = amend(clean, e); assert.notEqual(r.md, clean); assert.equal(amend(r.md, r.back!).md, clean, JSON.stringify(e)); }
});
test("nothing private gets out by accident", () => {
  // Ending a line with "(just us)" means it, whichever side it was written on.
  const r = amend(page, { now: at("open", "lore", "Fell in the lake (just us)") });
  assert.deepEqual(r.now, at("quiet", "lore", "Fell in the lake"));
  assert.ok(!openHalf(r.md).includes("lake"));
  // Everything done to one line leaves who may hear the others alone.
  const before = linesOf(page).filter((l) => l.side === "quiet");
  const after = linesOf(amendAll(page, [{ was: at("open", "likes", "Can't stand raisins") }, { now: at("open", "notes", "New") }, { was: at("open", "lore", "Won the snowball war"), now: at("open", "likes", "Snowballs") }]));
  assert.ok(before.every((l) => after.some((x) => sameLine(l, x))));
});
test("what comes from joining is changed under You, and can't be written by hand", () => {
  assert.equal(amend(page, { was: at("open", "basics", "Goes by Jess") }).md, page);
  assert.equal(amend(page, { was: at("open", "basics", "Goes by Jess"), now: at("open", "basics", "Goes by Moose") }).md, page);
  // It'd be swept away the next time their page changes, so it goes under notes instead.
  assert.equal(amend(page, { now: at("open", "basics", "Lives in a tent all summer") }).now!.tab, "notes");
  assert.equal(amend(page, { now: at("open", "basics", "Left-handed") }).now!.tab, "basics");
});
test("a line Tyrone changed first isn't lost, and the same thing isn't written twice", () => {
  const gone = amend(page, { was: at("open", "lore", "Never there") });
  assert.equal(gone.md, page);
  assert.ok(amend(page, { was: at("open", "lore", "Never there"), now: at("open", "lore", "Changed anyway") }).md.includes("- Changed anyway\n"));
  assert.equal(amend(page, { now: at("open", "lore", "Won the snowball war") }).md, page);
  assert.equal(amend(page, { now: at("open", "lore", "   ") }).md, page);
});
test("pages: as many as it takes, one for every heading, and never a line cut in half", () => {
  const empty = leavesOf(linesOf(BLANK_MEMORY), () => 45, 300);
  assert.equal(empty.length, 8);
  assert.ok(empty.every((p) => p.of === 1 && !p.lines.length));
  const lines = Array.from({ length: 23 }, (_, i) => at("open", "likes", `Line ${i}`));
  const tall = (l: Line) => (l.text.endsWith("7") ? 400 : 45); // One that's longer than a page gets a page.
  const pages = leavesOf(lines, tall, 300).filter((p) => p.tab === "likes" && p.side === "open");
  assert.deepEqual(pages.flatMap((p) => p.lines), lines);
  assert.ok(pages.every((p, i) => p.n === i + 1 && p.of === pages.length && (p.lines.length === 1 || p.lines.reduce((n, l) => n + tall(l), 0) <= 300)));
});
test("only edits get in", () => {
  assert.deepEqual(readEdits([{ now: at("open", "likes", "Tea") }]), [{ was: undefined, now: at("open", "likes", "Tea"), at: undefined }]);
  for (const bad of [null, "x", [], [{}], [{ now: { side: "open", tab: "nope", text: "x" } }], [{ now: { side: "both", tab: "likes", text: "x" } }], [{ now: at("open", "likes", "x"), was: 4 }], [{ now: { side: "open", tab: "likes", text: "x".repeat(3000) } }], Array(61).fill({ now: at("open", "likes", "x") })]) assert.equal(readEdits(bad), null);
  assert.equal(readEdits([{ now: at("open", "likes", "Tea"), at: -1 }])![0].at, undefined);
});
