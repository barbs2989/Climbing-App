#!/usr/bin/env node
// measure:app-seams — where can a piece of App's state leave App for a hook of its own, and what would it cost?
//
// App (ClimbMatch.jsx) is one function holding about 300 pieces of state and 270 handlers on lines up to 40,000
// characters long. Nobody can see by eye which of them belong together. This reads App with the parser and answers
// two questions, so the next slice to move out is chosen by measurement and a reviewer can find their way around:
//
//   node scripts/measure-app-seams.mjs --where pinState,myPins
//       where each name is declared (line:column) and every place it is read, marked RENDER (runs while App
//       renders) or deferred (inside a handler or an effect, runs later).
//
//   node scripts/measure-app-seams.mjs --seed '^(downloadedStates|pinnedStates)$' [--shared showToast,save,uid]
//       the CLUSTER around the names the pattern matches: every declaration that reads only the cluster (and the
//       --shared names, which any hook is simply handed); what the cluster needs from the rest of App (its inputs);
//       which of its names the rest of App reads (its outputs; * = read by other logic, not just the screens); the
//       declarations on the border (they read the cluster AND other things: each one is a decision); and the
//       EARLIEST line the outputs are read at render time.
//
// That last figure is the trap. A hook's result is a `const`: anything that reads it while App renders, above the
// line that calls the hook, throws and blanks the app (two blank screens in 2026, and a third caught by lint while
// the first hook was moved out: an effect's dependency list is read at render time). Call the hook above that line,
// and below everything it is handed.
//
// A small cluster with few inputs and no starred outputs is a clean slice (the offline states: 1 input, moved
// 2026-12-26 into lib/useOfflineStates.js). A cluster whose border is fifty handlers is not one yet.
// Reads only; changes nothing. Not in the build.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(ROOT, "package.json"));
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;
const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };
const WHERE = arg("--where"), SEED = arg("--seed"), SHARED = new Set((arg("--shared") || "").split(",").filter(Boolean));
if (!WHERE && !SEED) { console.error("usage: measure-app-seams.mjs --where name[,name]  |  --seed '<regex>' [--shared a,b]"); process.exit(2); }

const src = fs.readFileSync(path.join(ROOT, "ClimbMatch.jsx"), "utf8");
const ast = parser.parse(src, { sourceType: "module", plugins: ["jsx"] });
let app = null;
traverse(ast, { FunctionDeclaration(p) { if (p.node.id && p.node.id.name === "App") { app = p; p.stop(); } } });
if (!app) { console.error("no `function App` in ClimbMatch.jsx"); process.exit(1); }
const at = (n) => n.loc.start.line + ":" + n.loc.start.column;

// ── --where ──────────────────────────────────────────────────────────────────────────────────────────────────────
if (WHERE) {
  const want = new Set(WHERE.split(",")), rows = {};
  app.traverse({ Identifier(q) {
    const nm = q.node.name;
    if (!want.has(nm)) return;
    const b = q.scope.getBinding(nm);
    if (!b || b.scope !== app.scope) return;
    const list = (rows[nm] ||= []);
    if (b.identifier.start === q.node.start) { if (b.identifier === q.node) list.unshift("DECLARED " + at(q.node)); return; }
    list.push((q.getFunctionParent() === app ? "RENDER   " : "deferred ") + at(q.node) + "  …" + src.slice(q.node.start - 40, q.node.end + 30).replace(/\n/g, " ") + "…");
  } });
  for (const nm of want) { console.log("\n" + nm); (rows[nm] || ["  (not one of App's own names)"]).forEach((r) => console.log("  " + r)); }
  process.exit(0);
}

