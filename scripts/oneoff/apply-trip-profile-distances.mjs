// Writes researched waypoint distances (and missing heights) for the TRIP PROFILE pass (owner note,
// 2026-11-26). Input: research JSON files, each an array of
//   { id, waypoints: [{ i, name, distMi, elev?, sources: [url, ...] }], ... }
// Rules, each a refusal rather than a guess:
//   - only a BLANK distMi / elev is filled; a stored value is never overwritten;
//   - the waypoint at index i must still carry the same name (re-read just before the write);
//   - a distance needs at least one source URL, and must not be shorter than the straight line from the
//     route's trailhead pin to this pin (a trail cannot be shorter than the crow flies: audit:waypoint-distances);
// Saves every touched row's full waypoints to a rollback JSON first, paces writes (patchRow's pace plus
// --pace ms), stops on any slow write, and re-reads every row to confirm it landed.
//   node scripts/oneoff/apply-trip-profile-distances.mjs [--dry] [--pace 1000] file.json [...]
import "../lib/load-env.mjs";
import fs from "fs";
import path from "path";
import { selectAll, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const pi = args.indexOf("--pace");
const PACE = pi >= 0 ? Number(args[pi + 1]) : 1000;
const ri = args.indexOf("--report");
const xi = args.indexOf("--reject");
const files = args.filter((a, i) => !a.startsWith("--") && !(pi >= 0 && i === pi + 1) && !(ri >= 0 && i === ri + 1) && !(xi >= 0 && i === xi + 1));
// A reviewed result we decided not to apply (REJECTED.json): every waypoint of a route whose id contains `match`.
const REJECT = xi >= 0 ? JSON.parse(fs.readFileSync(args[xi + 1], "utf8")).rejected : [];
const key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = 6371000, rad = (d) => (d * Math.PI) / 180;
const metres = (a, b) => { const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const pt = (w) => (w && w.lat != null && w.lng != null && Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lng)) ? { lat: Number(w.lat), lng: Number(w.lng) } : null);
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const items = files.flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const report = { written: [], refused: [], unchanged: [] };
const rollback = [];
const rbFile = path.join("scripts", `rollback-trip-profile-distances-${Date.now()}.json`);
for (const it of items) {
  if (!it || !it.id || !Array.isArray(it.waypoints) || !it.waypoints.length) continue;
  const rj = REJECT.find((x) => it.id.includes(x.match));
  if (rj) { report.refused.push({ id: it.id, why: "reviewed and rejected: " + rj.why }); continue; }
  const t0 = Date.now();
  const [row] = await selectAll("routes", "id,waypoints", `id=eq.${it.id}`, { key, pageSize: 10 });
  if (Date.now() - t0 > 10000) { console.error(`read of ${it.id} took ${Date.now() - t0} ms — database slow, stopping`); break; }
  if (!row || !Array.isArray(row.waypoints)) { report.refused.push({ id: it.id, why: "route or waypoints missing" }); continue; }
  const wps = row.waypoints.map((w) => ({ ...w }));
  const th = wps.find((w) => /trailhead/i.test(w.type || ""));
  const thPt = pt(th);
  const changes = [];
  // Index fills first: an added Trailhead goes to the front and would shift every stored index after it.
  for (const r of [...it.waypoints].sort((a, b) => (a.add ? 1 : 0) - (b.add ? 1 : 0))) {
    // ADDED waypoint (round 2, 2026-12-02): a missing Summit or Trailhead, appended, never replacing one.
    if (r.add) {
      const srcs = Array.isArray(r.sources) ? r.sources.filter((s) => /^https?:\/\//.test(String(s))) : [];
      const isTh = r.type === "Trailhead", d = isTh ? 0 : Number(r.distMi), name = String(r.name || "").trim();
      // Round 3 (2026-12-02): an INTERMEDIATE point (a lake, pass, camp or the base) may be added too, but
      // only where the stored distances place it without doubt: strictly between the last stored waypoint
      // with a smaller distance and the next one with a larger one, with no distance-less waypoint between
      // them (which side of it the new point falls on would be a guess). It carries no coordinate, so the
      // map leaves it off and the WAYPOINTS list says so.
      const MID = ["Junction", "Water", "Campsite", "Base"];
      if (![...MID, "Summit", "Trailhead"].includes(r.type)) { report.refused.push({ id: it.id, add: name, why: `type ${r.type} may not be added` }); continue; }
      if (!MID.includes(r.type) && wps.some((w) => new RegExp(r.type, "i").test(w.type || ""))) { report.refused.push({ id: it.id, add: name, why: `route already has a ${r.type} waypoint` }); continue; }
      if (wps.some((w) => norm(w.name) === norm(name))) { report.refused.push({ id: it.id, add: name, why: "a waypoint of that name is already stored" }); continue; }
      if (!name || !srcs.length || !Number.isFinite(d) || d < 0 || d > 40 || (!isTh && d === 0)) { report.refused.push({ id: it.id, add: name, why: "needs a name, a source URL and a plausible distance" }); continue; }
      const o = { type: r.type, name, distMi: Math.round(d * 100) / 100 };
      if (r.elev != null && Number.isFinite(Number(r.elev)) && Number(r.elev) > 0 && Number(r.elev) < 21000) o.elev = Math.round(Number(r.elev));
      if (MID.includes(r.type)) {
        const has = (w) => w.distMi != null && w.distMi !== "" && Number.isFinite(Number(w.distMi));
        const known = wps.map((w, k) => [k, w]).filter(([, w]) => has(w));
        if (known.some(([, w], k) => k && Number(w.distMi) < Number(known[k - 1][1].distMi))) { report.refused.push({ id: it.id, add: name, why: "stored distances are not in order, so no place for it is certain" }); continue; }
        if (known.some(([, w]) => Math.abs(Number(w.distMi) - o.distMi) < 0.05)) { report.refused.push({ id: it.id, add: name, why: "a stored waypoint already sits at that distance" }); continue; }
        const before = known.filter(([, w]) => Number(w.distMi) < o.distMi).pop();
        const after = known.find(([, w]) => Number(w.distMi) > o.distMi);
        if (!before || !after) { report.refused.push({ id: it.id, add: name, why: "not between two stored waypoints with distances (it would extend the list past what the route stores)" }); continue; }
        if (after[0] !== before[0] + 1) { report.refused.push({ id: it.id, add: name, why: `waypoints without a distance sit between ${before[1].name} and ${after[1].name}, so its place is a guess` }); continue; }
        if (o.elev != null && [before[1], after[1]].every((w) => w.elev != null) && !(o.elev >= Math.min(before[1].elev, after[1].elev) - 1500 && o.elev <= Math.max(before[1].elev, after[1].elev) + 1500)) { report.refused.push({ id: it.id, add: name, why: `elev ${o.elev} far outside its neighbours'` }); continue; }
        wps.splice(after[0], 0, o);
        changes.push(`inserted ${r.type} ${name} ${o.distMi} mi between ${before[1].name} and ${after[1].name}`);
        continue;
      }
      if (isTh) wps.unshift(o); else wps.push(o);
      changes.push(`added ${r.type} ${name} ${o.distMi} mi`);
      continue;
    }
    const w = wps[r.i];
    if (!w) { report.refused.push({ id: it.id, i: r.i, why: "no waypoint at that index" }); continue; }
    if (norm(w.name) !== norm(r.name)) { report.refused.push({ id: it.id, i: r.i, why: `name changed: stored "${w.name}" vs research "${r.name}"` }); continue; }
    const srcs = Array.isArray(r.sources) ? r.sources.filter((s) => /^https?:\/\//.test(String(s))) : [];
    if (r.distMi != null && (w.distMi == null || w.distMi === "")) {
      const d = Number(r.distMi);
      if (!Number.isFinite(d) || d < 0 || d > 60) { report.refused.push({ id: it.id, i: r.i, why: `distMi ${r.distMi} not a plausible number` }); }
      else if (!srcs.length) { report.refused.push({ id: it.id, i: r.i, why: "no source URL" }); }
      else if (thPt && pt(w) && d * 1609.344 < metres(thPt, pt(w)) * 0.97 && !/trailhead/i.test(w.type || "")) { report.refused.push({ id: it.id, i: r.i, why: `distMi ${d} is shorter than the straight line from the trailhead (${(metres(thPt, pt(w)) / 1609.344).toFixed(2)} mi)` }); }
      else { w.distMi = Math.round(d * 100) / 100; changes.push(`#${r.i} ${w.name}: distMi ${w.distMi}`); }
    }
    if (r.elev != null && (w.elev == null || w.elev === "")) {
      const e = Number(r.elev);
      if (Number.isFinite(e) && e > 0 && e < 21000 && srcs.length) { w.elev = Math.round(e); changes.push(`#${r.i} ${w.name}: elev ${w.elev}`); }
      else report.refused.push({ id: it.id, i: r.i, why: `elev ${r.elev} refused (number or source)` });
    }
  }
  if (!changes.length) { report.unchanged.push(it.id); continue; }
  rollback.push({ id: it.id, waypoints: row.waypoints });
  if (dry) { report.written.push({ id: it.id, changes, dry: true }); continue; }
  fs.writeFileSync(rbFile, JSON.stringify(rollback, null, 1));
  const tw = Date.now();
  try { await patchRow("routes", it.id, { waypoints: wps }); }
  catch (e) { report.refused.push({ id: it.id, why: "write failed: " + e.message.slice(0, 160) }); console.error(e.message); break; }
  if (Date.now() - tw > 10000) { console.error(`write of ${it.id} took ${Date.now() - tw} ms — database slow, stopping after it`); report.written.push({ id: it.id, changes }); break; }
  const [back] = await selectAll("routes", "id,waypoints", `id=eq.${it.id}`, { key, pageSize: 10 });
  // jsonb stores object keys in its own order, so compare with the keys sorted.
  const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x));
  const ok = back && canon(back.waypoints) === canon(wps);
  report.written.push({ id: it.id, changes, verified: !!ok });
  if (!ok) { console.error(`${it.id}: re-read does not match what was written — stopping`); break; }
  await sleep(PACE);
}
console.log(JSON.stringify({ written: report.written.length, refused: report.refused.length, unchanged: report.unchanged.length, rollback: dry ? null : rbFile }, null, 1));
fs.writeFileSync(ri >= 0 ? args[ri + 1] : path.join(process.env.CLAUDE_JOB_DIR ? path.join(process.env.CLAUDE_JOB_DIR, "tmp") : ".", `apply-report-${Date.now()}.json`), JSON.stringify(report, null, 1));
for (const r of report.refused) console.log("REFUSED", JSON.stringify(r));
