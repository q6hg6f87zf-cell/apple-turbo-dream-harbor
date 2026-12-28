import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

/**
 * One stylesheet, so one name can only mean one thing. The playground once said it was "ready" with a name the trips
 * screen already used for its own stage, picked up that stage's cover sheet, and swallowed every tap. This is what
 * would have caught it.
 */
const app = join(process.cwd(), "src/app");
const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** Names with a rule all of their own, so anything wearing one is changed by it. */
const alone = new Set<string>();
for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const s of m[1].split(",")) { const hit = /^\.([\w-]+)(?:::?[\w-]+)?$/.exec(s.trim()); if (hit) alone.add(hit[1]); }
type Use = { file: string; state: boolean };
const uses = new Map<string, Use[]>();
for (const file of readdirSync(app).filter((f) => f.endsWith(".tsx"))) {
  const src = readFileSync(join(app, file), "utf8");
  for (const m of src.matchAll(/className=(?:"([^"]+)"|\{((?:[^{}]|\{[^{}]*\})*)\})/g)) {
    const add = (name: string, state: boolean) => { if (/^[A-Za-z][\w-]*$/.test(name)) uses.set(name, [...(uses.get(name) ?? []), { file, state }]); };
    if (m[1]) { m[1].split(/\s+/).forEach((w) => add(w, false)); continue; }
    // A name that comes and goes: `done ? " x" : ""`.
    const states = [...m[2].matchAll(/[?:]\s*"([^"]*)"/g)].flatMap((x) => x[1].split(/\s+/)).filter(Boolean);
    states.forEach((w) => add(w, true));
    for (const q of m[2].matchAll(/`([^`$]*)/g)) q[1].split(/\s+/).filter((w) => w && !states.includes(w)).forEach((w) => add(w, false));
  }
}
/** Shared on purpose: a button's look, a small line of print and so on. Add to this only if both really should look alike. */
const SHARED = new Set(["b", "fine", "tiny", "wide-b", "gap2", "wheelc", "patch", "link", "soft"]);

test("a name that comes and goes on one screen isn't the name of something on another", () => {
  const bad: string[] = [];
  for (const [name, all] of uses) {
    if (!alone.has(name) || SHARED.has(name)) continue;
    const comes = new Set(all.filter((u) => u.state).map((u) => u.file));
    const other = all.filter((u) => !u.state && !comes.has(u.file)).map((u) => u.file);
    if (comes.size && other.length) bad.push(`.${name}: switched on and off in ${[...comes].join(", ")}, but it's something else in ${[...new Set(other)].join(", ")}`);
  }
  assert.deepEqual(bad, []);
});
/** Laid out in two places on purpose, one adding to the other. */
const TWICE = new Set([".quiet summary", ".easel .add", ".games", ".bring", ".pals button", ".shutfor i", ".plusmenu", ".colours .ownhue", ".mix input"]);
test("nothing's laid out twice, or one screen's list turns up on another in the wrong shape", () => {
  // The socials on somebody's page once shared a name with what a trip brings home, and got its little middle-aligned squares.
  const flat = css.replace(/@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, (m) => m.replace(/[^\n]/g, " "));
  const seen = new Map<string, number>();
  const bad: string[] = [];
  let line = 1;
  for (const row of flat.split("\n")) {
    for (const m of row.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/(^|;)\s*(display|position|grid-template-columns)\s*:/.test(m[2])) continue;
      for (const s of m[1].split(/,(?![^(]*\))/).map((x) => x.trim())) { if (!s.startsWith(".") || TWICE.has(s)) continue; const was = seen.get(s); if (was && was !== line) bad.push(`${s}: line ${was} and line ${line}`); seen.set(s, line); }
    }
    line += 1;
  }
  assert.deepEqual(bad, []);
});
test("a face with something sat on it still fits where the face went", () => {
  // Face() wraps the picture in a span then, so "the picture straight inside" stops matching and it comes out at full size.
  for (const [, at] of css.matchAll(/([^{},]+)>\.mug\{width:100%/g)) if (!at.includes("perched")) assert.ok(css.includes(`${at.trim().replace(/^\.tiles\.two /, "")},`) || css.includes(`${at.trim().replace(/^\.tiles\.two /, "")})>.perched`), `${at}>.perched has no size`);
  assert.match(css, /:where\(\.mug\)\{width:48px;height:48px\}/);
});
test("nothing that catches taps in the playground sits over it", () => {
  const src = readFileSync(join(app, "Playground.tsx"), "utf8");
  const name = /`ground\$\{state === "ready" \? " ([\w-]+)"/.exec(src)?.[1];
  assert.ok(name, "the playground still says when it's ready");
  assert.equal(alone.has(name), false, `.${name} has a rule of its own`);
  assert.equal(css.includes(`.${name}:after`) || css.includes(`.${name}::after`), false);
});

test("saved to a Home Screen, the page is as tall as the screen, so an iPhone leaves no strip along the bottom", () => {
  assert.match(css, /@media \(display-mode:standalone\)[^{]*\{html,body\{min-height:min\(100lvh,calc\(100% \+ env\(safe-area-inset-top,0px\)\)\)\}\}/);
});
