import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { big, corner, inside, pinch, pull, shift, sizeOf, straighten, told, under, type Layer, type Pic, type Shape } from "../../app/collage";
import { findGifs, fits, GIF_NOTE, GIFS, gifLine, pullGif, readGif } from "./gifs";
import { klipy, readKlipy } from "./gifs.server";

const ROOT = join(import.meta.dirname, "../../..");
test("every GIF in the drawer is really there, moving and still", () => {
  assert.equal(new Set(GIFS.map((g) => g[0])).size, GIFS.length);
  for (const [id] of GIFS) for (const f of [`${id}.webp`, `${id}-0.webp`]) assert.ok(existsSync(join(ROOT, "public/gifs", f)), f);
  for (const [id] of GIFS) assert.match(GIF_NOTE, new RegExp(`\\b${id} \\(`));
});
test("finding one by what people type, in three languages", () => {
  assert.deepEqual(findGifs("good night"), ["goodnight"]);
  assert.ok(findGifs("BUENAS noches").includes("goodnight") && findGifs("félicit").includes("party") && findGifs("alce").includes("moose"));
  assert.deepEqual(findGifs("zebra"), []);
  assert.deepEqual(fits("hahaha"), ["haha"]);
  assert.ok(fits("Good night everybody!").includes("goodnight"));
  for (const quiet of ["", "a", "so I was at the mill today and", "the"]) assert.deepEqual(fits(quiet), [], quiet);
});
test("only our own pictures or KLIPY's ever get through", () => {
  assert.deepEqual(readGif({ own: "party", src: "x" }), { own: "party" });
  const far = { src: "https://static.klipy.com/ii/abc/x.webp", w: 220, h: 180, title: 'A <b>"cat"</b>' };
  assert.equal((readGif(far) as { title: string }).title, "A b cat /b");
  for (const bad of [null, "party", { own: "nope!" }, { ...far, src: "https://evil.com/klipy.com/x.gif" }, { ...far, src: "https://klipy.com.evil.com/x.gif" }, { ...far, src: "http://static.klipy.com/x.gif" }, { ...far, src: "https://static.klipy.com/x.gif?u=me" }, { ...far, w: 0 }, { ...far, h: "9" }]) assert.equal(readGif(bad), null, JSON.stringify(bad));
});
test("Tyrone's own GIFs come out of his words, whole or cut short", () => {
  assert.deepEqual(pullGif(`Attaboy.\n${gifLine("party")}`), { text: "Attaboy.", gif: { own: "party" } });
  assert.deepEqual(pullGif("::gif dragon::"), { text: "", gif: null });
  assert.deepEqual(pullGif("Night, partner. ::gif goodn"), { text: "Night, partner.", gif: null });
  assert.deepEqual(pullGif("Ratio is 3::4"), { text: "Ratio is 3::4", gif: null });
});
test("KLIPY's answer, whatever shape it's nested in", async () => {
  const size = (w: number, s: number, x: string) => ({ url: `https://static.klipy.com/ii/a/${w}.${x}`, width: w, height: w, size: s });
  const answer = { result: true, data: { data: [
    { id: 1, title: "Cat", type: "gif", file: { hd: { gif: size(498, 4e6, "gif"), webp: size(498, 9e5, "webp") }, sm: { gif: size(220, 3e5, "gif"), webp: size(220, 9e4, "webp"), jpg: size(220, 9e3, "jpg") } } },
    { type: "ad", content: "<div>" }, { id: 2, title: "Only a still", file: { sm: { jpg: size(200, 10, "jpg") } } }, { id: 3, title: "Elsewhere", file: { sm: { gif: { ...size(200, 10, "gif"), url: "https://evil.com/a.gif" } } } },
  ], has_next: true } };
  assert.deepEqual(readKlipy(answer), [{ src: "https://static.klipy.com/ii/a/220.webp", w: 220, h: 220, title: "Cat", light: "https://static.klipy.com/ii/a/220.webp", still: "https://static.klipy.com/ii/a/220.jpg" }]);
  // What the picker plays is never a big one, and none of that travels with the message.
  const heavy = { data: { data: [{ title: "Big", file: { hd: { gif: size(498, 4e6, "gif") }, md: { webp: size(330, 9e5, "webp"), jpg: { ...size(330, 2e4, "jpg"), url: "https://evil.com/a.jpg" } }, xs: { gif: size(90, 7e4, "gif"), webp: size(92, 3e4, "webp"), jpg: size(90, 4e3, "jpg") } } }] } };
  const [big] = readKlipy(heavy);
  assert.deepEqual(big, { src: "https://static.klipy.com/ii/a/330.webp", w: 330, h: 330, title: "Big", light: "https://static.klipy.com/ii/a/92.webp", still: "https://static.klipy.com/ii/a/90.jpg" });
  assert.deepEqual(readGif(big), { src: "https://static.klipy.com/ii/a/330.webp", w: 330, h: 330, title: "Big" });
  for (const junk of [null, {}, { data: [] }, { data: { data: "x" } }]) assert.deepEqual(readKlipy(junk), []);
  assert.deepEqual(await klipy("me", "cat", 1, "en", () => assert.fail("no key, no asking") as never), []);
  process.env.KLIPY_API_KEY = "k/1";
  let asked = "";
  const send = (async (u: string) => { asked = u; return new Response(JSON.stringify(answer)); }) as unknown as typeof fetch;
  assert.equal((await klipy("member-7", "gato", 2, "es", send)).length, 1);
  assert.match(asked, /\/k%2F1\/gifs\/search\?page=2&per_page=24&customer_id=[0-9a-f]{24}&rating=g&locale=es_MX&q=gato$/);
  assert.doesNotMatch(asked, /member-7/);
  assert.deepEqual(await klipy("me", "", 1, "en", (async () => { throw new Error("down"); }) as never), []);
  delete process.env.KLIPY_API_KEY;
});

