// check:db-import-cycles — no file of the data layer imports another one in a circle.
//
// lib/db.js is the one import path for the app; its code lives in lib/db-<domain>.js. Nine of those files used to
// import each other in a ring (logs needed contributions, which needed logs; a photo helper lived in moderation,
// which needed photos…). A ring works until one file reads an import while it is still loading: the value is not
// there yet and the screen is blank, which is the fault that took the live site down on 2026-10-23 in another
// pair of files. With no ring, each file can be read, loaded and tested on its own, top to bottom.
//
// What fails: any cycle among lib/db.js and lib/db-*.js through `import … from` or `export … from` (a lazy
// `import()` inside a function is not one: it runs after loading). That includes a domain file importing
// "./db.js", which re-exports every domain file and so always closes a ring.
// The fix is never a lazy import: move the shared helper to the file it belongs in (lib/db-shared.js for what
// several domains use, or the plain module the helper is about, as placeSpellings went to lib/search.js).
//
// `--self-test` plants a ring in memory and expects it to be found.
import fs from "fs";
import path from "path";
import { blankComments } from "./lib/blank-comments.mjs";

const DIR = "lib";
const isDb = (name) => /^db(-[a-z-]+)?\.js$/.test(name);
const IMPORT = /\b(?:import|export)\b[^;'"`]*?\bfrom\s*["']\.\/(db(?:-[a-z-]+)?)(?:\.js)?["']/g;

/** @param {Record<string,string>} sources file name -> source text @returns {Record<string,string[]>} */
function graphOf(sources) {
  /** @type {Record<string,string[]>} */
  const g = {};
  for (const [name, src] of Object.entries(sources)) {
    g[name] = [...new Set([...blankComments(src).matchAll(IMPORT)].map((m) => m[1] + ".js"))];
  }
  return g;
}

/** Every group of files that can reach each other (Tarjan). @param {Record<string,string[]>} g @returns {string[][]} */
function rings(g) {
  let n = 0;
  /** @type {string[]} */ const stack = [];
  /** @type {Record<string,number>} */ const index = {};
  /** @type {Record<string,number>} */ const low = {};
  /** @type {Record<string,boolean>} */ const onStack = {};
  /** @type {string[][]} */ const out = [];
  /** @param {string} v */
  const visit = (v) => {
    index[v] = low[v] = n++; stack.push(v); onStack[v] = true;
    for (const w of g[v] || []) {
      if (!(w in g)) continue;
      if (index[w] === undefined) { visit(w); low[v] = Math.min(low[v], low[w]); }
      else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
    }
    if (low[v] !== index[v]) return;
    const ring = [];
    for (;;) { const w = /** @type {string} */ (stack.pop()); onStack[w] = false; ring.push(w); if (w === v) break; }
    if (ring.length > 1 || (g[v] || []).includes(v)) out.push(ring.sort());
  };
  for (const v of Object.keys(g)) if (index[v] === undefined) visit(v);
  return out;
}

if (process.argv.includes("--self-test")) {
  const clean = { "db.js": 'export { a } from "./db-a.js";', "db-a.js": 'import { s } from "./db-shared.js"; // import { x } from "./db.js"', "db-shared.js": "export const s = 1;" };
  const cases = [
    ["a clean layer", clean, 0],
    ["two files importing each other", { ...clean, "db-shared.js": 'import { a } from "./db-a.js";' }, 1],
    ["a domain file importing the barrel", { ...clean, "db-a.js": 'import { s } from "./db.js";' }, 1],
    ["a ring closed by a multi-line re-export", { ...clean, "db-shared.js": 'export {\n  a,\n} from "./db-a";' }, 1],
    ["a lazy import inside a function", { ...clean, "db-shared.js": 'export const s = () => import("./db-a.js");' }, 0],
  ];
  let wrong = 0;
  for (const [what, sources, want] of cases) {
    const got = rings(graphOf(/** @type {Record<string,string>} */ (sources))).length;
    if (got !== want) { wrong++; console.error("SELF-TEST FAIL: " + what + ": found " + got + " ring(s), expected " + want); }
  }
  if (wrong) process.exit(1);
  console.log("db-import-cycles self-test OK: " + cases.length + " cases");
  process.exit(0);
}

/** @type {Record<string,string>} */
const sources = {};
for (const name of fs.readdirSync(DIR)) if (isDb(name)) sources[name] = fs.readFileSync(path.join(DIR, name), "utf8");
const names = Object.keys(sources);
if (names.length < 15 || !sources["db.js"]) { console.error("FAIL: read only " + names.length + " data-layer files (lib/db.js " + (sources["db.js"] ? "found" : "missing") + "): the walk is broken, so this proved nothing"); process.exit(1); }
const g = graphOf(sources);
const edges = Object.values(g).reduce((s, v) => s + v.length, 0);
if (g["db.js"].length < 15) { console.error("FAIL: lib/db.js re-exports from only " + g["db.js"].length + " files: the import pattern no longer matches, so this proved nothing"); process.exit(1); }

const found = rings(g);
for (const ring of found) {
  console.error("FAIL: these data-layer files import each other in a circle: " + ring.join(", "));
  for (const a of ring) for (const b of g[a]) if (ring.includes(b)) console.error("    lib/" + a + " imports lib/" + b);
  console.error("  Move the shared helper to the file it belongs in (lib/db-shared.js, or the plain module it is about). Do not import \"./db.js\" inside lib/db-*.js.");
}
if (found.length) process.exit(1);
console.log("db-import-cycles OK: " + names.length + " files, " + edges + " imports between them, no circle");
