// Tier 10-19 wave 40: precheck rewords + r1119-r1121 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1102: { ca_main_face_3: [["Main Face is one of the better formations in the Downtown part of Margheritaville,", "Main Face ranks among the finer formations of Margheritaville's Downtown section,"], ["is a big desert ridge of quartz monzonite domes and pinnacles at the northeast end of Fairview Valley.", "is a big desert ridge at the northeast end of Fairview Valley, with domes and pinnacles of quartz monzonite."]] },
  1103: { ca_north_horror_rock: [["North Horror Rock is a large, jumbled formation", "North Horror Rock is a big, broken-up formation"]] },
  1111: { id_moscow_mountain: [["Moscow Mountain is the high point of the Palouse Range", "Moscow Mountain is the highest summit in the Palouse Range"]] },
  1119: { ny_sky_high: [[" Reaching the cliffs takes some work, by way of the East Path and the Height-of-Land Wall, then up beside its left edge or out to the buttresses.", ""]] },
  1120: {
    nl_quidi_vidi: [["is a small wall reached by a short walk on the East Coast Trail, and its easier slab routes", "is a small wall whose easier slab routes"], [" Some sport routes there have to be topped out, a long cordelette helps with building anchors, and the uneven ground below makes a stick clip useful for the first bolts.", ""]],
    nc_greybeard_boulders: [[", about a 25 minute hike from the campground", ""]],
  },
  1121: {
    nt_burwash_big_crack: [[" A flagged trail of about 1 km through the forest takes 15 to 20 minutes, and the cliff can also be reached by boat over Yellowknife Bay. Bring extra-long slings for setting top-ropes, since some top anchors need long runs back from the edge, along with a helmet and bug spray.", ""]],
    nu_mount_asgard: [[" From Pangnirtung, parties cross the fjord by boat in ice-free conditions or by snowmobile over the ice, then trek up the valley and ford rivers along the way.", ""]],
    on_gold_mine_west: [[" A faint trail leads from the road to the rocks in three to five minutes, and there may be downed trees to step over.", ""], [", when black flies can be a nuisance,", ","]],
  },
};
const skips = {
  1120: { nc_horseshoe_rock: "Approach is tied to private land at the base, and the text leans on hardware warnings." },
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
