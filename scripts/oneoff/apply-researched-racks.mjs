// apply-researched-racks.mjs — write a researched, route-specific RACK into routes.detailed_rack.
//
// Owner's note (2026-12-02): "rack is generic for every route. It needs to be specific to the actual
// route." A peak route tagged trad or sport with no rack of its own printed the stock alpine rack.
// The research files (one JSON array per chunk, see the PR body) carry, per route id, a rack in our
// own words or null when no source states one. A null writes nothing: the page then shows the
// add-the-rack prompt, which is the honest answer.
//
//   node scripts/oneoff/apply-researched-racks.mjs --dry out-1.json out-2.json
//   node scripts/oneoff/apply-researched-racks.mjs out-1.json out-2.json
//
// Refuses, per row: a rack that reuses 6+ consecutive words of its own source quotes, a shouted
// word, a URL or a first-person word; a route that already holds ANY rack (detailed_rack, pro_needs,
// rack, rack_items), so a parallel fill run's write is never overwritten. Paced by patchRow, a
// rollback file first, and every write re-read.
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";

const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const files = args.filter((a) => !a.startsWith("--"));
if (!files.length) { console.error("usage: apply-researched-racks.mjs [--dry] out.json..."); process.exit(1); }
const key = requireServiceKey();
const words = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9#. ]+/g, " ").split(/\s+/).filter(Boolean);
function sharedRun(a, b, n) {
  const wa = words(a), wb = " " + words(b).join(" ") + " ";
  for (let i = 0; i + n <= wa.length; i++) if (wb.includes(" " + wa.slice(i, i + n).join(" ") + " ")) return wa.slice(i, i + n).join(" ");
  return null;
}
function refuse(r) {
  const t = [r.rack].concat(r.also || []).join(" ");
  if (typeof r.rack !== "string" || r.rack.trim().length < 12) return "no rack text";
  if (r.rack.length > 420) return "rack too long for a card of bullets";
  if (/https?:|www\.|\.com\b/i.test(t)) return "names a site";
  if (/\b[A-Z]{4,}\b/.test(t)) return "shouts";
  if (/\b(I|we|my|our|us)\b/.test(t)) return "first person";
  if (/mountain ?project|summitpost|supertopo|guidebook|beckey|according to|per the|trip report/i.test(t)) return "names a source";
  if (/helmet|ice axe|crampon|boots|approach shoes/i.test(r.rack)) return "non-rack gear in rack";
  if (!r.sources || !r.sources.length) return "no source recorded";
  const run = sharedRun(t, (r.source_quotes || []).join(" . "), 6);
  if (run) return `shares 6 words with its source: "${run}"`;
  return null;
}
async function get(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(id)}&select=id,name,area_id,discipline,detailed_rack,pro_needs,rack,rack_items,what_to_bring`, { headers: headers(key) });
  if (!res.ok) throw new Error(`GET ${id} -> ${res.status}`);
  const rows = await res.json();
  return rows[0] || null;
}
const has = (v) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length);
const rows = files.flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const rollback = [], done = [], skipped = [];
for (const r of rows) {
  if (!r || !r.id) continue;
  if (r.rack == null) { skipped.push([r.id, "no source states a rack"]); continue; }
  const why = refuse(r);
  if (why) { skipped.push([r.id, "REFUSED: " + why]); continue; }
  const cur = await get(r.id);
  if (!cur) { skipped.push([r.id, "no such route"]); continue; }
  if (has(cur.detailed_rack) || has(cur.pro_needs) || has(cur.rack) || has(cur.rack_items)) { skipped.push([r.id, "already holds a rack"]); continue; }
  const body = { detailed_rack: r.rack.trim() };
  const also = (r.also || []).filter((x) => typeof x === "string" && x.trim());
  if (also.length && (cur.what_to_bring == null || Array.isArray(cur.what_to_bring))) {
    const have = (cur.what_to_bring || []).map((x) => String(x).toLowerCase());
    const add = also.filter((x) => !have.some((h) => h.includes(x.toLowerCase().split(/\s+/).slice(0, 2).join(" "))));
    if (add.length) body.what_to_bring = (cur.what_to_bring || []).concat(add);
  }
  if (DRY) { console.log(`  would write ${r.id} (${cur.name}): ${body.detailed_rack}${body.what_to_bring ? "  ALSO " + JSON.stringify(body.what_to_bring) : ""}`); done.push(r.id); continue; }
  rollback.push({ id: cur.id, detailed_rack: cur.detailed_rack, what_to_bring: cur.what_to_bring });
  fs.writeFileSync(`scripts/oneoff/rollback-researched-racks-${process.env.RUN_TAG || "run"}.json`, JSON.stringify(rollback, null, 1));
  await patchRow("routes", r.id, body, { filter: "detailed_rack=is.null" });
  const back = await get(r.id);
  if (!back || back.detailed_rack !== body.detailed_rack) throw new Error(`re-read mismatch on ${r.id} — STOPPED`);
  done.push(r.id);
  console.log(`  wrote ${r.id}`);
}
console.log(`${DRY ? "DRY: would write" : "wrote"} ${done.length}; skipped ${skipped.length}`);
for (const [id, why] of skipped) if (/REFUSED|already|no such/.test(why)) console.log(`  skip ${id}: ${why}`);
