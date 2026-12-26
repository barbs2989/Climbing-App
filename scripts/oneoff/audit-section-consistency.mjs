// Which SECTIONS does a route page draw, per discipline, and does every route of one discipline draw the same ones?
// Reads the nightly static snapshot (no database): download <pages>/states/index.json and every part into a folder.
//   node scripts/oneoff/audit-section-consistency.mjs <snapshot dir> OUT.json [perGroup=120] [IDS=a,b DUMP=dir]
// For each discipline (crag ones split single / multi pitch) it renders real climbs - half picked at random, half
// the most filled - on every tab, lists the section headings each page draws, and reports every heading that some
// climbs of the group draw and others do not. A heading at 100% is consistent; one in between is a section that
// appears only with data (or a rule to write down). Also counts what a climber needs to FIND a climb.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const ROOT = process.cwd(), [DIR, outF, perArg] = process.argv.slice(2), PER = Number(perArg) || 120;
const req = createRequire(import.meta.url), React = req("react"), { renderToStaticMarkup } = req("react-dom/server");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const dir = fs.mkdtempSync(path.join(ROOT, ".cm-sections-"));
process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
fs.writeFileSync(dir + "/e.js", `export {default as Page} from ${JSON.stringify(ROOT + "/RouteDetail.jsx")};export {dbRouteToCamel} from ${JSON.stringify(ROOT + "/lib/db-route-row.js")};export {enrichRoute,EmergencyRescueCard,C,catOf} from ${JSON.stringify(ROOT + "/ClimbMatchCore.jsx")};export {default as Aspect} from ${JSON.stringify(ROOT + "/src/components/AspectSunPanel.tsx")};export {default as Icon} from ${JSON.stringify(ROOT + "/src/components/ActionIcon.tsx")};export {default as CrowdsPanel} from ${JSON.stringify(ROOT + "/src/components/CrowdsPanel.tsx")};export {default as PartnerRequirementsPanel} from ${JSON.stringify(ROOT + "/src/components/PartnerRequirementsPanel.tsx")};export {walkInOf,parkingOf} from ${JSON.stringify(ROOT + "/lib/areaInherit.js")};export {isAreaCrumb} from ${JSON.stringify(ROOT + "/lib/locationText.js")};export {isFillerApproach} from ${JSON.stringify(ROOT + "/lib/fillerText.js")};`);
await build({ entryPoints: [dir + "/e.js"], outfile: dir + "/b.mjs", bundle: true, format: "esm", platform: "node", jsx: "automatic", define: { "import.meta.env": "{}" }, external: ["react", "react/jsx-runtime", "react-dom", "react-dom/server", "@tanstack/react-query"], logLevel: "error" });
globalThis.WebSocket ??= class {};
console.error = () => {};
const M = await import(pathToFileURL(dir + "/b.mjs").href), { Page, dbRouteToCamel, enrichRoute, C, catOf } = M;
const TABS = ["overview", "planner", "forecast", "conditions", "safety", "partners", "photos"], noop = () => {}, h = React.createElement;
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const panels = (route) => { const r = enrichRoute(route), m = route._dbArea; return { partnerReqPanel: h(M.PartnerRequirementsPanel, { route: r, C, ActionIcon: M.Icon, onEdit: noop }), condPanels: h(M.Aspect, { route: r, sunReports: {}, onSuggestSun: noop }), safetyPanels: m ? h(M.EmergencyRescueCard, { route: r, mountain: m }) : null, crowdsEl: h(M.CrowdsPanel, { route: r, C, ActionIcon: M.Icon }) }; };
const draw = (route, tab) => { try { return renderToStaticMarkup(h(QueryClientProvider, { client: qc }, h(Page, { route, initialSubTab: tab, onBack: noop, onSubTab: noop, contribs: [], myReports: [], connections: [], comments: {}, hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {}, crewsForRoute: [], myStars: {}, presence: null, ...panels(route) }))); } catch (e) { return "CRASH " + e.message; } };
const text = (s) => s.replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); // &amp; last, so "&amp;#x27;" is not unescaped twice
const heads = (html) => [...html.matchAll(/role="heading" aria-level="2"[^>]*>(.*?)<\/span>/g)].map((m) => text(m[1])).filter(Boolean);

// ── load the snapshot ──
const areas = new Map(), routes = [];
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json.gz"))) { const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f)))); for (const a of j.areas || []) areas.set(a.id, a); for (const r of j.routes || []) routes.push(r); }
const chain = (id) => { const c = []; let a = areas.get(id), n = 0; while (a && n++ < 8) { c.push(a); a = areas.get(a.parent_id); } return c; };
const camel = (raw) => { const c = chain(raw.area_id); let ar = null; for (let i = c.length - 1; i >= 0; i--) ar = { ...c[i], parent: ar }; return dbRouteToCamel({ ...raw, areas: ar }); };
const filled = (r) => Object.values(r).filter((v) => v != null && v !== "" && !(Array.isArray(v) && !v.length)).length;
let seed = 20261225; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const CRAG = new Set(["sport", "trad", "toprope", "bouldering", "aid"]);
const groupOf = (r) => { const d = r.discipline; if (!d) return null; if (["sport", "trad", "aid"].includes(d)) return d + (Number(r.pitches) > 1 ? " multi-pitch" : " single-pitch"); return d; };

