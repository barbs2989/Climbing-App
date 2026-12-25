// Tier 1-4 wave 5: reviewer cuts. Never re-run.
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..") + "/";
const fixes = {
 "ca_mount_stewart": [
  [
   " Parties on the West Pillar are better off descending to the west without continuing to the summit.",
   ""
  ]
 ],
 "ca_mortar_rock_park": [
  [
   " This is a neighborhood park that people other than climbers use too. The rock also has mortar holes of importance to the Ohlone people, which climbers should take care not to damage.",
   " The rock also has mortar holes of importance to the Ohlone people."
  ]
 ],
 "ca_old_woman_mountains": [
  [
   "Getting there takes a long drive on desert dirt roads, where a high-clearance or four-wheel-drive vehicle is strongly advised, and then a hike of about 2 miles.",
   "Getting there takes a long drive on desert dirt roads and then a hike of about 2 miles."
  ]
 ],
 "ca_sheep_peak": [
  [
   " and is the natural first choice, while the North Buttress offers another option, and there is room for more routes to be developed.",
   ", and the North Buttress offers another option."
  ]
 ],
 "co_chris_park": [
  [
   "Climbing development has been slight so far, which leaves room for people interested in putting up new routes.",
   "Climbing development has been slight so far."
  ]
 ],
 "me_swan_s_island": [
  [
   ", and many of those trees are shallow-rooted and need checking before anyone trusts them.",
   ", and many of those trees are shallow-rooted."
  ]
 ],
 "nv_santa_rosa_range": [
  [
   " There may be further climbing still to be developed in Falls Canyon and elsewhere on the western side of the range.",
   ""
  ]
 ],
 "wa_wilmans_peak_group": [
  [
   "Scrambling and alpine climbing are what you come for: Wilmans Peak",
   "The climbing is scrambling and alpine: Wilmans Peak"
  ]
 ],
 "wa_middle_peak_2": [
  [
   "with our graded climbs at 5.13",
   "with the graded climbing at 5.13"
  ]
 ],
 "wy_granite_creek_towers": [
  [
   "The climbing here is traditional, and both the rock and the routes are mediocre at best, so the appeal lies mainly in their striking shapes.",
   "The climbing here is traditional, and the appeal lies mainly in their striking shapes rather than in the quality of the rock."
  ]
 ],
 "ak_hayes_glacier": [
  [
   " This is mountaineering country. At 13,832 feet,",
   " At 13,832 feet,"
  ]
 ]
};
const skips = {
 "nc_nolichucky_gorge": "Reviewer: a search result mentions an access warning after Hurricane Helene that the fetched pages neither confirm nor rule out."
};
const files = {}; for (const f of fs.readdirSync(D)) if (/^batch-r(148[89]|149|1[56])/.test(f)) files[f] = JSON.parse(fs.readFileSync(D + f));
const own = id => { const f = Object.keys(files).find(k => files[k][id]); if (!f) throw new Error("no " + id); return f; };
const dirty = new Set();
for (const [id, reps] of Object.entries(fixes)) { const f = own(id), e = files[f][id]; for (const [o, n] of reps) { if (!e.blurb.includes(o)) throw new Error(id + ": " + o); e.blurb = e.blurb.replace(o, n); } dirty.add(f); }
for (const [id, why] of Object.entries(skips)) { const f = own(id); delete files[f][id]; (files[f]._skipped = files[f]._skipped || {})[id] = why; dirty.add(f); }
for (const f of dirty) fs.writeFileSync(D + f, JSON.stringify(files[f], null, 1) + "\n");
console.log("ok", dirty.size, "files");
