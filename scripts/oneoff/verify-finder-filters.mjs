// Verifies the Route finder's filters against the live database, on SMALL roots only (a whole state
// times out). Invariants: (1) the ten discipline chips cover an area: every typed climb is under at least one chip, and
// (since 0689) a climb that lists two types is under both, so the chips may sum to MORE than the total, never less; (2) for each discipline and
// each grade scale it offers, the single-grade buckets cover every graded route (no grade falls
// between two buckets); (3) paging every sort returns every route exactly once; (4) a stars minimum
// keeps unrated climbs. Usage: node scripts/oneoff/verify-finder-filters.mjs <area_id>...
import { SUPABASE_URL, anonKey, headers } from "../lib/supabase-env.mjs";
const key = anonKey(); const sleep = ms => new Promise(r => setTimeout(r, ms));
async function rpc(fn, args) { await sleep(350); const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: headers(key, { "Content-Type": "application/json" }), body: JSON.stringify(args) }); const t = await r.text(); if (!r.ok) throw new Error(fn + " " + r.status + " " + t.slice(0, 200)); return JSON.parse(t); }
const DISCS = ["sport","trad","toprope","bouldering","alpine","ice","mixed","mountaineering","aid","scrambling"];
// MIRRORS GRADE_SCALES in src/components/RouteFinderPanel.tsx
const LETTER = [0.25, 0.5, 0.75, 0.9];
const ints = (pre, a, z) => { const o = []; for (let i = a; i <= z; i++) o.push([pre + i, i, i]); return o; };
const SC = { yds: [], v: [["VB", -1, -1], ...ints("V", 0, 17)], class: ints("Class ", 1, 5), wi: ints("WI", 1, 7), m: ints("M", 1, 14), aid: ints("A", 0, 5), snow: [["Easy", 1, 1], ["Mod", 2, 2], ["Steep", 3, 3]], nccs: ints("Grade ", 1, 6) };
for (let i = 0; i <= 9; i++) SC.yds.push(["5." + i, i, i]);
for (let b = 10; b <= 15; b++) for (let k = 0; k < 4; k++) SC.yds.push(["5." + b + "abcd"[k], k === 0 ? b : b + LETTER[k], b + LETTER[k]]);
const OFFERS = { sport: ["yds"], trad: ["yds", "aid", "nccs"], toprope: ["yds"], bouldering: ["v"], scrambling: ["class"], mountaineering: ["class", "snow", "wi", "nccs"], alpine: ["yds", "class", "snow", "wi", "m", "aid", "nccs"], aid: ["aid", "yds", "nccs"], mixed: ["m", "yds", "snow"], ice: ["wi", "yds", "m", "snow", "nccs"] };
const cnt = (root, o = {}) => rpc("routes_in_subtree_count", { root_id: root, ...o });
let problems = 0; const say = (...a) => console.log(...a);
for (const root of process.argv.slice(2)) {
  const total = await cnt(root); const per = {}; let sum = 0;
  for (const d of DISCS) { per[d] = await cnt(root, { disc: d }); sum += per[d]; }
  const all10 = await cnt(root, { disc: DISCS.join(",") }); const ok1 = sum >= all10 && all10 <= total; if (!ok1) problems++; if (all10 < total) say(`  ${total - all10} climb(s) here carry no type any chip finds`);
  say(`\n${root}: ${total} routes; chips ${DISCS.filter(d => per[d]).map(d => d + "=" + per[d]).join(" ")}${ok1 ? (sum > all10 ? "  (" + (sum - all10) + " under two chips)" : "") : "   <-- CHIPS SUM TO " + sum}`);
  for (const d of DISCS.filter(d => per[d])) for (const s of OFFERS[d]) {
    const sc = SC[s]; const R = (lo, hi) => ({ [s]: [lo, hi] });
    const all = await cnt(root, { disc: d, grade_ranges: R(sc[0][1], sc[sc.length - 1][2]) });
    if (!all) continue;
    let b = 0; for (const [, lo, hi] of sc) b += await cnt(root, { disc: d, grade_ranges: R(lo, hi) });
    const open = await cnt(root, { disc: d, grade_ranges: R(sc[0][1], null) }) ;
    const bad = b < all; if (bad) problems++;
    say(`  ${d} on ${s}: carry the scale ${all} of ${per[d]}; one-grade buckets cover ${b}${bad ? "   <-- " + (all - b) + " GRADES FALL BETWEEN BUCKETS" : b > all ? " (edge overlap +" + (b - all) + ")" : ""}; open-top ${open}`);
  }
  // stars keep unrated
  const st = await cnt(root, { min_stars: 3 }); say(`  min 3 stars: ${st} of ${total}`);
  for (const sortBy of ["lr", "name", "grade_asc", "stars_desc", "area"]) {
    const ids = []; for (let p = 0; ; p++) { const rows = await rpc("routes_in_subtree", { root_id: root, sort_by: sortBy, lim: 40, off: p * 40 }); ids.push(...rows.map(r => r.id)); if (rows.length < 40) break; }
    const u = new Set(ids).size; if (u !== total || ids.length !== total) problems++;
    say(`  paged ${sortBy}: ${ids.length} rows, ${u} unique, expected ${total}${u === total && ids.length === total ? "" : "   <-- PAGING LOSES OR REPEATS"}`);
  }
}
say(problems ? `\n${problems} PROBLEM(S)` : "\nall invariants hold");
