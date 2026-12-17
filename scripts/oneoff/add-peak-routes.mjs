// Adds researched, established routes to peaks the catalog holds thinly (owner note: "thin on routes on peaks in Canada ... other states ... most popular first").
//   node scripts/oneoff/add-peak-routes.mjs raw.json checked.json [--apply]
// raw.json   : array of { id, meta:{peak,name,discipline,grade,alpine_grade} | meta:{new_area:{...}}, fields, evidence }
// checked.json: the same array after classics-oos/check.mjs; ONLY the fields that survived it are written.
// Facts only; no source is stored on any row. Duplicates are refused by name (area + its child areas) and by trigger 0216.
// Writes pace at 1.2 s; every insert is re-read; a rollback file lists the ids added (delete them to undo).
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";
import { gradeNumFrom } from "../../lib/grade.js";
const [rawF, chkF, flag] = process.argv.slice(2);
const APPLY = flag === "--apply";
const key = requireServiceKey();
const H = { ...headers(key), "content-type": "application/json", Prefer: "return=representation" };
const raw = JSON.parse(fs.readFileSync(rawF, "utf8")), chk = new Map(JSON.parse(fs.readFileSync(chkF, "utf8")).map(r => [r.id, r]));
const sleep = ms => new Promise(z => setTimeout(z, ms));
const slug = s => (String(s || "x").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 55) || "x");
const norm = s => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/\b(the|route|via|standard|ridge|face)\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
async function get(q) { for (let t = 0; t < 4; t++) { const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: headers(key), signal: AbortSignal.timeout(30000) }); if (r.ok) return r.json(); if (r.status < 500) throw new Error(q + " " + r.status); await sleep(30000); } throw new Error("db unhealthy: " + q); }
const DISC = { alpine: "alpine", mountaineering: "mountaineering", scrambling: "scrambling", ice: "ice", mixed: "mixed", trad: "trad", scramble: "scrambling" };
const sysFor = (d, g) => /^WI|^AI/i.test(g || "") ? "wi" : /^M\d/i.test(g || "") ? "m" : /snow/i.test(g || "") ? "snow" : /^class/i.test(g || "") ? "class" : /^5\./.test(g || "") ? "yds" : d === "scrambling" ? "class" : d === "ice" ? "wi" : g ? "yds" : null;
const added = [], refused = [], rb = `scripts/rollback-add-peak-routes-${Date.now()}.json`;
const save = () => fs.writeFileSync(rb, JSON.stringify({ routes: added, areas: addedAreas }, null, 1));
const addedAreas = [];
async function post(table, row) { const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, { method: "POST", headers: H, body: JSON.stringify(row) }); const t = await r.text(); await sleep(1200); return { ok: r.ok, status: r.status, t }; }
// new areas first
for (const e of raw.filter(e => e.meta?.new_area)) {
  const a = e.meta.new_area;
  const id = a.id || `${a.parent_id.split("_")[0]}_${slug(a.name)}`;
  if ((await get(`areas?id=eq.${id}&select=id`)).length) { console.log("area exists", id); continue; }
  const near = await get(`areas?name=ilike.*${encodeURIComponent(a.name.replace(/^(Mount|Mt\.?)\s+/i, ""))}*&select=id,name,lat,lng,area_type&limit=10`);
  const close = near.filter(n => n.lat != null && a.lat != null && Math.abs(n.lat - a.lat) < 0.15 && Math.abs(n.lng - a.lng) < 0.2);
  if (close.length) { refused.push({ area: a.name, why: "similar area nearby: " + close.map(c => c.id).join(",") }); console.log("REFUSED area", a.name, close.map(c => c.id)); continue; }
  if (!(await get(`areas?id=eq.${a.parent_id}&select=id`)).length) { refused.push({ area: a.name, why: "parent missing" }); continue; }
  const row = { id, name: a.name, parent_id: a.parent_id, area_type: "peak", lat: a.lat, lng: a.lng, elevation_ft: a.elevation_m ? Math.round(a.elevation_m * 3.28084) : null };
  Object.keys(row).forEach(k => row[k] == null && delete row[k]);
  console.log(APPLY ? "ADD AREA" : "would add area", id);
  if (APPLY) { const r = await post("areas", row); if (!r.ok) { refused.push({ area: a.name, why: r.t.slice(0, 160) }); continue; } addedAreas.push(id); save(); }
  e.meta.resolved_id = id;
}
const newIds = new Map(raw.filter(e => e.meta?.new_area).map(e => [e.id.replace(/^NEWPEAK::/, ""), e.meta.resolved_id || e.meta.new_area.id]));
const cache = new Map();
for (const e of raw) {
  if (!e.meta || e.meta.new_area) continue;
  const m = e.meta, c = chk.get(e.id); if (!c) { refused.push({ id: e.id, why: "not in checked file" }); continue; }
  const peak = newIds.get(m.peak) || m.peak;
  if (!cache.has(peak)) { const kids = await get(`areas?parent_id=eq.${peak}&select=id`); cache.set(peak, await get(`routes?area_id=in.(${[peak, ...kids.map(k => k.id)].join(",")})&select=id,name`)); await sleep(500); }
  const have = cache.get(peak);
  if (!APPLY && !(await get(`areas?id=eq.${peak}&select=id`)).length && !newIds.has(m.peak)) { refused.push({ id: e.id, why: "area missing" }); continue; }
  const dup = have.find(r => norm(r.name) && norm(r.name) === norm(m.name));
  if (dup) { refused.push({ id: e.id, why: `already here as ${dup.id}` }); console.log("dup", m.name, "=", dup.id); continue; }
  const disc = DISC[m.discipline] || "alpine", grade = m.grade || null, sys = sysFor(disc, grade);
  let id = `${peak}_${slug(m.name)}`, n = 2; while (have.some(r => r.id === id)) id = `${peak}_${slug(m.name)}_${n++}`;
  const f = c.fields || {};
  const row = { id, area_id: peak, name: m.name, discipline: disc, grade, grade_system: sys, grade_num: grade ? gradeNumFrom(grade, sys) : null, alpine_grade: m.alpine_grade || null,
    overview: f.overview, approach: f.approach, descent_text: f.descent_text, season: f.season, aspect: f.aspect, pitches: f.pitches, length_m: f.length_m, hazards: f.watch_out == null ? undefined : Array.isArray(f.watch_out) ? f.watch_out : [f.watch_out], auto_generated: false };
  Object.keys(row).forEach(k => (row[k] == null || row[k] === "") && delete row[k]);
  console.log(`${APPLY ? "ADD" : "would add"} ${id} | ${grade || "-"} | ${disc}`);
  if (!APPLY) continue;
  const r = await post("routes", row);
  if (!r.ok) { refused.push({ id, why: `${r.status} ${r.t.slice(0, 160)}` }); console.log("  REFUSED:", r.t.slice(0, 120)); if (r.status >= 500) { console.log("DB error: stopping"); break; } continue; }
  added.push(id); have.push({ id, name: m.name }); save();
}
fs.writeFileSync(rawF.replace(/\.json$/, `.${APPLY ? "applied" : "dry"}-refused.json`), JSON.stringify(refused, null, 1));
if (APPLY) { // re-read
  let bad = 0; for (let i = 0; i < added.length; i += 40) { const got = await get(`routes?id=in.(${added.slice(i, i + 40).join(",")})&select=id,area_id,overview`); bad += Math.min(40, added.length - i) - got.length; await sleep(800); }
  console.log("re-read mismatches:", bad); console.log("rollback:", rb);
}
console.log(`${APPLY ? "INSERTED" : "DRY"}: ${added.length || "-"} routes, ${addedAreas.length} areas; refused ${refused.length}`);
