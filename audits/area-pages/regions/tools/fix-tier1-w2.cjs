// Tier 1-4 wave 2: reviewer cuts. Never re-run.
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..") + "/";
const fixes = {
 "co_gore_canyon": [
  [
   " leads to Class IV to V rapids, so whitewater skill is part of the price of entry.",
   " leads to Class IV to V rapids."
  ]
 ],
 "mn_mn_canada_border_areas": [
  [
   "Water is the usual way in to much of the rock, so plan on a boat or canoe, and",
   "Water is the usual way in to much of the rock, and"
  ]
 ],
 "ab_silver_city": [
  [
   "Getting to it takes a solid uphill walk: start at the Rockbound Lake trailhead, climb for roughly an hour, then watch for a path branching left into the trees just past a boardwalk. It meets the right-hand end of the crag after about another quarter hour.",
   "Getting to it takes a solid uphill walk of more than an hour."
  ]
 ],
 "bc_battle_range": [
  [
   " and granitic, and they make serious mountaineering country.",
   " and granitic."
  ]
 ],
 "bc_twin_falls": [
  [
   " To reach it, follow the hiking path past the viewing platform, push through brush down to the creek, cross, and head up the creek bed into the amphitheater.",
   ""
  ]
 ],
 "co_lizard_lake": [
  [
   " The drive continues past town onto rough dirt road toward Crystal, where a high clearance vehicle is strongly advised.",
   ""
  ]
 ]
};
const skips = {
 "co_parachute_battlement_mesa": "Reviewer: a page warns of private land and permission needed for part of the access.",
 "ri_diamond_hill_dem": "Reviewer: the hill's main cliff is closed to climbing.",
 "co_handies_peak": "Reviewer: one page is hiking only and the other is mostly about future potential.",
 "ok_hominy": "Reviewer: a page says walking in may be trespassing.",
 "co_rist_canyon": "Reviewer: a page says most of the canyon is private land."
};
const files = {}; for (const f of fs.readdirSync(D)) if (/^batch-r(148[89]|149|1[56])/.test(f)) files[f] = JSON.parse(fs.readFileSync(D + f));
const own = id => { const f = Object.keys(files).find(k => files[k][id]); if (!f) throw new Error("no " + id); return f; };
const dirty = new Set();
for (const [id, reps] of Object.entries(fixes)) { const f = own(id), e = files[f][id]; for (const [o, n] of reps) { if (!e.blurb.includes(o)) throw new Error(id + ": " + o); e.blurb = e.blurb.replace(o, n); } dirty.add(f); }
for (const [id, why] of Object.entries(skips)) { const f = own(id); delete files[f][id]; (files[f]._skipped = files[f]._skipped || {})[id] = why; dirty.add(f); }
for (const f of dirty) fs.writeFileSync(D + f, JSON.stringify(files[f], null, 1) + "\n");
console.log("ok", dirty.size, "files");
