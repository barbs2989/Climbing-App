#!/usr/bin/env node
// check:no-sample-content — nobody is shown a made-up climber, crew, group, message or log.
//
// The app once shipped example people and activity behind a switch. The owner had them removed on 2026-11-26
// ("Only keep database stuff now") and their code was deleted on 2026-12-24. Two things went wrong while they
// existed: a guest or a real account saw somebody else's demo data, and a real climber's id (a uuid) was looked up
// in the example list, so a real crewmate drew as "Climber" or vanished (#569, #680, #734, #756, #778, #826).
// Neither can happen while there is no example list. This holds that:
//   1. the names of the removed lists, their switch and their lookup do not come back into app code, and no app
//      file imports the test-only people in scripts/lib/seed-climbers.mjs;
//   2. no useState in App starts POPULATED: a guest never signs in, so the sign-in reset would never clear it;
//   3. the built-in climbs exist only in the no-database developer mode (`!USE_DB?…`).
// Read from the syntax tree, so a comment about the past is not a finding.
//
//   node scripts/check-no-sample-content.mjs
//
// Every run first puts each rule through a case that must fail, so a rule that stopped working is reported.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
const traverse = _traverse.default || _traverse;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GONE = new Set(["DEMO_FILLERS", "CLIMBERS", "SEED_CLIMBERS", "SEED_ME", "FILLER_CLIMBERS", "ALL_CLIMBERS", "OPEN_CREWS", "seedRoutesOn", "cById"]);
const GONE_FROM_CORE = new Set(["GROUPS", "COMMENTS"]); // ordinary words elsewhere: a screen's own GROUPS is its headings
const DEV_ONLY = ["ROUTES", "ROUTE_EXTRAS"];
// State that starts with content on purpose, and why it is nobody's sample data.
const STARTS_FULL = {
  filters: "the route search's default filters",
  profile: "the profile editor's draft, copied from ME, which is blank until a climber signs in",
  userLists: "the one built-in list, My Objectives, holding the climber's own objectives",
};

const tree = (src, f) => parse(src, { sourceType: "module", plugins: ["jsx", ...(/\.tsx?$/.test(f) ? ["typescript"] : [])] });

