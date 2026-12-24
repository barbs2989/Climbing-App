// Tier 10-19 wave 58: Alamo + r1188-r1190 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1185: { co_alamo_ridge: [["made mainly of smaller boulders with a few taller spires", "mostly small boulders plus a handful of taller spires"]] },
  1188: { co_ridgway_state_park: [["It sits right by the Nature Trail in shady pinyon and juniper woods, around five minutes south of the Dutch Charlie visitor center. For the Waterview Cliffband, head west from the same visitor center on the Overlook Trail, scramble down through the rock layer and follow its foot southward, a walk of about five minutes.", "It sits by the Nature Trail in shady pinyon and juniper woods. The Waterview Cliffband is part of the sandstone rim."]] },
  1189: { co_valhalla: [[" Walk-ins are short, about two to ten minutes through scrub oak.", ""], [", just off the road,", ""]] },
  1190: {
    ct_mile_of_ledges: [[" From Greer Road, the blue-blazed trail reaches Petro Cliffs in about half an hour and Raven's Roost roughly ten minutes later, after a stream crossing.", ""], [", provided you judge the rock carefully", ""]],
    ct_paugussett_state_forest_lower_section: [[" Walking off it is a long way round, so downclimbing is the better choice.", ""]],
  },
};
const skips = {
  1188: { co_ridge_the: "Seasonal closure covers more than half the year.", co_stonewall_the: "Source says the best crags are private and some faces closed." },
  1190: { ct_darrow_pond_area: "Too thin once approach text was cut." },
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
