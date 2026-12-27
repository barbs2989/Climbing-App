// (No #! line on purpose: both Vite configs import this file, and Vite's config bundler refuses one in an imported module.)
// The Review desk's System map, worked out from the code. NOTHING IS STORED: the map is read off the files
// wherever it is needed, so it cannot be out of date and no pull request has to regenerate a file.
//
//   buildSystemMap()            the function. The desk's build asks it for the map (scripts/lib/vite-system-map.mjs
//                               serves it as "virtual:system-map"); the agent team's manager asks it on every pass
//                               (scripts/system-watch.mjs); the guard asks it for what is wrong.
//   npm run system:map          prints the map as an outline (add -- --json for the whole thing)
//   npm run check:system-map    fails when something in the app is on no part of the map (scripts/check-system-map.mjs)
//
// The PARTS are declared in lib/system-map-parts.mjs (a screen, a piece of app code, a job, a table group, an
// outside service). Everything else is read here, from the files themselves:
//   * the import graph of the app (static and lazy imports), from the two entries main.jsx and review/main.jsx;
//   * which lib/db-*.js file each name imported from "lib/db" is defined in (lib/db.js re-exports them all, so the
//     file imported says nothing; the NAME does);
//   * the tables each file reads (`.from("x")`) and the tables behind each `.rpc("f")`, from f's body in
//     SUPABASE_FUNCTIONS.sql; storage buckets; background functions invoked; outside hosts;
//   * the tables and hosts of each background function (supabase/functions/<name>/, and the _shared files it imports);
//   * every table (SUPABASE_SCHEMA.sql, plus tables a migration creates that the generated schema has not caught up
//     with), database schedule (cron.schedule in a migration), workflow, tab and route tab.
// No database, no network. Notes: docs/guards/infrastructure.md (check:system-map), docs/codebase/system-map.md.
import { pageOf } from "../lib/mini-markdown.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PARTS, LINK_ONLY_HOSTS, FRAME_FILES } from "../lib/system-map-parts.mjs";

const HERE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** @returns {{ map: any, errors: string[], info: { frameKit: number, dead: number } }} */
export function buildSystemMap(ROOT = HERE_ROOT) {
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const exists = (f) => fs.existsSync(path.join(ROOT, f));
const errors = [];
const err = (m) => errors.push(m);

// ── the app's files and its import graph ─────────────────────────────────────────────────────────
const EXT = [".js", ".jsx", ".ts", ".tsx", ".mjs"];
function walk(dir, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = dir + "/" + e.name;
    if (e.isDirectory()) walk(p, out);
    else if (EXT.includes(path.extname(e.name)) && !e.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}
const rootFiles = fs.readdirSync(ROOT).filter((f) => /\.(jsx|js)$/.test(f) && !/^(eslint|vite)\b/.test(f));
const appFiles = [...walk("lib"), ...walk("src"), ...walk("review"), ...rootFiles].filter((f) => f !== "lib/system-map-parts.mjs").sort();
const src = Object.fromEntries(appFiles.map((f) => [f, read(f)]));
if (exists("public/sw.js")) src["public/sw.js"] = read("public/sw.js");

function resolveImport(from, spec) {
  if (!spec.startsWith(".")) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  for (const cand of [base, ...EXT.map((x) => base + x), ...EXT.map((x) => base + "/index" + x)]) if (src[cand] != null && cand !== base + "/") return cand;
  return null;
}
// name -> the lib/db-*.js file that defines it
const dbExport = {};
for (const f of appFiles.filter((x) => /^lib\/db-[^/]+\.js$/.test(x))) {
  for (const m of src[f].matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z0-9_$]+)/g)) dbExport[m[1]] = f;
}
const DB_BARREL = "lib/db.js";
// the barrel's own re-exports win: a name it takes from a file that is not lib/db-*.js (profileCols) resolves there
for (const m of (src[DB_BARREL] || "").matchAll(/export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
  const to = resolveImport(DB_BARREL, m[2]);
  if (to) for (const n of m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)) dbExport[n] = to;
}
const deps = {}; // file -> Set(files)
const unresolvedDbNames = new Set();
for (const f of Object.keys(src)) {
  const s = src[f], d = (deps[f] = new Set());
  for (const m of s.matchAll(/(?:import|export)\s+(?:([^"';]*?)\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
    const to = resolveImport(f, m[2] || m[3]);
    if (!to) continue;
    if (to === DB_BARREL && f !== DB_BARREL && m[1]) {
      // the barrel: follow each NAME to the file that defines it
      const names = (m[1].match(/\{([^}]*)\}/) || [, ""])[1].split(",").map((x) => x.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, "")).filter(Boolean);
      if (!names.length) d.add(DB_BARREL);
      for (const n of names) { if (dbExport[n]) d.add(dbExport[n]); else unresolvedDbNames.add(n); }
    } else d.add(to);
  }
}
const closure = (roots, stop) => {
  const seen = new Set(), todo = [...roots];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const t of deps[f] || []) if (!seen.has(t) && !stop(t, f)) todo.push(t);
  }
  return seen;
};
const reachable = closure(["main.jsx", "review/main.jsx"].filter((f) => src[f] != null), () => false);