const star: Shape = { id: 1, k: "shape", shape: "star", c: "#ffffff", x: 500, y: 600, s: 1, r: 0 };
const photo: Pic = { id: 2, k: "pic", src: "mine:1", w: 400, h: 200, look: "plain", x: 300, y: 300, s: 1, r: Math.PI / 2 };
test("the sketch pad: fingers find things, move them, turn them and size them", () => {
  const all: Layer[] = [star, { id: 9, k: "line", c: "#000000", w: 9, pts: [[300, 300]] }, photo];
  assert.equal(under(all, [500, 600])?.id, 1);
  assert.equal(under(all, [300, 480])?.id, 2, "it's on its side, so it's tall");
  assert.equal(under(all, [480, 300]), null, "and not wide");
  assert.deepEqual(inside(photo, [300, 400]).map((v) => Math.round(v) + 0), [100, 0]);
  const one = pinch(star, [[500, 600]], [[530, 560]]);
  assert.deepEqual([one.x, one.y, one.s, one.r], [530, 560, 1, 0]);
  const two = pinch(star, [[450, 600], [550, 600]], [[500, 500], [500, 700]]);
  assert.ok(Math.abs(two.s - 2) < 1e-9 && Math.abs(two.r - Math.PI / 2) < 1e-9 && two.x === 500 && two.y === 600);
  assert.equal(pinch(star, [[500, 600]], [[5000, -9000]]).y, 0, "nothing gets lost off the edge");
  const [cx, cy] = corner(photo);
  const same = pull(photo, [cx, cy]);
  assert.ok(Math.abs(same.s - 1) < 1e-9 && Math.abs(same.r - photo.r) < 1e-9, "taking hold of the corner doesn't make it jump");
  assert.equal(big(star, 0.0001) * 200, 40);
  assert.equal(big(star, 999) * 200, 2600);
  assert.deepEqual([straighten(0.05), straighten(0.2), straighten(Math.PI / 2 - 0.03)], [0, 0.2, Math.PI / 2]);
  assert.deepEqual(sizeOf({ ...photo, look: "round" }), [200, 200]);
});
test("in front, behind, and the words on it", () => {
  const all: Layer[] = [star, photo, { ...star, id: 3 }];
  const ids = (l: Layer[]) => l.map((x) => x.id).join("");
  assert.deepEqual([ids(shift(all, 1, "up")), ids(shift(all, 1, "top")), ids(shift(all, 3, "down")), ids(shift(all, 3, "bottom")), ids(shift(all, 1, "down")), ids(shift(all, 77, "up"))], ["213", "231", "132", "312", "123", "123"]);
  assert.equal(told({ all: [star, { ...star, id: 4, k: "words", text: "Moon\nSquad", font: "Bungee", c: "#ffffff", look: "plain" }], paper: "#ffffff" }), "Moon Squad");
});
