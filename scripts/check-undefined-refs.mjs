#!/usr/bin/env node
// Catches identifiers that are referenced but never bound in any enclosing scope.
//
// This repo has no linter or type checker, and ClimbMatch.jsx is one huge file
// where module-level components sit next to the `App` component that owns most
// of the state. It is easy to write a module-level component that reads a name
// only `App` defines: the build succeeds, and the app blank-screens at runtime
// the moment that component renders. That has now shipped to production twice
// (PR #317's `require("react")`, PR #359's `comments` in `PitchTable`).
//
// Known-but-unfixed violations live in undefined-refs-baseline.json. Anything
// NOT in the baseline fails the build. Baseline entries that no longer occur are
// reported so the baseline can shrink, but never fail.
//
//   node scripts/check-undefined-refs.mjs            # check
//   node scripts/check-undefined-refs.mjs --update   # rewrite the baseline

import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { appSources } from "./lib/guard-sources.mjs";

const traverse = _traverse.default || _traverse;

// Temporal-dead-zone reads, collected during the same traversal. Module scope so the report below
// can see them; deliberately NOT baselined (see the block at the bottom).
const tdz = new Map();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = path.join(ROOT, "scripts", "undefined-refs-baseline.json");

// Files to scan: the app source, not build output or tooling.
// Every app source file, not just the entry ones. `ClimbMatchCore.jsx` and
// `RouteDetail.jsx` were split out of ClimbMatch.jsx (#497/#508) and this list was
// never updated, so for a week the check that exists to stop production blank screens
// was reading 24% of the app — the other 76%, including the 900KB core, was invisible
// to it. A guard with a hardcoded file list silently narrows every time the code moves.
//
// That fix used to end `.filter(f => fs.existsSync(...))`, which preserved the very
// failure above: a renamed file did not fail the guard, it dropped out of the list and
// the run went green on what was left. A missing required source is now fatal —
// see scripts/lib/guard-sources.mjs.
const FILES = appSources(ROOT, "check:refs");

const GLOBALS = new Set([
  // ECMAScript
  "Array","ArrayBuffer","BigInt","Boolean","DataView","Date","Error","EvalError","Float32Array","Float64Array",
  "Function","Infinity","Int8Array","Int16Array","Int32Array","Intl","JSON","Map","Math","NaN","Number","Object",
  "Promise","Proxy","RangeError","ReferenceError","Reflect","RegExp","Set","String","Symbol","SyntaxError",
  "TypeError","URIError","Uint8Array","Uint8ClampedArray","Uint16Array","Uint32Array","WeakMap","WeakRef","WeakSet",
  "decodeURI","decodeURIComponent","encodeURI","encodeURIComponent","escape","eval","globalThis","isFinite",
  "isNaN","parseFloat","parseInt","undefined","unescape","structuredClone","queueMicrotask",
  // DOM / browser
  "AbortController","AbortSignal","Blob","CanvasRenderingContext2D","CustomEvent","DOMParser","Document",
  "Element","Event","EventTarget","File","FileReader","FormData","HTMLElement","Headers","Image","Audio",
  "IDBKeyRange","IntersectionObserver","MutationObserver","PerformanceObserver","Node","Notification","ReadableStream","Request","ResizeObserver",
  "Response","Storage","TextDecoder","DecompressionStream","CompressionStream","TextEncoder","URL","URLSearchParams","WebSocket","Window","Worker",
  "XMLHttpRequest","alert","atob","btoa","cancelAnimationFrame","clearInterval","clearTimeout","confirm",
  "console","crypto","document","fetch","getComputedStyle","history","indexedDB","localStorage","location",
  "matchMedia","navigator","performance","prompt","requestAnimationFrame","screen","sessionStorage",
  "setInterval","setTimeout","window",
  // Node (used by scripts / SSR-ish guards)
  "process","Buffer","__dirname","__filename","module","exports","require","global",
]);

