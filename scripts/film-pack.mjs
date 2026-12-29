// Packs what Tyrone reads and uses for videos. Run it after changing docs/film or src/scene/cast.js:
//   node scripts/film-pack.mjs [path to esbuild]
// 1. docs/film/*.md  ->  src/lib/home/film/playbook.json
// 2. src/scene/cast.js  ->  public/film/cast.js, one file the sealed room can be handed (only when esbuild is given)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
export function playbook() {
  const dir = join(root, "docs/film/skills");
  const skills = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".md")).sort().map((f) => [f.slice(0, -3), readFileSync(join(dir, f), "utf8").trim()]));
  return { film: readFileSync(join(root, "docs/film/film.md"), "utf8").trim(), skills };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(root, "src/lib/home/film/playbook.json"), `${JSON.stringify(playbook(), null, 1)}\n`);
  if (process.argv[2]) {
    const { createRequire } = await import("node:module");
    const es = createRequire(import.meta.url)(process.argv[2]);
    await es.build({ entryPoints: [join(root, "src/scene/cast.js")], bundle: true, minify: true, format: "iife", target: "es2022", outfile: join(root, "public/film/cast.js"), legalComments: "none", define: { "import.meta.env.DEV": "false" } });
    const { createHash } = await import("node:crypto");
    const sum = createHash("sha256");
    for (const f of ["cast", "mini", "tyrone", "fx", "critters3d", "grow3d", "packs", "wheels", "auras", "sewing", "hats", "tops", "backs", "flowers"]) sum.update(readFileSync(join(root, `src/scene/${f}.js`), "utf8"));
    writeFileSync(join(root, "public/film/cast.sum"), `${sum.digest("hex")}\n`);
  }
}
