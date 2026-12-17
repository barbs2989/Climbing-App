// Adds the walk-up, scramble and glacier routes up peaks that the catalog lacked (2026-12-16 audit of every state and
// province; owner pre-approved researched writes). Input: audits/missing-mountaineering-routes/apply.json — new PEAK
// areas, then routes. Every route there was confirmed by two independent pages; no source is named on any row, and no
// prose is written (the facts are the name, grade, gain, one-way distance and high point).
//
//   node scripts/oneoff/add-missing-mountaineering-routes.mjs            # dry run: every lookup, no writes
//   node scripts/oneoff/add-missing-mountaineering-routes.mjs --apply    # insert, with a rollback file of new ids
//
// Duplicates are refused three ways: the area / route id already exists; the catalog directory (0214) finds a
// same-named area within 3 km, or a same-named route in the target area; and the database's own 0216 triggers,
// whose refusal is reported and never bypassed. A refused area takes its routes with it into the refused list.
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";
import { gradeNumFor } from "../../lib/grade.js";

async function call(method, path, body) {
  for (let t = 0; ; t++) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers: H, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
      const txt = await r.text();
      if (r.ok) return { ok: true, data: txt ? JSON.parse(txt) : null };
      if (r.status < 500 || t >= 5) return { ok: false, status: r.status, body: txt.slice(0, 240) };
    } catch (e) { if (t >= 5) return { ok: false, status: "timeout", body: String(e).slice(0, 120) }; }
    await new Promise((z) => setTimeout(z, 5000 * (t + 1)));
  }
}
const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
const APPLY = process.argv.includes("--apply");
const key = requireServiceKey();
const H = { ...headers(key), "content-type": "application/json", Prefer: "return=representation" };
const slug = (s) => (s || "x").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 55) || "x";
const { areas, routes } = JSON.parse(fs.readFileSync("audits/missing-mountaineering-routes/apply.json", "utf8"));
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const rbFile = `scripts/rollback-add-missing-mountaineering-${stamp}.json`;
const added = { areas: [], routes: [] }, refused = [], notes = [];
const save = () => APPLY && fs.writeFileSync(rbFile, JSON.stringify(added, null, 1));
const blocked = new Set();

for (const a of areas) {
  const have = await call("GET", `areas?id=eq.${encodeURIComponent(a.id)}&select=id,name`);
  if (!have.ok) throw new Error(`read failed for ${a.id}: ${have.status} ${have.body}`);
  if (have.data.length) { refused.push({ area: a.id, why: `id already taken by "${have.data[0].name}"` }); blocked.add(a.id); continue; }
  const par = await call("GET", `areas?id=eq.${encodeURIComponent(a.parent_id)}&select=id`);
  if (!par.ok || !par.data.length) { refused.push({ area: a.id, why: `parent ${a.parent_id} not found` }); blocked.add(a.id); continue; }
  const hits = await call("POST", "rpc/catalog_find_area", { p_name: a.name, p_state: a.state, p_lat: a.lat, p_lng: a.lng, p_km: 3 });
  // distinct_from: a same-named row someone READ and found to be a different place (its id, and why).
  const same = (hits.data || []).filter((h) => h.match === "same name" && (h.km == null || +h.km <= 3) && !(a.distinct_from && a.distinct_from[h.area_id]));
  if (same.length) { refused.push({ area: a.id, why: `same-named area nearby: ${same.map((h) => `${h.area_id} (${h.km} km, ${h.breadcrumb})`).join("; ")}` }); blocked.add(a.id); continue; }
  const row = { id: a.id, name: a.name, parent_id: a.parent_id, area_type: "peak", lat: a.lat, lng: a.lng, elevation_ft: a.elevation_ft ?? null };
  if (row.elevation_ft == null) delete row.elevation_ft;
  console.log(`${APPLY ? "AREA" : "would add area"} ${a.id} < ${a.parent_id} | ${a.name}`);
  if (!APPLY) continue;
  const r = await call("POST", "areas", row);
  if (!r.ok) { refused.push({ area: a.id, why: `db: ${r.status} ${r.body}` }); blocked.add(a.id); console.log(`  REFUSED: ${r.body.slice(0, 140)}`); continue; }
  added.areas.push(a.id); save(); await sleep(400);
}