function ownerOf(nodePath) {
  const fn = nodePath.getFunctionParent();
  if (!fn) return "(module scope)";
  return fn.node.id?.name || fn.parentPath?.node?.id?.name || fn.parentPath?.node?.key?.name || "(anonymous)";
}

// Does this function run WHERE IT IS WRITTEN, rather than later? A useMemo callback, the starting-value
// function of useState / useReducer (its third argument), an immediately-run function, and the callback
// of an array method (the 2026-11 read sat in a forEach inside the useMemo) all do.
const ARRAY_NOW = new Set(["forEach","map","filter","some","every","find","findIndex","findLast","findLastIndex","reduce","reduceRight","flatMap","sort"]);
function runsInPlace(fnPath) {
  const call = fnPath.parentPath;
  if (!call || !(call.isCallExpression() || call.isOptionalCallExpression())) return false;
  if (fnPath.node.async || fnPath.node.generator) return false;
  if (fnPath.key === "callee") return true;
  const c = call.node.callee;
  const hook = c.type.endsWith("MemberExpression") ? c.property?.name : c.name;
  if (fnPath.listKey !== "arguments") return false;
  return (hook === "useMemo" && fnPath.key === 0) || (hook === "useState" && fnPath.key === 0) || (hook === "useReducer" && fnPath.key === 2) ||
    (c.type.endsWith("MemberExpression") && fnPath.key === 0 && ARRAY_NOW.has(hook));
}
// The function whose body a read really executes in: out through every function that runs in place.
// Stops at the function that DECLARES the name, or a read below its declaration inside the same
// useMemo would be compared against the component.
function renderFunctionParent(p, declFn) {
  let fn = p.getFunctionParent();
  while (fn && fn !== declFn && runsInPlace(fn)) fn = fn.getFunctionParent();
  return fn;
}

function scan() {
  const found = new Map(); // key -> {file, name, owner, line}
  for (const rel of FILES) {
    const abs = path.join(ROOT, rel);
    const code = fs.readFileSync(abs, "utf8");
    let ast;
    try {
      ast = parse(code, { sourceType: "module", plugins: ["jsx", "typescript"] });
    } catch (e) {
      console.error(`\n  Could not parse ${rel}: ${e.message}\n`);
      process.exit(1);
    }
    traverse(ast, {
      ReferencedIdentifier(p) {
        const name = p.node.name;
        if (GLOBALS.has(name)) return;
        // A name inside a TypeScript TYPE (`Record<K, V>`, `: RiskBadgeProps`) is erased before
        // anything runs, so it can never be a ReferenceError; whether it resolves is check:types'
        // question. Only type positions are skipped: `x as T` and `x!` wrap a VALUE, and a bare
        // identifier inside them is still a runtime read that must be bound.
        let anc = p.parentPath, inType = false;
        while (anc && anc.type.startsWith("TS")) {
          if (!/^TS(As|Satisfies|NonNull|TypeAssertion|Instantiation)/.test(anc.type)) { inType = true; break; }
          anc = anc.parentPath;
        }
        if (inType) return;
        // `arguments` is bound inside every non-arrow function but has no Babel binding,
        // so it reads as undefined. Not added to GLOBALS: inside an ARROW function it
        // really is unbound, and that is a genuine bug worth keeping catchable.
        if (name === "arguments") {
          const fn = p.getFunctionParent();
          if (fn && fn.node.type !== "ArrowFunctionExpression") return;
        }
        if (p.scope.hasBinding(name, { noGlobals: true })) {
          // A BINDING IS NOT A GUARANTEE THE VALUE EXISTS YET. `const`/`let` are hoisted into the
          // scope but sit in a temporal dead zone until their declarator runs, so a reference ABOVE
          // the declaration throws a ReferenceError at runtime while satisfying every test above.
          // This blanked the app for signed-in users in #1206: two flags were declared beside four
          // siblings 11,000 characters above the `const myConnQ = useMyConnections(uid)` they read.
          //
          // It only threw when SIGNED IN, because the expression is `!!(uid && myConnQ && …)` and
          // `uid &&` short-circuits before touching them when signed out. So check:ui,
          // check:overlay-scroll and every other no-auth browser guard passed, while check:signed-in
          // and check:outage both reported that the app never rendered its nav bar.
          //
          // Only a reference in the SAME function as the declaration can be a dead-zone read. One
          // inside a nested function — a callback, a handler, a `useEffect` — runs later and is the
          // normal, correct shape; flagging those would report most of this file. The exception is a
          // function that RUNS DURING THE RENDER (renderFunctionParent): Home went blank in 2026-11 for
          // every account whose crew had a recent join, on a value read inside a useMemo 77,000
          // characters above its declaration.
          const b = p.scope.getBinding(name);
          if (b && (b.kind === "const" || b.kind === "let") &&
              typeof p.node.start === "number" && typeof b.path.node.start === "number" &&
              p.node.start < b.path.node.start &&
              renderFunctionParent(p, b.path.getFunctionParent()) === b.path.getFunctionParent()) {
            const owner = ownerOf(p);
            const key = `${rel} :: TDZ:${name} :: ${owner}`;
            if (!tdz.has(key)) tdz.set(key, { file: rel, name, owner, line: p.node.loc?.start.line, declLine: b.path.node.loc?.start.line });
          }
          return;
        }
        const owner = ownerOf(p);
        const key = `${rel} :: ${name} :: ${owner}`;
        if (!found.has(key)) found.set(key, { file: rel, name, owner, line: p.node.loc?.start.line });
      },
    });
  }
  return found;
}

