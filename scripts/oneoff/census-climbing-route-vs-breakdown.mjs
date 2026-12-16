// Census for the owner's note "should CLIMBING ROUTE and ROUTE BREAKDOWN just be the same section?".
// Finds every route that stores a climbing_route, writes those rows to a JSON file, and prints how
// many hold that list alone or beside a pitch_detail. Read-only.
// Default source is the NIGHTLY STATIC SNAPSHOT (<pages>/states/index.json + gzipped parts), which
// needs no database slot; --db reads the live table with the service key instead.
//   node scripts/oneoff/census-climbing-route-vs-breakdown.mjs --out /abs/path/census.json [--db]
import fs from "fs";
import zlib from "zlib";

const argv = process.argv.slice(2);
const outAt = argv.indexOf("--out");
const out = outAt >= 0 ? argv[outAt + 1] : null;
const SITE = "https://barbs2989.github.io/Climbing-App";
const has = a => Array.isArray(a) && a.length > 0;
const KEEP = ["id", "name", "discipline", "disciplines", "grade", "pitches", "area_id", "climbing_route", "pitch_detail", "description", "approach", "descent_text", "elevation_ft", "high_point_ft"];

let rows = [], total = 0, where = "";
if (argv.includes("--db")) {
  const { selectAll, requireServiceKey } = await import("../lib/supabase-env.mjs");
  rows = await selectAll("routes", KEEP.join(","), "climbing_route=not.is.null", { key: requireServiceKey(), pageSize: 500 });
  total = rows.length; where = "live database (rows with a non-null climbing_route)";
} else {
  const get = async u => { const res = await fetch(u); if (!res.ok) throw new Error(`GET ${u} -> ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
  const idx = JSON.parse((await get(`${SITE}/states/index.json`)).toString("utf8"));
  for (const [state, v] of Object.entries(idx.states)) for (const p of v.parts) {
    const j = JSON.parse(zlib.gunzipSync(await get(`${SITE}/states/${p.file}`)).toString("utf8"));
    for (const r of j.routes) { total++; if (has(r.climbing_route)) { const o = { state }; for (const k of KEEP) o[k] = r[k]; rows.push(o); } }
  }
  where = `snapshot of ${new Date(idx.generatedAt).toISOString().slice(0, 10)}`;
}
if (!total) { console.error("census: read ZERO routes — refusing to call that a result"); process.exit(1); }
const cr = rows.filter(r => has(r.climbing_route));
const both = cr.filter(r => has(r.pitch_detail));
const byDisc = {};
for (const r of cr) { const k = r.discipline + (has(r.pitch_detail) ? " +pitch_detail" : ""); byDisc[k] = (byDisc[k] || 0) + 1; }
console.log(`${where}: ${total} routes read`);
console.log(`climbing_route non-empty: ${cr.length} | also hold pitch_detail: ${both.length} | climbing_route only: ${cr.length - both.length}`);
console.log(byDisc);
if (out) { fs.writeFileSync(out, JSON.stringify(cr)); console.log("wrote", out); }
