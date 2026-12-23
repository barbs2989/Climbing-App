// Tier 10-19 wave 21: r1038-r1046 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1038: {
    ca_wishon_reservoir: [[" It suits beginners and children, since an easy scramble leads to bolted toprope anchors.", ""]],
    co_corridor_the_2: [["It sits beside the main wash, and can be reached from that side or by scrambling over the cliff from the Damocles Boulders.", "It sits beside the main wash."]],
    co_hick_area_bouldering: [["Reaching them takes about 20 minutes on the Maxwell Falls Trail, crossing Maxwell Creek on a wooden bridge, with the blocks just above the path. The hike back out takes noticeably longer because it climbs.", "The blocks sit just above the Maxwell Falls Trail, about 20 minutes in."]],
  },
  1039: {
    co_lady_moon_areas: [[", and they are among the most noticeable rock features along the road there", ""]],
    co_low_hanging_fruit_crag: [[", so traffic noise is part of the day", ""]],
    co_rifle_arch: [[", although the trail can be very muddy then", ""]],
  },
  1040: {
    co_salt_creek_canyon_sinbad_valley: [["It is remote, and cell service disappears as you head deeper in.", "It is remote."]],
    co_tiger_cliff: [[" The walk from the lake takes about an hour and a half, following faint paths and then the main drainage across a broad meadow at treeline.", ""]],
  },
  1041: { id_palisades_creek: [["reached from the Swan Valley and Irwin side by a walk of roughly two miles up the creek trail", "about two miles up the creek trail"], [", weighted toward the harder end, so the area suits intermediate and expert sport climbers best", ", weighted toward the harder end"]] },
  1042: {
    ma_concord_st_entrance: [["it is easy to walk past, so watch for it along the trail;", "it is easy to walk past;"]],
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
  1038: { co_candel_area_the: "Second source is a blog." },
  1039: { co_ilium_boulders: "Second source is a tourism page." },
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