// Literal content anywhere in an initial value, outside a function that only runs later.
function holdsContent(node) {
  if (!node || typeof node !== "object") return false;
  if (Array.isArray(node)) return node.some(holdsContent);
  if (node.type === "ArrayExpression" && node.elements.length) return true;
  if (node.type === "ObjectExpression" && node.properties.length) return true;
  if (node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression") return holdsContent(node.body.type === "BlockStatement" ? node.body.body.filter((s) => s.type === "ReturnStatement") : node.body);
  if (node.type === "CallExpression") return holdsContent(node.callee.type === "MemberExpression" ? node.callee.object : null);
  return ["left", "right", "consequent", "alternate", "argument", "expression"].some((k) => node[k] && holdsContent(node[k]));
}

function scan(files) {
  const problems = [], full = new Set(), devOnly = new Set();
  let states = 0;
  for (const [f, src] of files) {
    const ast = tree(src, f), core = f === "ClimbMatchCore.jsx";
    traverse(ast, {
      Identifier(p) {
        const n = p.node;
        if (p.key === "property" && !p.parent.computed) return;
        if (p.key === "key" && !p.parent.computed && !p.parent.shorthand) return;
        if (GONE.has(n.name) || (core && GONE_FROM_CORE.has(n.name))) problems.push(`${f}:${n.loc.start.line} uses \`${n.name}\`, one of the removed sample lists. Read real rows (crewMemberById, a profiles query) instead.`);
      },
      ImportDeclaration(p) {
        if (/seed-climbers/.test(p.node.source.value)) problems.push(`${f}:${p.node.loc.start.line} imports the test-only people in seed-climbers.mjs. They must never reach the app.`);
      },
      VariableDeclarator(p) {
        const { id, init } = p.node;
        if (core && id.type === "Identifier" && DEV_ONLY.includes(id.name) && p.scope.path.isProgram()) {
          const gated = init.type === "ConditionalExpression" && src.slice(init.test.start, init.test.end) === "!USE_DB" && !holdsContent(init.alternate);
          devOnly.add(id.name);
          if (!gated) problems.push(`${f}:${id.loc.start.line} \`${id.name}\` must be \`!USE_DB?…:empty\`: it is the no-database developer mode's data, and without that test it reaches the live app.`);
        }
        if (f !== "ClimbMatch.jsx" || id.type !== "ArrayPattern" || !init || init.type !== "CallExpression" || init.callee.name !== "useState") return;
        states++;
        const name = id.elements[0] && id.elements[0].name;
        if (!init.arguments[0] || !holdsContent(init.arguments[0])) return;
        full.add(name);
        if (!STARTS_FULL[name]) problems.push(`${f}:${id.loc.start.line} the state \`${name}\` starts with content in it. Every visitor would see that. Start it empty, or name it in STARTS_FULL with why it is not sample data.`);
      },
    });
  }
  return { problems, full, devOnly, states };
}

{
  const core = "const ROUTES=!USE_DB?[1]:[];const ROUTE_EXTRAS=!USE_DB?{a:1}:{};";
  const cases = [
    ["clean", core, "const [a,setA]=useState([]);const [b,setB]=useState({});const [c]=useState(()=>load([1]));// CLIMBERS.find", 0],
    ["a list comes back", core + "const CLIMBERS=[];", "", 1],
    ["a lookup comes back", core, "const c=cById(1);", 1],
    ["test people imported", core, 'import {X} from "./scripts/lib/seed-climbers.mjs";', 1],
    ["state starts full", core, 'const [crews,setCrews]=useState([{id:"c1"}]);', 1],
    ["state full behind a fallback", core, 'const [crews,setCrews]=useState(saved||[{id:"c1"}]);', 1],
    ["state full in an initialiser", core, 'const [msgs,setMsgs]=useState(()=>({2:[{text:"hi"}]}));', 1],
    ["climbs lose their test", "const ROUTES=[1];const ROUTE_EXTRAS=!USE_DB?{a:1}:{};", "", 1],
  ];
  for (const [name, c, a, want] of cases) {
    const got = scan([["ClimbMatchCore.jsx", c], ["ClimbMatch.jsx", a]]).problems.length;
    if (got === want) continue;
    console.error(`check:no-sample-content FAILED — its own test "${name}" found ${got} problem(s), expected ${want}. The rule no longer works, so a clean result would mean nothing.`);
    process.exit(1);
  }
}

const names = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.jsx", "*.js", "*.tsx", "*.ts"], { cwd: ROOT, encoding: "utf8" })
  .trim().split("\n").filter((f) => /^(ClimbMatch\.jsx|ClimbMatchCore\.jsx|RouteDetail\.jsx|main\.jsx|lib\/|src\/)/.test(f) && fs.existsSync(path.join(ROOT, f)));
const { problems, full, devOnly, states } = scan(names.map((f) => [f, fs.readFileSync(path.join(ROOT, f), "utf8")]));

// Nothing read is not a pass.
if (names.length < 200 || states < 100) problems.push(`read only ${names.length} app files and ${states} pieces of App state, so this did not see the app.`);
for (const n of DEV_ONLY) if (!devOnly.has(n)) problems.push(`could not find \`const ${n}\` in ClimbMatchCore.jsx. If it moved, point this check at it.`);
for (const n of Object.keys(STARTS_FULL)) if (!full.has(n)) problems.push(`STARTS_FULL names \`${n}\`, which no longer starts with content. Delete the entry.`);

if (problems.length) {
  console.error(`check:no-sample-content FAILED — ${problems.length} problem(s):`);
  for (const p of problems) console.error("  " + p);
  process.exit(1);
}
console.log(`check:no-sample-content: ok — ${names.length} app files name no sample list, ${states} pieces of App state start empty (${full.size} exceptions, each with a reason), the built-in climbs are developer-mode only.`);
