// Which stored route facts never reach the route page? Per LEAF PATH (approach_logistics.trailheadPass, not just the
// column), every state, mountain and crag climbs apart. check:field-renders asks the same per column, on Washington.
//   node scripts/oneoff/sweep-stored-but-not-shown.mjs PICK.json OUT.json [shard/of]
// PICK.json: { rows: {id: raw row + _chain (its area, then each parent)}, counts: {"mtn|path": n} }.
// Text is matched on runs of words with the digits dropped, so a unit conversion is not a miss. A second render with
// every closed fold open (useState(false) -> true) tells "behind a toggle" from "nowhere".
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const ROOT = process.cwd(), [pickF, outF, shard = "0/1"] = process.argv.slice(2), [si, sn] = shard.split("/").map(Number);
const req = createRequire(import.meta.url), React = req("react"), { renderToStaticMarkup } = req("react-dom/server");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const dir = fs.mkdtempSync(path.join(ROOT, ".cm-sweep-"));
process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
fs.writeFileSync(dir + "/e.js", `export {default as Page} from ${JSON.stringify(ROOT + "/RouteDetail.jsx")};export {dbRouteToCamel} from ${JSON.stringify(ROOT + "/lib/db-route-row.js")};export {enrichRoute,EmergencyRescueCard,C} from ${JSON.stringify(ROOT + "/ClimbMatchCore.jsx")};export {default as Aspect} from ${JSON.stringify(ROOT + "/src/components/AspectSunPanel.tsx")};export {default as Icon} from ${JSON.stringify(ROOT + "/src/components/ActionIcon.tsx")};export {CrowdsPanel,PartnerRequirementsPanel} from ${JSON.stringify(ROOT + "/EnrichmentPanels.jsx")};`);
fs.writeFileSync(dir + "/shim.js", `import R from "react-real";export * from "react-real";export default new Proxy(R,{get:(t,k)=>k==="useState"?useState:t[k]});export function useState(i){return R.useState(globalThis.__OPEN&&i===false?true:i);}`);
// With every useState(false) forced open, pop-ups mount too: a portal draws nothing here, and `document` is a stub
// for that pass only, so the folds of the page itself can be read.
fs.writeFileSync(dir + "/dom.js", `export function createPortal(){return null;}export function flushSync(f){return f();}export default {createPortal,flushSync};`);
const DOC = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "body" || k === "documentElement" ? DOC : k === "style" ? {} : DOC), apply: () => null });
await build({ entryPoints: [dir + "/e.js"], outfile: dir + "/b.mjs", bundle: true, format: "esm", platform: "node", jsx: "automatic", define: { "import.meta.env": "{}" }, external: ["react/jsx-runtime", "react-dom/server", "@tanstack/react-query"], logLevel: "error",
  plugins: [{ name: "r", setup(b) { b.onResolve({ filter: /^react$/ }, () => ({ path: dir + "/shim.js" })); b.onResolve({ filter: /^react-real$/ }, () => ({ path: "react", external: true })); b.onResolve({ filter: /^react-dom$/ }, () => ({ path: dir + "/dom.js" })); } }] });
