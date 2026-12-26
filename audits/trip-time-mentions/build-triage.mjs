import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib"; import { createRequire } from "node:module"; import { build } from "esbuild";
const ROOT = process.cwd(); const j = p => JSON.stringify(path.join(ROOT, p));
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-tt-")), "b.cjs");
await build({ stdin: { contents: `export { planTimes } from ${j("lib/planTimes.js")};export { dbRouteToCamel } from ${j("lib/db-route-row.js")};`, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "silent" });
const A = createRequire(import.meta.url)(out);
const T = process.env.CLAUDE_JOB_DIR + "/tmp/"; const c = JSON.parse(fs.readFileSync(T + "census.json", "utf8"));
const want = new Map(); const add = (id) => { if (!want.has(id)) want.set(id, { mentions: [], structured: [] }); return want.get(id); };
for (const r of c.prose) add(r.id).mentions.push(...r.mentions.map(m => ({ col: m.col, kind: m.kind, said: m.said, against: m.shownHrs, sentence: m.sentence })));
for (const r of c.planVsTrip) add(r.id).structured.push(`the plan's day hours add to ${r.planHrs[0]}${r.planHrs[1] !== r.planHrs[0] ? "-" + r.planHrs[1] : ""} over ${r.days} day(s); Full trip time prints ${r.shown.total}`);
for (const r of c.variantVsApproach) add(r.id).structured.push(`way in "${r.variant}" says ${r.hours} hours; the Approach tile prints ${r.shown.approach}`);
const EXTRA = process.env.EXTRA_IDS ? JSON.parse(fs.readFileSync(process.env.EXTRA_IDS, "utf8")) : null; if (EXTRA) { want.clear(); for (const id of EXTRA) add(id); }
const ix = JSON.parse(fs.readFileSync(T + "snap/index.json", "utf8")); const items = []; const rows = {};
const strs = (v, acc = []) => { if (typeof v === "string") acc.push(v); else if (Array.isArray(v)) v.forEach(x => strs(x, acc)); else if (v && typeof v === "object") Object.values(v).forEach(x => strs(x, acc)); return acc; };
for (const v of Object.values(ix.states)) for (const p of v.parts) { const part = JSON.parse(zlib.gunzipSync(fs.readFileSync(T + "snap/" + p.file))); const areas = new Map((part.areas || []).map(a => [a.id, a]));
  for (const r of part.routes) { const w = want.get(r.id); if (!w) continue; rows[r.id] = r; const P = A.planTimes(A.dbRouteToCamel(r)); const whole = !!P.publishedIsWholeDay; const rd = x => Math.round(x * 10) / 10;
    const cols = EXTRA ? ["approach", "descent_text", "descent", "overview", "bivy"] : [...new Set(w.mentions.map(m => m.col.split(".")[0]))]; const texts = {}; for (const k of cols) { const t = k === "waypoints" ? (r.waypoints || []).map(x => `${x.type} ${x.name}: ${[x.note, x.directions].filter(Boolean).join(" ")}`).join("\n") : strs(r[k]).join("\n"); texts[k] = t.slice(0, 2500); }
    const ar = areas.get(r.area_id);
    items.push({ id: r.id, area_id: r.area_id, name: r.name, area: ar ? ar.name : null, state: (part.state && (part.state.name || part.state.slug || part.state.id)) || p.file.replace(/-\d+\.json\.gz$/, ""), discipline: r.discipline, grade: r.grade, pitches: r.pitches, gain_ft: r.gain_ft, dist_km: r.dist_km,
      shown: { approach: whole ? 0 : rd(P.hikeH), climb: rd(P.techH), descent: whole ? 0 : rd(P.downH), total: rd(P.tripH), up: rd(P.totalH) }, wholeDay: whole,
      shownFrom: { approach: P.storedApproachH != null ? "stored" : P.loneApproachH != null && P.hikeH <= P.loneApproachH + 1e-6 ? "stored" : "modelled", climb: P.hasPublishedSummitH || P.hasDerivedSummitH ? "stored" : "modelled", descent: P.storedDescentH != null && !(P.downH > P.storedDescentH + 0.05) ? "stored" : P.storedDescentH != null ? "stored descent lengthened by the model" : "modelled", total: whole ? "stored" : (r.timing && r.timing.totalHrs != null ? "stored legs (stored total " + r.timing.totalHrs + ")" : "sum of the legs") },
      timing: r.timing ? Object.fromEntries(Object.entries(r.timing).filter(([k, x]) => x != null && k !== "sectionBreakdown")) : null,
      plan: r.itinerary && Array.isArray(r.itinerary.days) ? r.itinerary.days.map(d => ({ title: d.title, hours: d.hours, miles: d.miles, gainFt: d.gainFt })) : null,
      waysIn: Array.isArray(r.approach_variants) ? r.approach_variants.map(x => ({ name: x.name, hours: x.hours })) : null,
      mentions: w.mentions, structured: w.structured, texts }); } }
if (EXTRA) { fs.writeFileSync(T + "pvp-rows.json", JSON.stringify(Object.fromEntries(items.map(x => [x.id, x])))); console.log("extra rows", items.length); process.exit(0); }
items.sort((a, b) => a.id < b.id ? -1 : 1); items.forEach((x, i) => x.i = i);
fs.writeFileSync(T + "triage-rows.json", JSON.stringify(rows)); fs.mkdirSync(T + "triage", { recursive: true });
const B = 18; for (let b = 0; b * B < items.length; b++) fs.writeFileSync(T + `triage/in-${String(b).padStart(2, "0")}.json`, JSON.stringify(items.slice(b * B, b * B + B), null, 1));
console.log(items.length, "routes", Math.ceil(items.length / B), "batches"); const st = {}; items.forEach(x => st[x.state] = (st[x.state] || 0) + 1); console.log(st);