// ── --seed ───────────────────────────────────────────────────────────────────────────────────────────────────────
// One unit per declarator (`const [a,setA]=useState(), [b,setB]=…` is many), per function, per bare hook call.
const units = [];
for (const p of app.get("body.body")) { if (p.isVariableDeclaration()) p.get("declarations").forEach((d) => units.push(d)); else units.push(p); }
const names = new Map();
const declared = (id, out) => {
  if (!id) return;
  if (id.type === "Identifier") out.push(id.name);
  else if (id.type === "ArrayPattern") id.elements.forEach((e) => declared(e, out));
  else if (id.type === "ObjectPattern") id.properties.forEach((pr) => declared(pr.value || pr.argument, out));
  else if (id.type === "AssignmentPattern") declared(id.left, out);
  else if (id.type === "RestElement") declared(id.argument, out);
};
const U = units.map((p, i) => {
  const n = p.node, decl = [];
  let what = n.type;
  if (n.type === "VariableDeclarator") { declared(n.id, decl); const c = n.init; what = c && c.type === "CallExpression" ? (c.callee.name || (c.callee.property && c.callee.property.name) || "call") : c && /Function/.test(c.type) ? "fn" : "value"; }
  else if (n.type === "FunctionDeclaration") { decl.push(n.id.name); what = "fn"; }
  else if (n.type === "ExpressionStatement" && n.expression.type === "CallExpression") what = n.expression.callee.name || (n.expression.callee.property && n.expression.callee.property.name) || "call";
  decl.forEach((d) => names.set(d, i));
  return { i, what, decl, line: n.loc.start.line, len: n.end - n.start, isReturn: n.type === "ReturnStatement" || n.type === "IfStatement", reads: new Set(), renderReads: new Set() };
});
units.forEach((p, i) => {
  const note = (q, nm) => { if (names.get(nm) === i) return; U[i].reads.add(nm); if (q.getFunctionParent() === app) U[i].renderReads.add(nm); };
  p.traverse({
    Identifier(q) {
      const writes = (q.parentPath.isAssignmentExpression() && q.key === "left") || q.parentPath.isUpdateExpression();
      if (!q.isReferencedIdentifier() && !writes) return;
      const nm = q.node.name, b = names.has(nm) && q.scope.getBinding(nm);
      if (b && b.scope === app.scope) note(q, nm);
    },
    JSXIdentifier(q) { const nm = q.node.name; if (names.has(nm) && q.parentPath.isJSXOpeningElement()) note(q, nm); },
  });
});

const seed = new RegExp(SEED), inC = new Set(U.filter((u) => u.decl.some((d) => seed.test(d))).map((u) => u.i));
if (!inC.size) { console.error("the pattern matches none of App's names"); process.exit(1); }
const clusterNames = () => { const s = new Set(); for (const u of U) if (inC.has(u.i)) u.decl.forEach((d) => s.add(d)); return s; };
for (let grew = true; grew;) {
  grew = false;
  const cn = clusterNames();
  for (const u of U) {
    if (inC.has(u.i) || u.isReturn) continue;
    const r = [...u.reads];
    if (r.some((x) => cn.has(x)) && r.every((x) => cn.has(x) || SHARED.has(x))) { inC.add(u.i); grew = true; }
  }
}
const cn = clusterNames(), inputs = new Map(), outputs = new Map(), border = [];
let earliest = null;
for (const u of U) {
  const label = u.isReturn ? "the screens" : (u.decl[0] || u.what) + "@" + u.line;
  if (inC.has(u.i)) { for (const x of u.reads) if (!cn.has(x)) inputs.set(x, (inputs.get(x) || 0) + 1); continue; }
  const hit = [...u.reads].filter((x) => cn.has(x));
  if (!hit.length) continue;
  hit.forEach((x) => (outputs.get(x) || outputs.set(x, []).get(x)).push(label));
  if ([...u.renderReads].some((x) => cn.has(x)) && (earliest === null || u.line < earliest.line)) earliest = { line: u.line, label };
  if (!u.isReturn) { const other = [...u.reads].filter((x) => !cn.has(x)); border.push(`${label} (${u.len} chars) reads ${hit.join(", ")}; also needs ${other.slice(0, 8).join(", ")}${other.length > 8 ? ", +" + (other.length - 8) : ""}`); }
}
const members = [...inC].sort((a, b) => a - b).map((i) => U[i]);
console.log(`cluster: ${inC.size} declarations, ${cn.size} names, ${members.reduce((a, u) => a + u.len, 0).toLocaleString()} characters, on lines ${members[0].line} to ${members[members.length - 1].line}`);
console.log(`\nmembers:\n  ${members.map((u) => (u.decl.slice(0, 2).join("/") || u.what) + "@" + u.line).join("  ")}`);
console.log(`\ninputs (${inputs.size}) — what the hook is handed:\n  ${[...inputs].map(([k, n]) => k + "×" + n).join("  ") || "none"}`);
console.log(`\noutputs (${outputs.size} of ${cn.size} names; * = read by other logic, not only the screens):\n  ${[...outputs].map(([k, v]) => k + (v.every((x) => x === "the screens") ? "" : "*")).join("  ") || "none"}`);
console.log(`\nearliest render-time read of an output: ${earliest ? "line " + earliest.line + " (" + earliest.label + ")" : "none"} — the hook is called above it`);
console.log(`\nborder (${border.length}) — each reads the cluster and something else:\n  ${border.join("\n  ") || "none"}`);
