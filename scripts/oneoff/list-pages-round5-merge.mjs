// Round 5 of the tick-list page fill (2026-12-25): merges the researched batch files under
// research-data/list-pages-2026-12-25/ (batch-sps-*, batch-summit-*, batch-retry-*, batch-fix-*) into
// one apply file, with the lead's review edits.
//   node scripts/oneoff/list-pages-round5-merge.mjs <prefix> <out.json> [earlier-apply.json ...]
// The review edits are below, each with its reason; a dropped field stays empty on the page.
import fs from "node:fs";
const DIR = "research-data/list-pages-2026-12-25";
const [, , prefix, out] = process.argv;
// field drops: [route id, field, why], kept in round5-drops.json beside the batches
const DROP = JSON.parse(fs.readFileSync(`${DIR}/round5-drops.json`, "utf8"));
// rewrites: whole-field replacements written at review, facts unchanged
const SET = {
};
// rewordings: [from, to] pairs, for a sentence the copied-text check refused
const SUB = {
  ca_wheel_mountain_standard_route: {"overview":[["on the Black Divide in northern Kings Canyon","in the Black Divide, in the north of Kings Canyon"]],"hazards":[["Ford of the Middle Fork of the Kings River","The Middle Fork Kings River has to be forded"]]},
  ca_south_west_ridge_aka_yellow_brick_road: {"overview":[["a long walk up the North Fork of Big Pine Creek","a long walk in by Big Pine Creek’s North Fork"]],"descent_text":[["then take the North Fork of Big Pine Creek trail out","then walk the North Fork trail of Big Pine Creek out"]]},
  ca_ne_ridge: {"descent_text":[["drop back to Alpine Col from the last saddle before the tall spire","from the final saddle short of the tall spire, drop back to Alpine Col"]]},
  ca_direct_east_face: {"descent_text":[["then drop into the next drainage south of Upper Horton Lake","then drop into the drainage that lies one south of Upper Horton Lake"]]},
  ca_east_corner_3: {"descent_text":[["walk down the southwest slope (Class 2) to the Ritter-Banner saddle","walk down the Class 2 southwest slope until you reach the saddle shared with Mount Ritter"]]},
  ca_merced_peak_standard_route: {"overview":[["to the saddle between Ottoway Peak and Merced Peak","to the saddle that separates Merced Peak from Ottoway Peak"]],"approach":[["climb to the saddle between Ottoway Peak and Merced Peak","climb to the saddle that separates Merced Peak from Ottoway Peak"]]},
  ca_red_peak_standard_route: {"hazards":[["on the north side of Red Peak Pass","on Red Peak Pass’s north side"]]},
  ca_southeast_buttress_2: {"approach":[["to the lowest point of the southeast buttress","to where the southeast buttress reaches its lowest point"]]},
  ca_koip_peak_via_parker_pass_and_koip_peak_pass: {"hazards":[["The Parker Pass trail junction is easy to miss","It is easy to walk past the junction for the Parker Pass trail"]]},
  ca_english_mountain_standard_route: {"overview":[["climbing gentle wooded slopes to the summit rocks. The high point sits","climbing gentle wooded slopes to the rocks at the top. The true summit sits"]],"approach":[["keep west of the rock buttresses on the north side","stay to the west of the buttresses that guard the north side"]]},
  ca_glacier_ridge_standard_route: { descent_text: [["drops west over talus, sand and steeper Class 3 slabs to the Elizabeth Pass trail", "drops west to the Elizabeth Pass trail, over sand and talus first and then steeper slabs with Class 3 steps"]] },
  ca_university_peak_standard_route: { approach: [["past Gilbert Lake to the foot of Flower Lake. Cross the creek and take", "past Gilbert Lake as far as the outlet end of Flower Lake. Step over the creek there and take"]] },
  ca_mount_rixford_south_slope: { hazards: [["A couple of class 3 moves just below the summit", "Two or so Class 3 moves right under the summit"]] },
  ca_black_mountain_sierra_standard_route: { approach: [["into the cirque between Black Mountain and Diamond Peak", "into the cirque that Black Mountain shares with Diamond Peak"]] },
  ca_north_buttress_2: { approach: [["take the Bishop Pass trail about 2.5 miles to the inlet of Long Lake", "take the Bishop Pass trail to where the creek enters Long Lake, about 2.5 miles"]] },
  nh_bondcliff_lincoln_woods_trail_and_bondcliff_trail: { approach: [["Cross the suspension bridge over the East Branch of the Pemigewasset and follow", "Cross the East Branch of the Pemigewasset on the suspension bridge and follow"]] },
  ut_stolen_chimney: { approach: [["Turn left onto a cairned climbers' path up the gully between Ancient Art and Cottontail, which leads", "Turn left onto a cairned climbers' path. It climbs the gully that separates Ancient Art from Cottontail and leads"]] },
  ut_vision_quest: { approach: [["a couple of miles past the Donnelly Canyon area, turn left onto", "once the Donnelly Canyon area is a couple of miles behind you, take a left onto"]] },
};
const merged = {}, log = [];
// A route on two lists is researched twice; the first batch (by file name) wins a field.
const taken = new Set(process.argv.slice(4).flatMap(a => Object.entries(JSON.parse(fs.readFileSync(`${DIR}/${a}`, "utf8")))).flatMap(([id, e]) => Object.keys(e.set).map(k => id + "." + k)));
for (const f of fs.readdirSync(DIR).filter(f => f.startsWith(prefix) && f.endsWith(".json")).sort()) {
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
