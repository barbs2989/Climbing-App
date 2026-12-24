// Tier 10-19 wave 21b: r1042-r1046 (w21 threw at r1042 after saving r1038-r1041) review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1042: {
    ma_concord_st_entrance: [["it is easy to walk past, so watch for it along the trail.", "it is easy to walk past."]],
    ma_rocky_woods: [[", both held by the Trustees of Reservations", ""], [" It is reached on foot by the trails past Chickering Pond.", ""]],
    mn_hubers_the: [[", with plenty of other local crags close by for a longer day", ""]],
  },
  1043: {
    mt_chestnut_mountain_crag: [[" Getting there is tiring and the way is not obvious, partly because you come down on the crag from above, so allow time to find it.", ""], [" It makes for a long day out.", ""]],
    mt_hold_up_above_the_road: [["This is the upper tier of the Hold Up area", "Hold Up Above the Road is the upper tier of the Hold Up area"], ["Little Horn Crag, about ten minutes from the road, is a friendly place for first leads and for children, and a second anchor above a ledge lets climbers practise multipitch belays.", "Little Horn Crag is about ten minutes from the road."]],
    mt_pull_out_area: [["Vicarious Area stands apart from the bulk of the Neat Rock bouldering and takes more effort: the direct way up is short but steep, loose and choked with half-burned trees and brush that snag a crash pad, while a longer route over the top of the formation is easier going.", "Vicarious Area stands apart from the bulk of the Neat Rock bouldering."], [", which helps when other areas are too cold", ""]],
  },
  1045: { nv_the_lost_city: [[" The hike in branches off the Kraft Mountain loop into a sandy gully and takes about 30 to 35 minutes, often longer when the day is warm and the trail is in the sun.", ""]] },
  1046: { nh_pulpit_rock_area: [["a little over three and a half miles from Center Sandwich along Sandwich Notch Road, which narrows to a single dirt lane on the way", "along Sandwich Notch Road"]] },
};
const skips = {
  1043: { mt_bozeman_area: "Sources are local news and magazine pages." },
  1046: { nm_nosos: "Second source is a blog copy on a CDN." },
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
