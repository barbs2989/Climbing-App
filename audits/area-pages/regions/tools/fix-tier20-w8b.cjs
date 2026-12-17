// Tier 20-49 wave 8b: r565/r568 copy-hit rewords. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  565: {
    ca_sagehen_summit_area: [["is wide-open high desert east of Mono Lake and north of the Glass Mountains,", "is wide-open high desert lying between Mono Lake to the west and the Glass Mountains to the south,"]],
    co_c_lower_tier: [["so the season can start later and end earlier than at other Golden crags.", "so their season is shorter than at the other Golden crags."]],
  },
  568: {
    ma_hemlock_pool_at_middlesex_fells: [["with a number of boulders off the Rock Circuit Trail near the pool.", "with boulders near the pool, just off the Rock Circuit Trail."]],
    ma_painted_wall_first_overlook_areas: [["Jerusalem Road as a whole has a high concentration of easy and moderate boulders.", "Across the Jerusalem Road area, most boulders are easy or moderate."]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
