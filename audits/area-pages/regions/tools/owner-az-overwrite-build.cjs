// Owner decision 2026-12-23: the 48 Arizona regions that kept another session's one-line stat blurb get our
// researched tier-20 blurb instead. Gathers those entries from the batch files into ONE batch for
// `area-page-apply.mjs --overwrite`. Run from audits/area-pages/regions:
//   node tools/owner-az-overwrite-build.cjs <ids.txt> owner-az-overwrite.json
const fs = require("fs");
const [idsFile, out] = process.argv.slice(2);
const want = new Set(fs.readFileSync(idsFile, "utf8").split(/\s+/).filter(s => /^az_/.test(s)));
const found = {};
for (const f of fs.readdirSync(".").filter(f => /^batch-r\d+\.json$/.test(f)).sort()) {
  const b = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const [id, v] of Object.entries(b)) {
    if (id === "_skipped" || !want.has(id) || !v || !v.blurb) continue;
    if (found[id]) throw new Error(`${id} appears in two batches: ${found[id].from} and ${f}`);
    found[id] = { from: f, entry: v };
  }
}
const missing = [...want].filter(id => !found[id]);
if (missing.length) console.error("not found as a written blurb:", missing.join(" "));
const batch = {};
for (const id of Object.keys(found).sort()) batch[id] = found[id].entry;
fs.writeFileSync(out, JSON.stringify(batch, null, 1) + "\n");
console.log(`${Object.keys(batch).length} of ${want.size} written to ${out}`);
for (const id of Object.keys(found).sort()) console.log(`  ${id} <- ${found[id].from}`);