const found = scan();

// The dead-zone findings are NOT baselined. An undefined reference can be a long-standing wart the
// baseline defers; a dead-zone read is a runtime throw on a code path somebody is about to walk, and
// there are none in the tree today, so zero is holdable.
if (tdz.size) {
  console.error(`\n${tdz.size} temporal dead zone read(s) — these throw at runtime and blank the app:\n`);
  for (const t of tdz.values())
    console.error(`  ${t.file}:${t.line}  '${t.name}' is read before its const/let declaration on line ${t.declLine}  (in ${t.owner})`);
  console.error(`\nMove the declaration above the read, or the read below it. A binding exists, which is`);
  console.error(`why every other check here passes — the VALUE does not exist yet.\n`);
  process.exit(1);
}

if (process.argv.includes("--update")) {
  const out = [...found.keys()].sort();
  fs.writeFileSync(BASELINE, JSON.stringify({ note: "Known undefined references awaiting a fix. Shrink this list; never grow it.", allowed: out }, null, 2) + "\n");
  console.log(`Baseline updated: ${out.length} known reference(s).`);
  process.exit(0);
}

const baseline = new Set(
  fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, "utf8")).allowed : []
);

const added = [...found.entries()].filter(([k]) => !baseline.has(k));
const cleared = [...baseline].filter(k => !found.has(k));

if (cleared.length) {
  console.log(`\n${cleared.length} baseline entr${cleared.length === 1 ? "y is" : "ies are"} now fixed — prune with 'npm run check:refs -- --update':`);
  for (const k of cleared) console.log(`  - ${k}`);
}

if (!added.length) {
  console.log(`\nNo new undefined references. (${baseline.size - cleared.length} known, awaiting fixes.)\n`);
  process.exit(0);
}

console.error(`\n${added.length} NEW undefined reference(s) — these blank-screen the app at runtime:\n`);
for (const [, v] of added) console.error(`  ${v.file}:${v.line}  '${v.name}' is not defined  (referenced in ${v.owner})`);
console.error(`\nPass it in as a prop, or define it at module scope. If it is genuinely a`);
console.error(`global, add it to GLOBALS in scripts/check-undefined-refs.mjs.\n`);
process.exit(1);