const inArea = new Map();
for (const x of routes) {
  if (blocked.has(x.area_id)) { refused.push({ route: x.name, area_id: x.area_id, why: "its area was refused" }); continue; }
  if (!inArea.has(x.area_id)) {
    const r = await call("GET", `routes?area_id=eq.${encodeURIComponent(x.area_id)}&select=id,name`);
    if (!r.ok) throw new Error(`read failed for ${x.area_id}`);
    inArea.set(x.area_id, r.data);
  }
  const existing = inArea.get(x.area_id);
  const isNewArea = areas.some((a) => a.id === x.area_id);
  if (!isNewArea || APPLY) {
    const hits = await call("POST", "rpc/catalog_find_route", { p_name: x.name, p_area_id: x.area_id, p_km: 1 });
    const same = (hits.data || []).filter((h) => h.match === "same name");
    if (same.length) { refused.push({ route: x.name, area_id: x.area_id, why: `same-named route: ${same.map((h) => h.route_id).join(", ")}` }); continue; }
    const over = (hits.data || []).filter((h) => h.match !== "same name");
    if (over.length) notes.push({ route: `${x.area_id} › ${x.name}`, overlaps: over.map((h) => `${h.route_id} (${h.name}, ${h.grade || "-"})`) });
  }
  let id = `${x.area_id}_${slug(x.name)}`, n = 2;
  const taken = new Set(existing.map((r) => r.id));
  while (taken.has(id)) id = `${x.area_id}_${slug(x.name)}_${n++}`;
  const gs = x.grade_system;
  const row = {
    id, area_id: x.area_id, name: x.name, discipline: x.discipline,
    grade: x.grade, grade_system: gs, grade_num: x.grade && gs !== "class" ? gradeNumFor(x.grade, x.discipline) : null,
    lat: x.lat, lng: x.lng, gain_ft: x.gain_ft, dist_km: x.dist_km, high_point_ft: x.high_point_ft,
    auto_generated: false, classic: false,
  };
  for (const k of Object.keys(row)) if (row[k] == null) delete row[k];
  console.log(`${APPLY ? "ADD" : "would add"} ${id} | ${x.name} | ${x.grade || "-"} | ${x.discipline}`);
  if (!APPLY) { existing.push({ id, name: x.name }); continue; }
  const r = await call("POST", "routes", row);
  if (!r.ok) { refused.push({ route: x.name, area_id: x.area_id, why: `db: ${r.status} ${r.body}` }); console.log(`  REFUSED: ${r.body.slice(0, 140)}`); continue; }
  existing.push({ id, name: x.name }); added.routes.push(id); save(); await sleep(400);
}

// A 200 is not proof: read every id back.
if (APPLY) {
  const back = async (table, ids) => { let n = 0; for (let i = 0; i < ids.length; i += 80) { const r = await call("GET", `${table}?id=in.(${ids.slice(i, i + 80).map(encodeURIComponent).join(",")})&select=id`); n += r.ok ? r.data.length : 0; } return n; };
  console.log(`read back: ${await back("areas", added.areas)}/${added.areas.length} areas, ${await back("routes", added.routes)}/${added.routes.length} routes`);
  console.log(`rollback (delete these ids, routes first): ${rbFile}`);
}
const out = `audits/missing-mountaineering-routes/${APPLY ? "apply" : "dry"}-result.json`;
fs.writeFileSync(out, JSON.stringify({ refused, overlaps: notes }, null, 1));
console.log(`${APPLY ? "INSERTED" : "DRY RUN"}: ${APPLY ? added.areas.length : areas.length - refused.filter((r) => r.area).length} areas, ${APPLY ? added.routes.length : routes.length - refused.filter((r) => r.route).length} routes; refused ${refused.length}; name overlaps to read ${notes.length} (${out})`);
