// Tier 1-4 wave 3: reviewer cuts. Never re-run.
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..") + "/";
const fixes = {
 "nv_water_canyon": [
  [
   ", about a ten minute drive from town, on ground that is mostly managed by the BLM.",
   ", about a ten minute drive from town."
  ],
  [
   " has been developed, so there is room to explore for new boulder problems and some roped lines.",
   " has been developed."
  ]
 ],
 "nh_stairs_mountain": [
  [
   " The walk in is fairly straightforward and uses the Stairs Col trail. Plan on about 25 minutes to Back Stairs, which involves some bushwhacking at the end, and around 45 minutes to the Giant Stairs cliff. The Up Stairs sits a further 10 to 15 minutes on and holds the most climbs.",
   " The walk in is fairly straightforward, with some bushwhacking at the end to reach Back Stairs. The Up Stairs is the farthest and holds the most climbs."
  ]
 ],
 "wv_north_fork_mountain_headwall": [
  [
   ", with room for more elsewhere on the headwall",
   ""
  ],
  [
   " Black Racer Wall sits above it, reached by continuing to the trail junction and turning left to the base, and leans toward sport.",
   " Black Racer Wall sits above it."
  ]
 ],
 "wy_little_sandy_valley": [
  [
   " To reach it, head north from Little Sandy Lake to the next lake, then follow the drainage up to its base.",
   ""
  ],
  [
   "Expect about six hours of walking",
   "It is about six hours of walking"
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
