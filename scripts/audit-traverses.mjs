#!/usr/bin/env node
// audit:traverses — does a multi-peak / multi-day traverse tell ONE story on every surface? Report-only.
// Born from the Ptarmigan Traverse audit (owner note 2026-12-17: "is the summit off? doesn't show all the
// waypoints? route breakdown doesn't show all? is trip time consistent?"). What it found there, as rules:
//   TIME     itinerary hours must add up to timing.totalHrs (within 0.5 h)
//   DAYS     the itinerary's own "N-day" sentence must match the number of days it lists
//   SUMMIT   a traverse with no Summit/Topout pin has no summit on its map (Ptarmigan's Dome Peak was typed Landmark)
//   HIGHPT   the highest summit pin must be within 150 ft of high_point_ft (Enchantment's Mount Stuart said 9,257 for 9,415)
//   COVER    every itinerary day's destination ("X to Y") should be named by a waypoint, a camp or a breakdown row
//   ELEV     a Summit/Topout pin with no elevation
// It deliberately does NOT test waypoint order against the recorded track: a track is often recorded in the
// reverse or a different order than the climb (Inspiration, Washington-Ellinor, Icy-Ruth all "fail" and are right),
// so that test measured 5 false alarms in 7. Order is read by a person: node scripts/audit-traverses.mjs --list <id>.
// Usage: node scripts/audit-traverses.mjs [--state wa] [--list <routeId>]
import { SUPABASE_URL, anonKey, headers, selectAll, stateIdFilter } from "./lib/supabase-env.mjs";

const arg = (f, d) => { const i = process.argv.indexOf(f); return i > -1 ? process.argv[i + 1] : d; };
const state = arg("--state", "wa");
const listId = arg("--list", null);
const SEL = "id,name,waypoints,pitch_detail,itinerary,timing,high_point_ft,bivy";
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\b(the|a|camp|bivy|bivouac|lake|lakes|peak|mountain|mt|trailhead)\b/g, " ").replace(/\s+/g, " ").trim();

export function auditRoute(r) {
  const out = [];
  const w = Array.isArray(r.waypoints) ? r.waypoints : [];
  const days = (r.itinerary && Array.isArray(r.itinerary.days)) ? r.itinerary.days : [];
  const hrs = days.reduce((s, d) => s + (+d.hours || 0), 0);
  const tot = r.timing && r.timing.totalHrs;
  if (days.length > 1 && tot != null && Math.abs(hrs - tot) > 0.5) out.push(`TIME: itinerary adds to ${hrs} h, timing says ${tot} h`);
  const m = /^\s*(?:an?\s+)?([a-z]+)[- ]day\b/i.exec((r.itinerary && r.itinerary.totalNote) || "");
  if (m && NUM[m[1].toLowerCase()] && days.length && NUM[m[1].toLowerCase()] !== days.length) out.push(`DAYS: note says ${m[1]}-day, itinerary lists ${days.length}`);
  const sm = w.filter((p) => /^(summit|topout)$/i.test(p.type || ""));
  if (w.length > 2 && !sm.length) out.push("SUMMIT: no Summit/Topout pin on a traverse");
  const el = (p) => p.elev ?? p.elevFt ?? null;
  const smMax = Math.max(0, ...sm.map((p) => el(p) || 0));
  if (r.high_point_ft && sm.length && smMax && smMax < r.high_point_ft - 150) out.push(`HIGHPT: high_point_ft ${r.high_point_ft}, highest summit pin ${smMax}`);
  for (const p of sm) if (el(p) == null) out.push(`ELEV: summit pin "${p.name}" has no elevation`);
  if (days.length > 1 && w.length > 2) {
    const names = [...w.map((p) => p.name), ...(r.bivy || []).map((b) => b.name), ...(r.pitch_detail || []).map((p) => p.pitch)].map(norm).join(" | ");
    for (const d of days) {
      const dest = /\bto\s+(.+)$/i.exec(d.title || "");
      if (!dest) continue;
      const place = dest[1].replace(/\s+(and|then)\s+.*$/i, "");
      if (/^(the )?(car|trailhead|road|out)$/i.test(place.trim())) continue;
      const key = norm(place);
      const hit = names.split(" | ").some((n) => n && (n.includes(key) || key.includes(n)));
      if (key && !hit) out.push(`COVER: day ${d.n} ends at "${place}", which no waypoint, camp or breakdown row names`);
    }
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("audit-traverses.mjs")) {
  if (listId) {
    const [r] = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=${SEL}&id=eq.${listId}`, { headers: headers(anonKey()) })).json();
    (r.waypoints || []).forEach((p, i) => console.log(`${String(i + 1).padStart(2)}  ${(p.type || "").padEnd(10)} ${String(p.name).slice(0, 62).padEnd(62)} ${p.elev ?? p.elevFt ?? ""} ${p.lat ?? ""},${p.lng ?? ""}`));
    console.log("breakdown:", (r.pitch_detail || []).map((p) => p.pitch).join(" | "));
    process.exit(0);
  }
  const rows = await selectAll("routes", SEL, `${stateIdFilter(state)}&name=ilike.*travers*`, { pageSize: 60 });
  let bad = 0;
  for (const r of rows) { const f = auditRoute(r); if (f.length) { bad++; console.log(`${r.id}\n   - ${f.join("\n   - ")}`); } }
  console.log(`\n${rows.length} ${state.toUpperCase()} routes named "traverse"; ${bad} with findings.`);
}