globalThis.WebSocket ??= class {};
console.error = () => {};
const { Page, dbRouteToCamel, enrichRoute, EmergencyRescueCard, C, Aspect, Icon, CrowdsPanel, PartnerRequirementsPanel } = await import(pathToFileURL(dir + "/b.mjs").href);
const TABS = ["overview", "planner", "forecast", "conditions", "safety", "partners", "photos"], noop = () => {};
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
// The panels App builds and hands to the page (ClimbMatch.jsx): the page alone would call their columns unshown.
const h = React.createElement;
const panels = (route, tab) => { const r = enrichRoute(route), m = route._dbArea; return { partnerReqPanel: h(PartnerRequirementsPanel, { route: r, C, ActionIcon: Icon }), condPanels: h(Aspect, { route: r, sunReports: {}, onSuggestSun: noop }), safetyPanels: m ? h(EmergencyRescueCard, { route: r, mountain: m }) : null, crowdsPanel: tab === "planner" ? h(CrowdsPanel, { route: r, C, ActionIcon: Icon }) : null }; };
const draw = (route, tab) => { if (globalThis.__OPEN) globalThis.document = DOC; else delete globalThis.document; try { return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: qc }, React.createElement(Page, { route, initialSubTab: tab, onBack: noop, onSubTab: noop, contribs: [], myReports: [], connections: [], comments: {}, hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {}, crewsForRoute: [], myStars: {}, presence: null, ...panels(route, tab) }))); } catch (e) { return "CRASH " + e.message; } };
const words = (s) => " " + String(s).replace(/<[^>]*>/g, " ").replace(/&[#a-z0-9]+;/gi, " ").replace(/[’']/g, "").toLowerCase().replace(/[^a-zà-ÿ]+/g, " ").trim() + " ";
const camel = (raw) => { const c = raw._chain || []; let areas = null; for (let i = c.length - 1; i >= 0; i--) areas = { ...c[i], parent: areas }; const r = { ...raw, areas }; delete r._chain; const m = dbRouteToCamel(r); return m; };
const leaves = function* (o, p = []) { if (typeof o === "string") { if (o.trim()) yield [p, o]; } else if (typeof o === "number") yield [p, o]; else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) yield* leaves(v, p.concat(k)); };
const SKIP = new Set(["gpx", "elev_pts", "name_search", "id", "area_id", "sort_order", "_chain", "created_at", "updated_at"]);
const CRAG = new Set(["sport", "trad", "toprope", "bouldering", "aid"]);
const { rows } = JSON.parse(fs.readFileSync(pickF)), res = {}, crash = [];
const ONLY = process.env.IDS ? process.env.IDS.split(",") : null; // IDS=a,b DUMP=dir: write those climbs' page text, all folds open
const ids = ONLY ? ONLY.filter((i) => rows[i]) : Object.keys(rows).filter((_, i) => i % sn === si);
if (ONLY && process.env.DUMP) { for (const id of ids) { globalThis.__OPEN = true; fs.writeFileSync(path.join(process.env.DUMP, id + ".txt"), TABS.map((t) => "\n=== " + t + "\n" + draw(camel(rows[id]), t).replace(/<[^>]*>/g, "\n").replace(/\n+/g, "\n")).join("")); fs.writeFileSync(path.join(process.env.DUMP, id + ".json"), JSON.stringify(rows[id], null, 1)); } process.exit(0); }
for (const id of ids) {
  const raw = rows[id], route = camel(raw), g = CRAG.has(raw.discipline) ? "crag" : "mtn";
  globalThis.__OPEN = false; const pages = TABS.map((t) => draw(route, t)); pages.forEach((h, i) => { if (h.startsWith("CRASH")) crash.push([id, TABS[i], h.slice(0, 160)]); });
  const shut = pages.map(words); let open = null;
  for (const [col, v] of Object.entries(raw)) if (!SKIP.has(col)) for (const [p, val] of leaves(v, [col])) {
    if (typeof val !== "string") continue;
    const w = words(val).trim().split(" ").filter(Boolean); if (!w.length || (w.length === 1 && w[0].length < 4)) continue;
    const runs = []; const n = Math.min(4, w.length); for (let i = 0; i + n <= w.length; i += n) runs.push(" " + w.slice(i, i + n).join(" ") + " ");
    const share = (ps) => runs.filter((r) => ps.some((x) => x.includes(r))).length / runs.length;
    let s = share(shut), how = "shown";
    if (s < 0.7) { if (!open) { globalThis.__OPEN = true; open = TABS.map((t, i) => { const h2 = draw(route, t); if (h2.startsWith("CRASH")) crash.push([id, t + " (folds open)", h2.slice(0, 160)]); return words(h2); }); globalThis.__OPEN = false; delete globalThis.document; } const o = share(open); how = o >= 0.7 ? "fold" : Math.max(s, o) >= 0.2 ? "part" : "none"; }
    const key = g + "|" + p.map((x) => (/^\d+$/.test(x) ? "*" : x)).join("."), R = (res[key] ??= { shown: 0, fold: 0, part: 0, none: 0, ex: [] });
    R[how]++; if (how === "none" || how === "part") { if (R.ex.length < 4) R.ex.push([id, raw.discipline, how, val.slice(0, 160)]); }
  }
}
fs.writeFileSync(outF, JSON.stringify({ res, crash, n: ids.length }));