// ── what each file touches ───────────────────────────────────────────────────────────────────────
const schemaSql = read("SUPABASE_SCHEMA.sql");
const fnSql = read("SUPABASE_FUNCTIONS.sql");
const schemaTables = [...schemaSql.matchAll(/CREATE TABLE public\.([a-z0-9_]+)/g)].map((m) => m[1]);
const migDir = "supabase/migrations";
const migrations = fs.readdirSync(path.join(ROOT, migDir)).filter((f) => f.endsWith(".sql")).map((f) => read(migDir + "/" + f));
const migTables = new Set(), crons = new Set(), uncron = new Set();
for (const m of migrations) {
  for (const t of m.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z0-9_]+)/gi)) migTables.add(t[1]);
  for (const t of m.matchAll(/cron\.schedule\(\s*'([^']+)'/g)) crons.add(t[1]);
  for (const t of m.matchAll(/cron\.unschedule\(\s*'([^']+)'/g)) uncron.add(t[1]);
}
const allTables = new Set(schemaTables);
// function name -> tables its body names after a keyword that takes a table
const fnTables = {};
for (const m of fnSql.matchAll(/CREATE OR REPLACE FUNCTION public\.([a-z0-9_]+)\(([\s\S]*?)(?=\nCREATE OR REPLACE FUNCTION |\n-- |$)/g)) {
  const set = (fnTables[m[1]] = fnTables[m[1]] || new Set());
  for (const t of m[2].matchAll(/\b(?:from|join|into|update|only)\s+(?:public\.)?([a-z0-9_]+)\b/gi)) if (allTables.has(t[1])) set.add(t[1]);
}
const partOfTable = {}, partOfBucket = {}, partOfFn = {}, partOfHost = {}, partOfCron = {}, partOfWorkflow = {}, partOfFile = {};
const byId = Object.fromEntries(PARTS.map((p) => [p.id, p]));
if (Object.keys(byId).length !== PARTS.length) err("two parts share an id");
const claim = (map, key, id, what) => { if (map[key] && map[key] !== id) err(`${what} "${key}" is claimed by two parts: ${map[key]} and ${id}`); map[key] = id; };
for (const p of PARTS) {
  for (const t of p.tables || []) claim(partOfTable, t, p.id, "table");
  for (const b of p.buckets || []) claim(partOfBucket, b, p.id, "storage bucket");
  for (const f of p.functions || []) claim(partOfFn, f, p.id, "background function");
  for (const h of p.hosts || []) claim(partOfHost, h, p.id, "host");
  for (const c of p.crons || []) claim(partOfCron, c, p.id, "schedule");
  for (const w of p.workflows || []) claim(partOfWorkflow, w, p.id, "workflow");
  for (const f of p.files || []) { claim(partOfFile, f, p.id, "file"); if (src[f] == null) err(`${p.id} names a file that does not exist: ${f}`); }
  for (const f of p.roots || []) if (src[f] == null) err(`${p.id} names a root that does not exist: ${f}`);
  for (const f of p.scripts || []) if (!exists(f)) err(`${p.id} names a script that does not exist: ${f}`);
}
const authPart = (PARTS.find((p) => p.auth) || {}).id, livePart = (PARTS.find((p) => p.realtime) || {}).id;
const linkOnly = new Set(LINK_ONLY_HOSTS);

function touches(text) {
  const out = { tables: new Set(), buckets: new Set(), fns: new Set(), hosts: new Set(), auth: false, live: false, rpc: new Set() };
  for (const m of text.matchAll(/\.from\(\s*["'`]([a-z0-9_-]+)["'`]\s*\)/g)) {
    if (/storage\s*$/.test(text.slice(Math.max(0, m.index - 12), m.index))) out.buckets.add(m[1]); else out.tables.add(m[1]);
  }
  for (const m of text.matchAll(/storage\/v1\/object\/(?:public\/)?([a-z0-9_-]+)/g)) out.buckets.add(m[1]);
  for (const m of text.matchAll(/\.rpc\(\s*["'`]([a-z0-9_]+)["'`]/g)) { out.rpc.add(m[1]); for (const t of fnTables[m[1]] || []) out.tables.add(t); }
  for (const m of text.matchAll(/functions\.invoke\(\s*["'`]([a-z0-9_-]+)["'`]|functions\/v1\/([a-z0-9_-]+)/g)) out.fns.add(m[1] || m[2]);
  for (const m of text.matchAll(/https?:\/\/(?:\{[a-z]\}\.)?([a-z0-9.-]+\.[a-z]{2,})/gi)) {   // {s}. is a map library's "any of its servers"
    const line = text.slice(text.lastIndexOf("\n", m.index) + 1, m.index);
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue; // a comment
    out.hosts.add(m[1].toLowerCase());
  }
  if (/\.auth\.[a-zA-Z]+\(/.test(text) && /supabase/.test(text)) out.auth = true;
  if (/\.channel\(\s*["'`]/.test(text)) out.live = true;
  return out;
}
const touch = Object.fromEntries(Object.keys(src).map((f) => [f, touches(src[f])]));

// ── edges ────────────────────────────────────────────────────────────────────────────────────────
const edges = new Map(); // "a>b" -> kind
const edge = (a, b, kind) => { if (a === b || !byId[a] || !byId[b]) return; const k = a + ">" + b; if (!edges.has(k) || kind !== "declared") edges.set(k, edges.get(k) && edges.get(k) !== "declared" ? edges.get(k) : kind); };
const storeEdges = (id, t) => {
  // A table the code reads must be on the map even before SUPABASE_SCHEMA.sql knows it (a migration in the same pull
  // request creates it, and the schema file is only regenerated once that is live). Anything else is a view or no table.
  for (const x of t.tables) { if (partOfTable[x]) edge(id, partOfTable[x], "reads"); else if (allTables.has(x) || migTables.has(x)) err(`${byId[id].label} (${id}) reads the table "${x}", which is in no table group of the map`); }
  for (const x of t.buckets) if (partOfBucket[x]) edge(id, partOfBucket[x], "reads");
  for (const x of t.hosts) if (partOfHost[x]) edge(id, partOfHost[x], "reads");
  for (const x of t.fns) if (partOfFn[x]) edge(id, partOfFn[x], "calls");
  if (t.auth && authPart) edge(id, authPart, "reads");
  if (t.live && livePart) edge(id, livePart, "reads");
};
// code and frame parts: what their files touch
for (const p of PARTS) for (const f of p.files || []) if (touch[f]) storeEdges(p.id, touch[f]);

// background functions: their own files plus the _shared files they import
const fnDir = "supabase/functions";
const fnNames = fs.readdirSync(path.join(ROOT, fnDir), { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== "_shared").map((e) => e.name).sort();
const fnInfo = {};
for (const n of fnNames) {
  const files = fs.readdirSync(path.join(ROOT, fnDir, n)).filter((f) => /\.(ts|js)$/.test(f)).map((f) => fnDir + "/" + n + "/" + f);
  let text = files.map(read).join("\n");
  for (const m of text.matchAll(/["']\.\.\/_shared\/([A-Za-z0-9_.-]+)["']/g)) if (exists(fnDir + "/_shared/" + m[1])) text += "\n" + read(fnDir + "/_shared/" + m[1]);
  fnInfo[n] = touches(text);
  if (!partOfFn[n]) err(`background function "${n}" (supabase/functions/${n}) is on no part of the map`);
  else storeEdges(partOfFn[n], { ...fnInfo[n], fns: new Set() });
}
for (const n of Object.keys(partOfFn)) if (!fnNames.includes(n)) err(`${partOfFn[n]} names a background function that does not exist: ${n}`);

// screens: what their files import
const frame = new Set(FRAME_FILES);
const screenParts = PARTS.filter((p) => p.col === "screen");
const rootOwner = {};
for (const p of screenParts) for (const r of p.roots || []) { if (rootOwner[r]) err(`${r} is a root of two screens: ${rootOwner[r]} and ${p.id}`); rootOwner[r] = p.id; }
const owners = {}; // file -> Set(part ids)
const own = (f, id) => (owners[f] = owners[f] || new Set()).add(id);
for (const f of Object.keys(partOfFile)) own(f, partOfFile[f]);
const screenFiles = {};
for (const p of screenParts) {
  const roots = (p.roots || []).filter((r) => src[r] != null);
  const mine = closure(roots, (t) => frame.has(t) || !!partOfFile[t] || (rootOwner[t] && rootOwner[t] !== p.id));
  screenFiles[p.id] = mine;
  for (const f of mine) {
    own(f, p.id);
    for (const t of deps[f] || []) if (partOfFile[t]) edge(p.id, partOfFile[t], "uses");
    storeEdgesFromScreenFile(p.id, f);
  }
}
// A screen's own file that talks to the database or an outside service directly would draw a line past the code
// column, and would be a read nobody's data layer knows about. The codebase's rule is the same: read and write
// through lib/db.js. So it is an error here, not an edge.
function storeEdgesFromScreenFile(id, f) {
  const t = touch[f];
  if (!t) return;
  const direct = [...t.tables].filter((x) => partOfTable[x] && /\.from\(\s*["'`]/.test(src[f]) && new RegExp("\\.from\\(\\s*[\"'`]" + x + "[\"'`]").test(src[f]));
  if (direct.length) err(`${f} (screen ${id}) reads a table directly: ${direct.join(", ")}. Move the read into a lib/db-*.js file.`);
  const hosts = [...t.hosts].filter((h) => partOfHost[h]);
  if (hosts.length) err(`${f} (screen ${id}) talks to an outside service directly: ${hosts.join(", ")}. Put the file in a code part, or move the call into one.`);
  for (const x of t.fns) if (partOfFn[x]) edge(id, partOfFn[x], "calls");
}
// what App itself imports, which only a declaration can hand to a screen
const frameDeps = new Set();
for (const f of FRAME_FILES) for (const t of deps[f] || []) if (partOfFile[t] && byId[partOfFile[t]].col === "code") frameDeps.add(partOfFile[t]);
const claimed = new Set();
for (const p of screenParts) for (const id of p.viaApp || []) {
  if (!byId[id]) { err(`${p.id}.viaApp names no part: ${id}`); continue; }
  if (!frameDeps.has(id)) err(`${p.id}.viaApp claims ${id}, but App (${FRAME_FILES.slice(0, 3).join(", ")}) imports nothing from it`);
  edge(p.id, id, "uses"); claimed.add(id);
}
for (const k of edges.keys()) { const [a, b] = k.split(">"); if (byId[a].col === "screen") claimed.add(b); }
for (const id of frameDeps) if (!claimed.has(id)) err(`App imports from ${id} (${byId[id].label}), but no screen claims it: add it to a screen's viaApp`);
for (const p of PARTS) for (const id of p.needs || []) { if (!byId[id]) err(`${p.id}.needs names no part: ${id}`); else edge(p.id, id, "declared"); }

// ── coverage: nothing in the app may be on no part ───────────────────────────────────────────────
for (const t of schemaTables) if (!partOfTable[t]) err(`table "${t}" is in no table group of the map`);
for (const t of Object.keys(partOfTable)) if (!allTables.has(t) && !migTables.has(t)) err(`${partOfTable[t]} names a table that does not exist: ${t}`);
const liveCrons = [...crons].filter((c) => !uncron.has(c) || true); // an unscheduled-then-rescheduled name still exists
for (const c of liveCrons) if (!partOfCron[c]) err(`database schedule "${c}" is on no part of the map`);
for (const c of Object.keys(partOfCron)) if (!crons.has(c)) err(`${partOfCron[c]} names a schedule no migration creates: ${c}`);
const wfDir = ".github/workflows";
const workflows = fs.readdirSync(path.join(ROOT, wfDir)).filter((f) => /\.ya?ml$/.test(f)).sort();
for (const w of workflows) if (!partOfWorkflow[w]) err(`workflow "${w}" is on no part of the map`);
for (const w of Object.keys(partOfWorkflow)) if (!workflows.includes(w)) err(`${partOfWorkflow[w]} names a workflow that does not exist: ${w}`);
const seenBuckets = new Set(), seenHosts = {};
for (const f of [...reachable, "public/sw.js"]) {
  const t = touch[f]; if (!t) continue;
  for (const b of t.buckets) seenBuckets.add(b);
  for (const h of t.hosts) (seenHosts[h] = seenHosts[h] || []).push(f);
  const talks = t.rpc.size || t.auth || t.live || [...t.tables].some((x) => new RegExp("\\.from\\(\\s*[\"'`]" + x + "[\"'`]").test(src[f]));
  if (talks && !partOfFile[f] && !frame.has(f) && !(owners[f] && [...owners[f]].some((id) => byId[id].col === "screen"))) err(`${f} talks to the database but is in no code part and no screen reaches it`);
  if ((t.rpc.size || t.auth || t.live) && !partOfFile[f] && !frame.has(f)) err(`${f} calls the database (a function, sign-in or a live channel) but is in no code part`);
}
for (const n of Object.keys(fnInfo)) for (const h of fnInfo[n].hosts) (seenHosts[h] = seenHosts[h] || []).push("supabase/functions/" + n);
for (const b of seenBuckets) if (!partOfBucket[b]) err(`storage bucket "${b}" is on no part of the map`);
for (const h of Object.keys(seenHosts).sort()) if (!partOfHost[h] && !linkOnly.has(h)) err(`host "${h}" (${seenHosts[h].slice(0, 2).join(", ")}) is neither an outside-service part's nor in LINK_ONLY_HOSTS`);
for (const h of Object.keys(partOfHost)) if (!seenHosts[h]) err(`${partOfHost[h]} names a host the app no longer mentions: ${h}`);
// tabs
const navSrc = src["ClimbMatch.jsx"] || "";
const nav = (navSrc.match(/const NAV=\[(.*?)\];/) || [, ""])[1];
const tabIds = [...nav.matchAll(/\{id:"([a-z]+)"/g)].map((m) => m[1]);
if (!tabIds.length) err("could not read NAV from ClimbMatch.jsx");
const routeTabIds = [...new Set([...(src["RouteDetail.jsx"] || "").matchAll(/tab==="([a-z]+)"/g)].map((m) => m[1]))].sort();
const tabOwner = {}, routeTabOwner = {};
for (const p of screenParts) { for (const t of p.tabs || []) tabOwner[t] = p.id; for (const t of p.routeTabs || []) routeTabOwner[t] = p.id; }
for (const t of tabIds) if (!tabOwner[t]) err(`tab "${t}" (NAV in ClimbMatch.jsx) belongs to no screen of the map`);
for (const t of Object.keys(tabOwner)) if (!tabIds.includes(t)) err(`${tabOwner[t]} names a tab NAV does not have: ${t}`);
for (const t of routeTabIds) if (!routeTabOwner[t]) err(`route tab "${t}" (RouteDetail.jsx) belongs to no screen of the map`);
for (const t of Object.keys(routeTabOwner)) if (!routeTabIds.includes(t)) err(`${routeTabOwner[t]} names a route tab RouteDetail.jsx does not have: ${t}`);
// every component and lib screen file the app can reach belongs to a screen, a code part, or the frame's own kit
const isUi = (f) => /^src\/components\/[^/]+\.tsx$/.test(f) || /^lib\/[^/]+\.jsx$/.test(f);
const frameKit = new Set(); // UI the frame files import themselves: the shared kit (buttons, icons, skeletons)
const orphans = [];
for (const f of [...reachable].filter(isUi).sort()) {
  if (owners[f]) continue;
  // reached only through the frame: it is part of the frame unless it is a whole screen nobody claimed
  const wholeScreen = /(Tab|Sheet|Screen|Modal|Page)\.(tsx|jsx)$/.test(f) && /from\s+["'][^"']*lib\/db(\.js)?["']/.test(src[f]);
  if (wholeScreen) orphans.push(f); else frameKit.add(f);
}
for (const f of orphans) err(`${f} is a screen-level component that reads data, and no screen of the map reaches it: add it to a screen's roots`);
for (const f of frameKit) own(f, "r_frame");
const dead = Object.keys(src).filter((f) => !reachable.has(f) && f !== "public/sw.js" && !FRAME_FILES.includes(f)).length;

// ── the read each failed-read report names (queryKey[0]) -> the part that owns that read ─────────
const queryKeys = {};
for (const f of [...reachable].sort()) {
  const o = partOfFile[f] || (owners[f] && [...owners[f]].sort()[0]);
  if (!o) continue;
  for (const m of src[f].matchAll(/queryKey:\s*\[\s*["'`]([A-Za-z0-9_:.-]+)["'`]/g)) if (!queryKeys[m[1]] || partOfFile[f]) queryKeys[m[1]] = o;
}
const screenKeys = {};
for (const p of screenParts) { for (const t of p.tabs || []) screenKeys[t] = p.id; for (const t of p.routeTabs || []) screenKeys["route:" + t] = p.id; for (const t of p.screenKeys || []) screenKeys[t] = p.id; }

// ── the file ─────────────────────────────────────────────────────────────────────────────────────
const fileOwners = {};
for (const f of Object.keys(owners).sort()) { const a = [...owners[f]].sort(); fileOwners[f] = a.length === 1 ? a[0] : a; }
const parts = PARTS.map((p) => {
  const o = { id: p.id, col: p.col, group: p.group, agent: p.agent, label: p.label, about: p.about };
  const members = {};
  if (p.col === "screen" && screenFiles[p.id]) members.files = screenFiles[p.id].size;
  if (p.files) members.files = p.files.length;
  for (const k of ["tables", "functions", "crons", "hosts", "buckets", "workflows", "tabs", "routeTabs", "probes", "guest", "scripts"]) if (p[k] && p[k].length) members[k] = p[k];
  if (p.files && p.files.length <= 8) members.fileList = p.files;
  if (p.roots) members.roots = p.roots.length;
  if (p.launchd) { members.launchd = p.launchd; if (p.everyMin) members.everyMin = p.everyMin; }
  if (p.needsWhy) o.needsWhy = p.needsWhy;
  if (Object.keys(members).length) o.members = members;
  return o;
});
const edgeList = [...edges.entries()].map(([k, kind]) => [...k.split(">"), kind]).sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
const counts = { parts: parts.length, lines: edgeList.length, files: reachable.size, tables: schemaTables.length, functions: fnNames.length, schedules: crons.size, workflows: workflows.length, hosts: Object.keys(partOfHost).length };
const map = { note: "Worked out by scripts/build-system-map.mjs from lib/system-map-parts.mjs and the code. Never stored.", counts, parts, edges: edgeList, queryKeys, screenKeys, fileOwners };
// EVERY PART HAS A PAGE THAT SAYS HOW IT WORKS (docs/system/<id>.md; docs/system/README.md has the format). The chart
// shows it, the team reads it before changing the part, and the night reader compares it with the code. A part with no
// page, a page missing a section, or a page that does not name something the part holds fails the build: a table added
// to a part is not on the map until the part's page says what it is.
const PAGE_HEADS = ["What it does", "Step by step", "States and edge cases", "Rules", "Reads and writes", "What else changes", "Limits and known gaps", "Where the code is"];
counts.pages = 0;
for (const p of parts) {
  const rel = "docs/system/" + p.id + ".md", file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { err(`${p.label} (${p.id}) has no page saying how it works: write ${rel} (docs/system/README.md has the format)`); continue; }
  const text = fs.readFileSync(file, "utf8"); counts.pages++;
  if (text.split("\n")[0].trim() !== "# " + p.label) err(`${rel}: its first line must be "# ${p.label}", the part's label`);
  const heads = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  // read the way the desk reads it: a section the desk would draw empty is a section that says nothing
  const drawn = pageOf(text);
  for (const sec of drawn.sections) if (!sec.blocks.length) err(`${rel}: the section "${sec.head}" is empty (a section with nothing to say keeps one line saying why)`);
  if (!drawn.intro.length) err(`${rel}: it needs a short paragraph under its title saying what ${p.label} is for`);
  if (heads.join("|") !== PAGE_HEADS.join("|")) err(`${rel}: its sections must be exactly these, in this order: ${PAGE_HEADS.join(" / ")} (it has: ${heads.join(" / ") || "none"})`);
  if (text.length < 2500) err(`${rel}: ${text.length} characters is too short to say how ${p.label} works down to the small details`);
  const m = p.members || {}, named = [...(m.tables || []), ...(m.fileList || []), ...(m.functions || []), ...(m.crons || []), ...(m.workflows || []), ...(m.hosts || [])];
  const missing = named.filter((n) => !text.includes(n));
  if (missing.length) err(`${rel} does not name ${missing.length} thing${missing.length === 1 ? "" : "s"} the map says ${p.label} holds: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? ", …" : ""}`);
  for (const ref of new Set(text.match(/`(?:lib|src|scripts|supabase|review|docs|public|ios|\.github)\/[A-Za-z0-9_./-]+\.(?:mjs|jsx|tsx|ts|js|json|yml|yaml|sql|md|html|sh|plist|css)`/g) || [])) {
    if (!fs.existsSync(path.join(ROOT, ref.slice(1, -1)))) err(`${rel} names a file that does not exist: ${ref.slice(1, -1)}`);
  }
}
if (unresolvedDbNames.size) err(`names imported from lib/db that no lib/db-*.js file exports: ${[...unresolvedDbNames].sort().slice(0, 12).join(", ")}`);
return { map, errors, info: { frameKit: frameKit.size, dead } };
}

// ── run by hand ──────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { map, errors, info } = buildSystemMap();
  const { counts } = map;
  if (process.argv.includes("--json")) { console.log(JSON.stringify(map, null, 1)); process.exit(errors.length ? 1 : 0); }
  // --part <id>: everything the map knows about ONE part (what it holds, its files, what it needs and what needs it).
  // The writers of docs/system/<id>.md and the team's agents start from this.
  const pi = process.argv.indexOf("--part");
  if (pi > 0) {
    const p = map.parts.find((x) => x.id === process.argv[pi + 1]);
    if (!p) { console.error("no part has the id " + process.argv[pi + 1] + ". The ids: " + map.parts.map((x) => x.id).join(" ")); process.exit(1); }
    const name = (id) => { const x = map.parts.find((y) => y.id === id); return x ? x.id + " (" + x.label + ")" : id; };
    const line = (e, other) => name(other) + (e[2] ? " — " + e[2] : "");
    console.log(JSON.stringify({ ...p, files: Object.keys(map.fileOwners || {}).filter((k) => map.fileOwners[k] === p.id).sort(),
      needs: map.edges.filter((e) => e[0] === p.id).map((e) => line(e, e[1])), needed_by: map.edges.filter((e) => e[1] === p.id).map((e) => line(e, e[0])),
      page: "docs/system/" + p.id + ".md" }, null, 1));
    process.exit(0);
  }
  if (errors.length) {
    console.error(`check:system-map — ${errors.length} thing${errors.length === 1 ? "" : "s"} in the app ${errors.length === 1 ? "is" : "are"} not right on the System map:\n`);
    for (const e of errors) console.error("  - " + e);
    console.error("\nEach part is declared in lib/system-map-parts.mjs: file the new thing under the part it belongs to (or add a part).");
    process.exit(1);
  }
  if (!process.argv.includes("--check")) {
    let col = "", group = "";
    for (const p of map.parts) {
      if (p.col !== col || p.group !== group) { col = p.col; group = p.group; console.log("\n" + group.toUpperCase()); }
      const m = p.members || {}, has = [m.files && m.files + " file" + (m.files === 1 ? "" : "s"), m.tables && m.tables.length + " table" + (m.tables.length === 1 ? "" : "s"), m.functions && m.functions.join(" "), m.crons && m.crons.join(" "), m.workflows && m.workflows.length + " workflows", m.hosts && m.hosts.length + " host" + (m.hosts.length === 1 ? "" : "s"), m.launchd].filter(Boolean).join(", ");
      const needs = map.edges.filter((e) => e[0] === p.id).map((e) => e[1]);
      console.log("  " + p.label + (has ? "  [" + has + "]" : "") + (needs.length ? "  -> " + needs.map((id) => map.parts.find((x) => x.id === id).label).join("; ") : ""));
    }
    console.log("");
  }
  console.log(`check:system-map ok — ${counts.parts} parts, ${counts.pages} of them with a page saying how it works, ${counts.lines} lines; every one of ${counts.tables} tables, ${counts.functions} background functions, ${counts.schedules} schedules, ${counts.workflows} workflows and ${counts.hosts} outside hosts is on the map (${counts.files} app files read, ${info.frameKit} shared components filed under the app frame, ${info.dead} unreachable files left out).`);
}
