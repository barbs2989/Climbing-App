// Tier 1-4 wave 4: reviewer cuts. Never re-run.
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..") + "/";
const fixes = {
 "ak_stikine_ice_cap": [
  [
   " and frequent thick fog, and plan an expedition with that in mind.",
   " and frequent thick fog."
  ]
 ],
 "ca_kennedy_meadows": [
  [
   "Kennedy Meadows is a resort and pack station on Highway 108,",
   "Kennedy Meadows lies on Highway 108,"
  ]
 ],
 "wa_chiwaukum_range": [
  [
   "Climbing here is mountain travel, mostly scrambling",
   "Climbing here is mostly scrambling"
  ]
 ],
 "wy_green_river_area": [
  [
   " in the range, which helps explain why it sees less climbing attention. Ram's Head Buttress Area also has climbing.",
   " in the range."
  ]
 ],
 "bc_joffre_group": [
  [
   "This is mountaineering country, where getting up a summit can involve",
   "Getting up a summit can involve"
  ]
 ],
 "id_salmon_river_south_fork": [
  [
   "Some of the ice has been developed, while plenty more has gone unreported, and climbing",
   "Climbing"
  ]
 ]
};
const skips = {};
const files = {}; for (const f of fs.readdirSync(D)) if (/^batch-r(148[89]|149|1[56])/.test(f)) files[f] = JSON.parse(fs.readFileSync(D + f));
const own = id => { const f = Object.keys(files).find(k => files[k][id]); if (!f) throw new Error("no " + id); return f; };
const dirty = new Set();
for (const [id, reps] of Object.entries(fixes)) { const f = own(id), e = files[f][id]; for (const [o, n] of reps) { if (!e.blurb.includes(o)) throw new Error(id + ": " + o); e.blurb = e.blurb.replace(o, n); } dirty.add(f); }
for (const [id, why] of Object.entries(skips)) { const f = own(id); delete files[f][id]; (files[f]._skipped = files[f]._skipped || {})[id] = why; dirty.add(f); }
for (const f of dirty) fs.writeFileSync(D + f, JSON.stringify(files[f], null, 1) + "\n");
console.log("ok", dirty.size, "files");
