// Whole-catalog census of what the Route finder's filters can and cannot reach, read from the nightly static
// snapshot (no database). Download <pages>/states/index.json and every part into a folder, then:
//   node scripts/oneoff/census-finder-filters.mjs <snapshot dir> [--json out.json]
// It counts, per discipline: climbs whose type is not one of the ten chips; climbs that list a second type the
// chips cannot find them under; graded climbs that carry no number on any scale their type offers (a grade range
// hides them); stored numbers that disagree with the grade text; and numbers no single-grade option covers.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { gradeNumFrom, routeScaleNums } from "../../lib/grade.js";
const args = process.argv.slice(2), DIR = args[0], jsonOut = args.indexOf("--json") >= 0 ? args[args.indexOf("--json") + 1] : null;
const DISCS = ["sport", "trad", "toprope", "bouldering", "alpine", "ice", "mixed", "mountaineering", "aid", "scrambling"];
// MIRRORS DISC_GRADE_SCALES / GRADE_SCALES in src/components/RouteFinderPanel.tsx
const OFFERS = { sport: ["yds"], trad: ["yds", "aid", "nccs"], toprope: ["yds"], bouldering: ["v"], scrambling: ["class"], mountaineering: ["class", "snow", "wi", "nccs"], alpine: ["yds", "class", "snow", "wi", "m", "aid", "nccs"], aid: ["aid", "yds", "nccs"], mixed: ["m", "yds", "snow"], ice: ["wi", "m", "yds", "snow", "nccs"] };
const LETTER = [0.25, 0.5, 0.75, 0.9]; const ints = (a, z) => { const o = []; for (let i = a; i <= z; i++) o.push([i, i]); return o; };
const BUCKETS = { yds: ints(0, 9), v: [[-1, -1], ...ints(0, 17)], class: ints(1, 5), wi: ints(1, 7), m: ints(1, 14), aid: ints(0, 5), snow: ints(1, 3), nccs: ints(1, 6) };
for (let b = 10; b <= 15; b++) for (let k = 0; k < 4; k++) BUCKETS.yds.push([k === 0 ? b : b + LETTER[k], b + LETTER[k]]);
const inBucket = (s, x) => BUCKETS[s].some(([lo, hi]) => x >= lo && x <= hi);
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; }; const top = (o, n = 12) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const out = { total: 0, perDisc: {}, offChip: {}, second: {}, noScale: {}, noScaleGrades: {}, ungraded: {}, between: {}, betweenGrades: {}, numDisagrees: {}, numDisagreeSamples: {}, boulderYds: 0, boulderYdsSamples: [], rockV: 0, rockVSamples: [] };
const files = fs.readdirSync(DIR).filter(f => f.endsWith(".json.gz"));
for (const f of files) {
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f))));
  for (const r of j.routes || []) {
    out.total++; const d = r.discipline; bump(out.perDisc, d);
    if (!DISCS.includes(d)) { bump(out.offChip, d); continue; }
    const more = Array.isArray(r.disciplines) ? r.disciplines.filter(x => x !== d && DISCS.includes(x)) : [];
    for (const x of more) bump(out.second, d + " also " + x);
    const g = typeof r.grade === "string" ? r.grade.trim() : "";
    if (!g) { bump(out.ungraded, d); continue; }
    const nums = routeScaleNums(r), carried = OFFERS[d].filter(s => nums[s] != null);
    if (!carried.length) { bump(out.noScale, d); out.noScaleGrades[d] = out.noScaleGrades[d] || {}; bump(out.noScaleGrades[d], g + " [" + r.grade_system + "]"); }
    for (const s of carried) if (!inBucket(s, nums[s])) { bump(out.between, d + " on " + s); const k = d + " on " + s; out.betweenGrades[k] = out.betweenGrades[k] || {}; bump(out.betweenGrades[k], g + " = " + nums[s]); }
    // The stored headline number against the one parser, on the row's own scale.
    const gs = r.grade_system, want = gs && ["yds", "v", "wi", "m", "aid"].includes(gs) ? gradeNumFrom(g, gs) : null;
    if (want != null && r.grade_num != null && Math.abs(Number(r.grade_num) - want) > 0.001) { bump(out.numDisagrees, d + " [" + gs + "]"); const k = d + " [" + gs + "]"; out.numDisagreeSamples[k] = out.numDisagreeSamples[k] || {}; bump(out.numDisagreeSamples[k], g + ": stored " + r.grade_num + ", text reads " + want); }
    // A boulder problem graded only in 5.x is read as a V number; a roped climb graded only in V has no 5.x.
    if (d === "bouldering" && /\b5\.\d/.test(g) && !/\bV\s*(\d|B|-?\s*easy)/i.test(g)) { out.boulderYds++; if (out.boulderYdsSamples.length < 400) out.boulderYdsSamples.push([r.id, r.area_id, r.name, g, r.grade_system, r.grade_num, r.length_m, r.pitches]); }
    if (["sport", "trad", "toprope"].includes(d) && /\bV\s*(\d|B\b)/.test(g) && !/\b5\.\d/.test(g)) { out.rockV++; if (out.rockVSamples.length < 400) out.rockVSamples.push([r.id, r.area_id, r.name, g, r.grade_system, r.grade_num]); }
  }
}
console.log(`${out.total} climbs in ${files.length} files`);
console.log("\nPer type:", DISCS.map(d => d + " " + (out.perDisc[d] || 0)).join(", "));
console.log("Type not on any chip:", JSON.stringify(out.offChip));
console.log("\nA second type the chips do not find the climb under (first type also second type):"); for (const [k, n] of top(out.second, 40)) console.log("  " + n + "  " + k);
console.log("\nNo grade text at all (a grade range hides these, as the sheet says):", JSON.stringify(out.ungraded));
console.log("\nGraded, but no number on any scale the type offers (hidden by ANY grade range):"); for (const d of DISCS) if (out.noScale[d]) console.log(`  ${d}: ${out.noScale[d]} of ${out.perDisc[d]}  e.g. ${top(out.noScaleGrades[d], 14).map(e => e[0] + " x" + e[1]).join(" | ")}`);
console.log("\nA number no single-grade option covers (found by a range, missed by From = To):"); for (const [k, n] of top(out.between, 30)) console.log(`  ${n}  ${k}  e.g. ${top(out.betweenGrades[k], 8).map(e => e[0] + " x" + e[1]).join(" | ")}`);
console.log("\nStored number disagrees with the grade text:"); for (const [k, n] of top(out.numDisagrees, 30)) console.log(`  ${n}  ${k}  e.g. ${top(out.numDisagreeSamples[k], 8).map(e => e[0] + " x" + e[1]).join(" | ")}`);
console.log(`\nBoulder problems graded in 5.x alone: ${out.boulderYds}; roped climbs graded in V alone: ${out.rockV}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
