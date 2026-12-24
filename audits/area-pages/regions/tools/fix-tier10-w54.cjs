// Tier 10-19 wave 54: OSHA + r1170-r1172 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1163: { sd_the_construction_zone: [["OSHA Formation, the northernmost wall, has easier trad climbs.", "The northernmost wall has easier trad climbs."]] },
  1170: { wv_devil_s_nose: [[" Getting to the rock takes a rugged hike, with a footbridge over Meadow Branch along the way.", ""]] },
  1172: {
    ab_catamount: [["Plan on about 40 minutes of hiking up the canyon to reach it, the first big wall beyond the fork. It takes the sunny left side as you head in,", "It is the first big wall beyond the fork in the canyon, on the sunny left side,"], [", so bouldering power and a stick clip are important", ""]],
    ab_quaite_valley: [["meeting the Trans-Canada Highway a little east of Heart Creek", "a little east of Heart Creek"], [" An old decommissioned road serves as the valley trail, and the walk to these crags takes about 20 to 25 minutes.", ""]],
  },
};
const skips = {
  1170: { wv_bridge_boulders: "Too thin once approach and session advice was cut." },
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
