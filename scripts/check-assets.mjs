/**
 * Verifies every asset path referenced in src/ exists in public/, case-exact.
 *
 * Neither `next build` nor tsc looks at `public/` — an asset path is just a
 * string. Windows resolves `Zoomer.JPG` and `zoomer.jpg` to the same file and
 * Vercel's Linux servers do not, so a typo in a sprite path passes every local
 * check and 404s in production, silently, as a bird with no face.
 *
 * Run: node scripts/check-assets.mjs
 */

import fs from "fs";
import path from "path";

const SRC = "src";
const PUBLIC = "public";
const REF = /["'`](\/(?:assets|audio)\/[^"'`]+)["'`]/g;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

// Real on-disk casing, so a case-only mismatch can't pass on Windows
const onDisk = new Set(
  walk(PUBLIC).map((f) => "/" + path.relative(PUBLIC, f).split(path.sep).join("/"))
);

const problems = [];
const seen = new Set();

for (const file of walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f))) {
  const text = fs.readFileSync(file, "utf8");
  for (const [, ref] of text.matchAll(REF)) {
    seen.add(ref);
    if (!onDisk.has(ref)) {
      const ci = [...onDisk].find((p) => p.toLowerCase() === ref.toLowerCase());
      problems.push(
        `${file}: ${ref} ${ci ? `— wrong case, on disk as ${ci}` : "— no such file in public/"}`
      );
    }
  }
}

const unused = [...onDisk].filter((p) => !seen.has(p));

if (problems.length) {
  console.error("Broken asset references:\n" + problems.map((p) => "  " + p).join("\n"));
}
if (unused.length) {
  // Not a failure: a file can be referenced from a saved Set or added ahead of
  // the code that will use it.
  console.warn("\nIn public/ but never referenced in src/:\n" + unused.map((p) => "  " + p).join("\n"));
}
if (!problems.length) {
  console.log(`${seen.size} asset references checked, all resolve.`);
}
process.exit(problems.length ? 1 : 0);
