// Tier 10-19 wave 28: r1071-r1073 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1071: {
    co_fremont_pass: [["It stands near the Climax Mine off US 24, roughly five miles from the summit of the pass, and the walk in is short, with one stream to cross.", "It stands near the Climax Mine."], [" After rain, give the rock there until past noon to dry.", ""]],
    co_lodgepole_campground: [["about 14 miles from Almont", "near Almont"], [" Walks are short, around ten minutes at the very most.", ""]],
  },
  1072: {
    co_manassa: [[", with Alamosa about half an hour to the north", ", south of Alamosa"], ["so that you pass them one after another from the parking area:", "one after another:"], [" The walk up to the first of them takes around ten minutes.", ""]],
    co_sarvis_creek_domes: [[" Expect a hike of about a mile and a half, crossing two meadows that are often boggy.", ""], [" and the first one you come to on the way in, and it", ", and it"]],
  },
  1073: { ct_firetown_road: [[", where most of the rock is only a short stroll off the road", ""], [", a couple of hundred feet in from the road", ""]] },
};
const skips = {};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  save(n, b);
}
console.log("ok");
