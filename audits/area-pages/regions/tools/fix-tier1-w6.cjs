// Tier 1-4 wave 6: reviewer cuts. Never re-run.
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..") + "/";
const fixes = {
 "bc_haihte_range": [
  [
   "rising at the southern tip of Woss Lake above the coastal communities of Tahsis and Zeballos. The range is essentially",
   "rising at the southern tip of Woss Lake, with Tahsis and Zeballos the nearest towns on the coast. It is essentially"
  ]
 ],
 "id_bitterroot_mountains": [
  [
   "On the Idaho side of the Bitterroot Mountains, climbing means",
   "Climbing in Idaho's part of the Bitterroot Mountains means"
  ]
 ],
 "nv_white_mountains": [
  [
   ", inside the Boundary Peak Wilderness of the Inyo National Forest.",
   ", in wilderness within Inyo National Forest."
  ]
 ],
 "nm_hermit_peak": [
  [
   "in the Sangre de Cristo Mountains of northern New Mexico, about 20 miles northwest of Las Vegas, within",
   "in northern New Mexico's Sangre de Cristo Mountains, up to the northwest of the town of Las Vegas, within"
  ]
 ],
 "or_strawberry_mountains": [
  [
   " For Rabbit Ears, plan on summer or fall, since snow can block the high road into early summer.",
   " Summer and fall are the seasons for Rabbit Ears."
  ]
 ],
 "ut_dinosaur_national_monument": [
  [
   ", so expect adventure more than developed cragging. Trad climbing is what you will find at places such as Elephant Toes Butte. For a mountain day, Split Mountain,",
   ". There is trad climbing at places such as Elephant Toes Butte. Split Mountain,"
  ]
 ]
};
const skips = {
 "va_crabtree_falls": "Reviewer: signs at the falls warn people off climbing the rocks beside it."
};
const files = {}; for (const f of fs.readdirSync(D)) if (/^batch-r(148[89]|149|1[56])/.test(f)) files[f] = JSON.parse(fs.readFileSync(D + f));
const own = id => { const f = Object.keys(files).find(k => files[k][id]); if (!f) throw new Error("no " + id); return f; };
const dirty = new Set();
for (const [id, reps] of Object.entries(fixes)) { const f = own(id), e = files[f][id]; for (const [o, n] of reps) { if (!e.blurb.includes(o)) throw new Error(id + ": " + o); e.blurb = e.blurb.replace(o, n); } dirty.add(f); }
for (const [id, why] of Object.entries(skips)) { const f = own(id); delete files[f][id]; (files[f]._skipped = files[f]._skipped || {})[id] = why; dirty.add(f); }
for (const f of dirty) fs.writeFileSync(D + f, JSON.stringify(files[f], null, 1) + "\n");
console.log("ok", dirty.size, "files");
