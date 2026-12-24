// Tier 10-19 wave 56: r1176-r1178 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1176: {
    ca_conrad_rock: [[" A trail leads past Target Rock to reach it in about 10 to 15 minutes.", ""], [", with slabby climbing close to the road", ", with slabby climbing"]],
    ca_crane_the: [[", and it takes about seven minutes to walk there from the parking area", ""], [", about a five-minute walk from the car,", ","]],
  },
  1177: {
    ca_dakota_domes_the: [[" Getting there takes five to ten minutes from the road, following the marked path toward the Comic Book and branching west where it forks.", ""]],
    ca_dana_plateau_2: [["The usual walk in starts near Tioga Lake and follows Glacier Creek up its canyon to the top, gaining around 3,000 feet in one to three hours depending on fitness. From there, most routes are reached by scrambling steeply down to their base.", "Most routes start below the rim of the plateau."]],
    ca_deadman_ii: [["so plan on mornings or late in the day if you want shade", "so shade comes mainly early and late in the day"], ["is the first one you meet on the trail in and holds", "holds"]],
    ca_deep_creek_narrows: [[" A trail drops downhill to the water, and some scrambling gets you to the base of the climbs.", ""], [", though reaching some lines in spring may mean an exposed traverse to stay dry", ""]],
    ca_dutch_creek_falls: [["about half a mile down the Dutch Creek Trail", "along the Dutch Creek Trail"], [", and the last drop down to it is steep, with a rope on the trail to help", ""], ["Watch for poison oak, especially low down.", "Poison oak grows there, especially low down."]],
  },
  1178: { ca_ellery_bowl: [[" Reaching the rock means a stiff uphill slog over talus.", ""], [", and it takes about 45 minutes to walk up", ""], [", and needs roughly twice the approach time", ""]] },
};
const skips = {
  1177: { ca_deep_center_crags: "No page uses this region's name; sources are two sub-area pages." },
  1178: { ca_greenhouse_and_alpine_rocks: "Thin second pages; too thin once the approach was cut." },
};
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
