// Census: every peak page whose ACROSS EVERY ROUTE HERE panel says "N of M routes give a distance / a figure".
// Reads only. node scripts/oneoff/census-summit-briefing-gaps.mjs [out.json]
import "../lib/load-env.mjs";
import fs from "node:fs";
import { selectAll, selectAllIn, requireServiceKey } from "../lib/supabase-env.mjs";
import { effDistKm } from "../../lib/outing.js";
const key = requireServiceKey();
const FAM = ["alpine", "mountaineering", "scrambling", "ice", "mixed"];
const fam = await selectAll("routes", "id,area_id", `discipline=in.(${FAM.join(",")})`, { key, pageSize: 1000 });
const areaIds = [...new Set(fam.map(r => r.area_id).filter(Boolean))];
console.error("family routes", fam.length, "areas", areaIds.length);
const all = await selectAllIn("routes", "id,name,area_id,discipline,grade,dist_km,gain_ft,high_point_ft,outing_shape,itinerary", "area_id", areaIds, { key, pageSize: 1000 });
const by = {};
for (const r of all) (by[r.area_id] ||= []).push(r);
const pos = v => Number.isFinite(Number(v)) && Number(v) > 0;
const out = [];
for (const [aid, rs] of Object.entries(by)) {
  if (rs.length < 2) continue;
  if (rs.filter(r => FAM.includes(r.discipline)).length * 2 < rs.length) continue;
  const noDist = rs.filter(r => !pos(effDistKm(r))), noGain = rs.filter(r => !pos(r.gain_ft));
  out.push({ area_id: aid, n: rs.length, noDist: noDist.length, noGain: noGain.length,
    routes: rs.map(r => ({ id: r.id, name: r.name, discipline: r.discipline, grade: r.grade, dist_km: r.dist_km, eff_km: effDistKm(r) ?? null, gain_ft: r.gain_ft, high_point_ft: r.high_point_ft, outing_shape: r.outing_shape, hasItin: !!r.itinerary })) });
}
const gapD = out.filter(a => a.noDist && a.noDist < a.n), gapG = out.filter(a => a.noGain && a.noGain < a.n);
const none = out.filter(a => a.noDist === a.n || a.noGain === a.n);
const gapAreas = out.filter(a => (a.noDist && a.noDist < a.n) || (a.noGain && a.noGain < a.n));
const routeGap = new Set(); gapAreas.forEach(a => a.routes.forEach(r => { if (!(Number(r.eff_km) > 0) || !(Number(r.gain_ft) > 0)) routeGap.add(r.id); }));
console.log(JSON.stringify({ panels: out.length, partialDist: gapD.length, partialGain: gapG.length, partialEither: gapAreas.length, routesMissingInPartial: routeGap.size, rowAbsentAltogether: none.length,
  allRoutesMissingAny: out.reduce((s, a) => s + a.routes.filter(r => !(Number(r.eff_km) > 0) || !(Number(r.gain_ft) > 0)).length, 0),
  byState: gapAreas.reduce((m, a) => { const s = a.area_id.split("_")[0]; m[s] = (m[s] || 0) + 1; return m; }, {}) }, null, 1));
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out));
