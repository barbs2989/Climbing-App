// DOES "WHERE DID YOU CAMP?" OFFER EVERY ROUTE'S CAMPS? Read-only census (service key).
//
// The log form's camp chips are campSites(route) in campsMainFirst order, asked only when
// campingGate(route) is true: the same three functions the Planner's CAMPING & BIVY list reads.
// So the two cannot list different camps for one route. What CAN go wrong is the data under them,
// and this counts each way, with the app's own functions (bundled, never copied):
//   A  camps stored on a route the gate leaves out: the list and the question are both hidden
//   B  a trip plan of 2+ days on a gated route with NO camp to pick (only "Somewhere else")
//   C  a chip with no name, or two chips on one route that read as one place
//   D  a camp a climber TYPED in a log (climb_logs.camp_names) that the route's list lacks
//   E  a logged camp name that no longer matches any chip (the list was renamed under it)
//   node scripts/audit-log-camp-choices.mjs [--json out.json] [--verbose]
import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { selectAll, requireServiceKey } from "./lib/supabase-env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const VERBOSE = argv.includes("--verbose");
const JSON_OUT = (() => { const i = argv.indexOf("--json"); return i >= 0 ? argv[i + 1] : null; })();

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-logcamps-")), "bundle.cjs");
await build({
  stdin: { contents: `export { campSites, campingGate, campsMainFirst, samePlaceCamp } from "./RouteDetail.jsx"; export { dbRouteToCamel } from "./lib/db.js"; export { ROUTE_AREA_EMBED } from "./lib/offlineRows.js";`, resolveDir: ROOT, loader: "js" },
  bundle: true, format: "cjs", platform: "node", jsx: "automatic",
  loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" },
  outfile: out, logLevel: "error",
});
const { campSites, campingGate, campsMainFirst, samePlaceCamp, dbRouteToCamel, ROUTE_AREA_EMBED } = createRequire(import.meta.url)(out);

requireServiceKey();
const lc = (v) => String(v == null ? "" : v).trim().toLowerCase();
// Every route that could list a camp or be asked about one: a stored site, a Campsite pin, or a trip plan.
// IDS FIRST, ROWS BY ID: one filter over all three at once is a whole-table scan the database refuses
// (HTTP 500 on the first run), and so is reading full rows through any of them. audit:camp-pins reads
// its routes the same way.
const scan = (filter) => selectAll("routes", "id", filter, { pageSize: 1000 });
const ids = [...new Set([
  ...await scan("bivy=not.is.null"),
  ...await scan(`waypoints=cs.${encodeURIComponent('[{"type":"Campsite"}]')}`),
  ...await scan("itinerary=not.is.null"),
].map((r) => r.id))];
const rows = [];
for (let i = 0; i < ids.length; i += 20) {
  const chunk = ids.slice(i, i + 20).map((x) => `"${x}"`).join(",");
  rows.push(...await selectAll("routes", ROUTE_AREA_EMBED, `id=in.(${encodeURIComponent(chunk)})`, { pageSize: 100 }));
}
if (rows.length !== ids.length) { console.log(`FAIL: matched ${ids.length} routes but read ${rows.length}: a partial read is not a census`); process.exit(1); }
const logs = await selectAll("climb_logs", "id,route_id,nights_out,camp_names", "camp_names=not.is.null", { pageSize: 1000 });

const chipsOf = (route) => {
  const cs = campSites(route), listed = [];
  for (const i of campsMainFirst(cs, null)) {
    const n = String((cs[i] && cs[i].name) || "").trim();
    if (n && !listed.some((l) => l.toLowerCase() === n.toLowerCase())) listed.push(n);
  }
  return { cs, listed };
};
const A = [], B = [], C = [], D = [], E = [];
let gated = 0, withChips = 0, chips = 0, multiDay = 0;
const byId = new Map();
for (const r of rows) {
  const route = dbRouteToCamel(r);
  const { cs, listed } = chipsOf(route);
  const gate = !!campingGate(route);
  byId.set(r.id, { listed, gate });
  const days = route.itinerary && Array.isArray(route.itinerary.days) ? route.itinerary.days.length : 0;
  if (!gate) { if (cs.length) A.push({ id: r.id, name: r.name, camps: cs.map((s) => s.name) }); continue; }
  gated++;
  if (days >= 2) multiDay++;
  if (listed.length) { withChips++; chips += listed.length; }
  if (days >= 2 && !listed.length) B.push({ id: r.id, name: r.name, days });
  if (cs.some((s) => !String((s && s.name) || "").trim())) C.push({ id: r.id, name: r.name, why: "a camp with no name" });
  // A hidden stub says "this pin is a second name for a camp already listed"; a listed row under the
  // stub's own name contradicts it, and draws the place twice (Colchuck Lake, 2026-12-25).
  const stubs = new Set((Array.isArray(r.bivy) ? r.bivy : []).filter((x) => x && lc(x.role) === "hidden").map((x) => lc(x.name)));
  for (const x of (Array.isArray(r.bivy) ? r.bivy : [])) if (x && lc(x.role) !== "hidden" && stubs.has(lc(x.name)))
    C.push({ id: r.id, name: r.name, why: `listed AND hidden: "${x.name}"` });
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++)
    if (cs[i].elev != null && cs[j].elev != null && samePlaceCamp({ name: cs[i].name, elev: cs[i].elev }, { name: cs[j].name, elev: cs[j].elev }))
      C.push({ id: r.id, name: r.name, why: `one place twice: "${cs[i].name}" / "${cs[j].name}"` });
}
for (const l of logs) {
  const names = (Array.isArray(l.camp_names) ? l.camp_names : []).map((n) => String(n || "").trim()).filter(Boolean);
  if (!names.length) continue;
  const rt = byId.get(l.route_id);
  for (const n of names) {
    if (!rt) { E.push({ log: l.id, route: l.route_id, camp: n, why: "the route lists no camp at all" }); continue; }
    if (!rt.listed.some((x) => lc(x) === lc(n))) D.push({ log: l.id, route: l.route_id, camp: n, listed: rt.listed });
  }
}
console.log(`routes read                         : ${rows.length} (a stored site, a Campsite pin or a trip plan)`);
console.log(`asked "Where did you camp?"          : ${gated}  (${multiDay} with a trip plan of 2+ days)`);
console.log(`  with camps to pick                : ${withChips}  (${chips} chips)`);
console.log(`A camps stored, question not asked  : ${A.length}`);
console.log(`B 2+ day plan, nothing to pick      : ${B.length}`);
console.log(`C unnamed or doubled chip           : ${C.length}`);
console.log(`logs that name a camp               : ${logs.length}`);
console.log(`D typed camp the list lacks         : ${D.length}`);
console.log(`E logged camp on a route with none  : ${E.length}`);
if (VERBOSE) for (const [k, v] of Object.entries({ A, B, C, D, E })) for (const x of v) console.log(k, JSON.stringify(x));
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ at: new Date().toISOString(), rows: rows.length, gated, multiDay, withChips, chips, A, B, C, D, E }, null, 1));