if (process.env.IDS && process.env.DUMP) { for (const id of process.env.IDS.split(",")) { const raw = routes.find((r) => r.id === id); if (!raw) { console.log("no", id); continue; } const m = camel(raw); fs.writeFileSync(path.join(process.env.DUMP, id + ".html"), "<!doctype html><meta charset=utf8><meta name=viewport content='width=device-width'><body style='margin:0;background:#0d1117;max-width:520px'>" + ["overview", "planner"].map((t) => draw(m, t)).join("<hr>")); fs.writeFileSync(path.join(process.env.DUMP, id + ".txt"), TABS.map((t) => "\n=== " + t + "\n" + draw(m, t).replace(/<[^>]*>/g, "\n").replace(/\n+/g, "\n")).join("")); } process.exit(0); }

const byG = {}; for (const r of routes) { const g = groupOf(r); if (g) (byG[g] ??= []).push(r); }
const out = { generated: new Date().toISOString(), total: routes.length, perGroup: PER, groups: {}, find: {}, crash: [] };
for (const [g, list] of Object.entries(byG).sort()) {
  const top = [...list].sort((a, b) => filled(b) - filled(a)).slice(0, Math.floor(PER / 2)), seen = new Set(top.map((r) => r.id)), pick = [...top];
  while (pick.length < Math.min(PER, list.length)) { const r = list[Math.floor(rnd() * list.length)]; if (!seen.has(r.id)) { seen.add(r.id); pick.push(r); } }
  const G = (out.groups[g] = { catalog: list.length, rendered: pick.length, tabs: {}, layouts: {} });
  for (const raw of pick) {
    const m = camel(raw), lay = catOf(m); G.layouts[lay] = (G.layouts[lay] || 0) + 1;
    for (const t of TABS) { const html = draw(m, t); if (html.startsWith("CRASH")) { out.crash.push([raw.id, t, html.slice(0, 200)]); continue; }
      const T = (G.tabs[t] ??= { n: 0, heads: {}, order: {} }); T.n++; const hs = heads(html);
      for (const x of new Set(hs)) { const H = (T.heads[x] ??= { n: 0, without: [] }); H.n++; }
      for (const [x, H] of Object.entries(T.heads)) if (!hs.includes(x) && H.without.length < 3) H.without.push(raw.id);
      raw.__h ??= {}; raw.__h[t] = hs; }
  }
  // a heading first met late has no "without" samples for the earlier climbs: fill them now
  for (const t of TABS) { const T = G.tabs[t]; if (!T) continue; for (const [x, H] of Object.entries(T.heads)) if (H.n < T.n && H.without.length < 3) for (const raw of pick) { if (H.without.length >= 3) break; if (raw.__h && raw.__h[t] && !raw.__h[t].includes(x) && !H.without.includes(raw.id)) H.without.push(raw.id); }
    for (const H of Object.values(T.heads)) if (H.n === T.n) delete H.without; }
  console.log(g, list.length, "rendered", pick.length);
}

// ── can a climber FIND the climb? whole catalog, crag climbs and mountain climbs apart ──
const has = (v) => v != null && String(v).trim() !== "";
for (const raw of routes) { const d = raw.discipline; if (!d) continue; const F = (out.find[d] ??= { n: 0 }), add = (k) => { F[k] = (F[k] || 0) + 1; }; F.n++;
  const c = chain(raw.area_id), a = c[0] || {}, m = { _dbArea: null };
  let ar = null; for (let i = c.length - 1; i >= 0; i--) ar = { ...c[i], parent: ar };
  const cam = dbRouteToCamel({ id: raw.id, name: raw.name, discipline: d, area_id: raw.area_id, areas: ar }); m._dbArea = cam._dbArea;
  const walk = M.walkInOf(m), park = M.parkingOf(m), wps = Array.isArray(raw.waypoints) ? raw.waypoints : [];
  if (has(a.lat) && has(a.lng)) add("place on the map (its crag or peak has a coordinate)");
  if (has(raw.lat) && has(raw.lng)) add("the climb's own coordinate");
  if (park && (has(park.lat) || has(park.parkingLat))) add("a parking pin (its own crag's or the crag above)"); else if (wps.some((w) => w && w.type === "Trailhead") || (raw.approach_logistics && has(raw.approach_logistics.trailhead))) add("a trailhead (pin or name)");
  if (walk) add("a walk-in written for its crag");
  const ownAppr = has(raw.approach) && !M.isFillerApproach(raw.approach);
  if (has(raw.approach) && !ownAppr) add("(a stock approach sentence, read as nothing on file)");
  if (ownAppr) add("an approach written on the climb");
  if (Array.isArray(raw.approach_variants) && raw.approach_variants.some(Boolean)) add("ways in as cards (the Zig Zag look)");
  if (walk || ownAppr || (Array.isArray(raw.approach_variants) && raw.approach_variants.some(Boolean))) add("ANY description of the way in");
  if (has(a.approach_min) || (walk && walk.approachMin != null)) add("walk-in minutes");
  if (has(raw.location) && !M.isAreaCrumb(raw.location, m)) add("where it starts on the wall, in words");
  if (has(raw.description) || has(raw.overview)) add("a description");
  if (raw.road || (raw.approach_logistics && has(raw.approach_logistics.directions))) add("driving directions on the climb");
  if (has(a.parking_note) || (park && has(park.note))) add("a parking note");
}
fs.writeFileSync(outF, JSON.stringify(out, null, 1));
console.log("crashes", out.crash.length, "→", outF);
