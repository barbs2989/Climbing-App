// Tier 10-19 wave 24: r1050-r1052 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1050: {
    qc_la_pocatiere: [["roughly an hour's drive east of Quebec City", "east of Quebec City"]],
    sd_isolated_spires: [[" Reaching most of them takes a hike through backcountry, and finding the way is largely up to you.", ""], [" on the drive toward Sylvan Lake", ""], [", and the walk in to it crosses plenty of downed timber and boulders", ""]],
  },
  1051: { tn_highball_area: [[", which makes it a place to get used to height", ""], [" that are easy to reach from above", ""], ["sees the most sun, so it is the better choice after rain.", "sees the most sun."]] },
  1052: {
    ut_hite_area: [["reached from Utah Highway 95 on the way down to Hite", "beside Utah Highway 95 above Hite"]],
    ut_parking_lot_area: [["This bouldering spot in Little Cottonwood Canyon consists of", "Parking Lot Area is a bouldering spot in Little Cottonwood Canyon made up of"]],
    ut_smithfield_dry_canyon: [[", and you get to the rock by hiking up the canyon trail", ""]],
    ut_south_corridor: [[", with a walk of ten to twenty minutes", ""], [" A 60-meter rope, one set of cams and around ten draws cover the usual needs.", ""]],
  },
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
