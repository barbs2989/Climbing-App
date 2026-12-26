#!/usr/bin/env node
// PUBLISHED TIMES (the route's stored `timing`, printed as its own tiles) against Full trip time and TRIP PROFILE
// (planTimes()). Snapshot only:  SNAP=<folder> OUT=<file> node audits/trip-time-mentions/published-vs-printed.mjs
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib";
import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { build } from "esbuild";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."); const j = p => JSON.stringify(path.join(ROOT, p));
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-pvp-")), "b.cjs");
await build({ stdin: { contents: `export { planTimes } from ${j("lib/planTimes.js")};export { tripProfile } from ${j("lib/tripProfile.js")};export { tripLegGeometry } from ${j("lib/tripLegs.js")};export { dbRouteToCamel } from ${j("lib/db-route-row.js")};`, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "silent" });
const A = createRequire(import.meta.url)(out); const SNAP = process.env.SNAP || "snap";
const PLAN = process.env.PLAN ? new Map(JSON.parse(fs.readFileSync(process.env.PLAN, "utf8")).map(p => [p.id, p])) : null;
const patched = r => { const p = PLAN && PLAN.get(r.id); if (!p) return r; const n = { ...r, ...p.set }; for (const e of p.text_edits || []) if (typeof n[e.col] === "string") n[e.col] = n[e.col].replace(e.find, e.replace); return n; };
const ix = JSON.parse(fs.readFileSync(SNAP + "/index.json", "utf8")); const rd = x => Math.round(x * 10) / 10;
const den = { withTiming: 0, anyLeg: 0 }, diff = { approach: [], summit: [], descent: [], total: [] }, shape = {};
for (const v of Object.values(ix.states)) for (const p of v.parts) { const part = JSON.parse(zlib.gunzipSync(fs.readFileSync(SNAP + "/" + p.file)));
  for (const r0 of part.routes) { const r = patched(r0); const tm = r.timing; if (!tm || typeof tm !== "object") continue; if (![tm.approachTimeHrs, tm.summitTimeHrs, tm.descentTimeHrs, tm.totalHrs].some(x => x != null)) continue; den.withTiming++;
    const P = A.planTimes(A.dbRouteToCamel(r)); const whole = !!P.publishedIsWholeDay;
    const pairs = { approach: [tm.approachTimeHrs, whole ? null : P.hikeH], summit: [tm.summitTimeHrs, P.techH], descent: [tm.descentTimeHrs, whole ? null : P.downH], total: [tm.totalHrs, P.tripH] };
    const sh = P.publishedIsWholeDay ? "wholeDay" : P.pushInclDescent ? "push" : P.summitDayFromCamp ? "camp" : P.derivedHoldsDescent ? "derived" : P.legsStored ? "legs" : "lone";
    let any = false; for (const [k, [st, pr]] of Object.entries(pairs)) { if (st == null || pr == null) continue; if (Math.abs(st - pr) > 0.25) { any = true; diff[k].push({ id: r.id, area_id: r.area_id, name: r.name, shape: sh, stored: st, printed: rd(pr), timing: { a: tm.approachTimeHrs, s: tm.summitTimeHrs, d: tm.descentTimeHrs, t: tm.totalHrs }, P: { hike: rd(P.hikeH), tech: rd(P.techH), down: rd(P.downH), trip: rd(P.tripH) }, days: r.itinerary && r.itinerary.days ? r.itinerary.days.length : 0 }); } }
    if (any) { den.anyLeg++; shape[sh] = (shape[sh] || 0) + 1; } } }
console.log(den, Object.fromEntries(Object.entries(diff).map(([k, a]) => [k, a.length])), shape);
for (const k of Object.keys(diff)) { const by = {}; for (const x of diff[k]) by[x.shape] = (by[x.shape] || 0) + 1; console.log(k, by); for (const x of diff[k].filter((_, i) => i % Math.max(1, Math.floor(diff[k].length / 5)) === 0).slice(0, 5)) console.log("  ", x.id, x.shape, "stored", x.stored, "printed", x.printed, JSON.stringify(x.timing), JSON.stringify(x.P), "days", x.days); }
fs.writeFileSync(process.env.OUT || "published-vs-printed.json", JSON.stringify({ den, diff }, null, 1));
