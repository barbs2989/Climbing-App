// Round 5 of the tick-list page fill (2026-12-25): merges the researched batch files under
// research-data/list-pages-2026-12-25/ (batch-sps-*, batch-summit-*, batch-retry-*, batch-fix-*) into
// one apply file, with the lead's review edits.
//   node scripts/oneoff/list-pages-round5-merge.mjs <prefix> <out.json> [earlier-apply.json ...]
// The review edits are below, each with its reason; a dropped field stays empty on the page.
import fs from "node:fs";
const DIR = "research-data/list-pages-2026-12-25";
const [, , prefix, out] = process.argv;
// field drops: [route id, field, why]
const DROP = [
  ["ca_owens_peak_indian_wells_canyon", "dist_km", "two pages give 7 and 5.9 miles round trip"],
  ["ca_homers_nose_standard_route", "gain_ft", "one outing's recorder gave 6,500 and 7,306 ft on the same page"],
  ["ca_north_maggie_mountain_saddle_route_from_long_meadow", "season", "a campground's opening months, not the peak's or its road's"],
  ["ca_moses_mountain_standard_route", "season", "a campground's opening months, not the peak's or its road's"],
];
// rewrites: whole-field replacements written at review, facts unchanged
const SET = {
};
// rewordings: [from, to] pairs, for a sentence the copied-text check refused
const SUB = {
};
const merged = {}, log = [];
// A route on two lists is researched twice; the first batch (by file name) wins a field.
const taken = new Set(process.argv.slice(4).flatMap(a => Object.entries(JSON.parse(fs.readFileSync(`${DIR}/${a}`, "utf8")))).flatMap(([id, e]) => Object.keys(e.set).map(k => id + "." + k)));
for (const f of fs.readdirSync(DIR).filter(f => f.startsWith(prefix + "-") && f.endsWith(".json")).sort()) {
  for (const [id, e] of Object.entries(JSON.parse(fs.readFileSync(`${DIR}/${f}`, "utf8")))) {
    const set = { ...(e.set || {}) };
    let ledger = (e.ledger || []).slice();
    for (const [rid, field, why] of DROP) if (rid === id && field in set) { delete set[field]; ledger = ledger.filter(l => l.field !== field); log.push(`drop ${id}.${field}: ${why}`); }
    for (const k of Object.keys(set)) if (taken.has(id + "." + k)) { delete set[k]; ledger = ledger.filter(l => l.field !== k); log.push(`drop ${id}.${k}: already filled from an earlier apply file`); }
    for (const [k, v] of Object.entries(SET[id] || {})) if (k in set) { set[k] = v; log.push(`rewrite ${id}.${k}`); }
    for (const [k, pairs] of Object.entries(SUB[id] || {})) for (const [a, b] of pairs) { const before = JSON.stringify(set[k]); if (typeof set[k] === "string") set[k] = set[k].replace(a, b); else if (Array.isArray(set[k])) set[k] = set[k].map(x => typeof x === "string" ? x.replace(a, b) : x); if (k in set && JSON.stringify(set[k]) === before) throw new Error(`${id}.${k}: reword did not match`); }
    // a figure nobody could tie to the route's own ledger is not written
    for (const k of ["gain_ft", "dist_km"]) if (k in set && !ledger.some(l => l.field === k)) { delete set[k]; log.push(`drop ${id}.${k}: no ledger entry`); }
    if (!Object.keys(set).length) continue;
    merged[id] = { area: e.area, set, ledger, review: e.review };
  }
}
fs.writeFileSync(`${DIR}/${out}`, JSON.stringify(merged, null, 1));
console.log(log.join("\n"));
console.log(`${Object.keys(merged).length} routes, ${Object.values(merged).reduce((a, e) => a + Object.keys(e.set).length, 0)} fields -> ${DIR}/${out}`);
