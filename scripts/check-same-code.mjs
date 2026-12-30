// check:same-code — is each function that moved out of a big file the SAME code in its new one?
//
//   git show origin/main:ClimbMatch.jsx > /tmp/old.jsx
//   npm run check:same-code -- /tmp/old.jsx lib/useCrewDays.js meAgreeDates,meRankDate
//
// Code that leaves App is reformatted from one dense line to one statement per line, so a text diff shows everything
// as changed. This compares the PARSED code with formatting, comments, `const`/`var` and the braces round a single
// statement ignored. "same" means same; anything else prints where the two part.
//
// WHAT IT CANNOT SEE: whether the new file is handed the right values, or a name it needs is missing (check:refs), or
// is called too early in App (measure:app-seams --where). Not in the build: it needs the old file.
import fs from "node:fs";
import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
const traverse = _traverse.default || _traverse;

const [oldFile, newFile, names] = process.argv.slice(2);
if (!names) { console.error("usage: check-same-code.mjs <old file> <new file> name[,name]"); process.exit(2); }
const want = names.split(",");
const SKIP = new Set(["start", "end", "loc", "extra", "leadingComments", "trailingComments", "innerComments", "range"]);

function norm(n) {
  if (Array.isArray(n)) return n.map(norm);
  if (!n || typeof n !== "object") return n;
  if (n.type === "VariableDeclaration") return { type: n.type, declarations: norm(n.declarations) };
  if (n.type === "BlockStatement" && n.body.length === 1 && n.body[0].type !== "VariableDeclaration") return norm(n.body[0]);
  return Object.fromEntries(Object.keys(n).filter((k) => !SKIP.has(k)).map((k) => [k, norm(n[k])]));
}

function read(file) {
  const found = {};
  traverse(parse(fs.readFileSync(file, "utf8"), { sourceType: "module", plugins: ["jsx", "typescript"] }), {
    VariableDeclarator(p) {
      const n = p.node.id.name;
      if (want.includes(n) && !(n in found)) found[n] = JSON.stringify(norm(p.node.init));
    },
  });
  return found;
}

const was = read(oldFile), is = read(newFile);
let bad = 0;
for (const n of want) {
  if (was[n] !== undefined && was[n] === is[n]) { console.log("  same     " + n); continue; }
  bad++;
  if (was[n] === undefined || is[n] === undefined) { console.log("  MISSING  " + n + " is not declared in " + (was[n] === undefined ? oldFile : newFile)); continue; }
  let i = 0;
  while (was[n][i] === is[n][i]) i++;
  console.log("  DIFFERS  " + n + "\n    was: …" + was[n].slice(Math.max(0, i - 60), i + 80) + "\n    is:  …" + is[n].slice(Math.max(0, i - 60), i + 80));
}
console.log(bad ? "check:same-code — " + bad + " of " + want.length + " not the same." : "check:same-code: ok — all " + want.length + " are the same code.");
process.exit(bad ? 1 : 0);
