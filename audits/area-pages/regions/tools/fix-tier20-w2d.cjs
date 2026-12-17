// Tier 20-49 wave 2d: r498-r500 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  498: {
    ok_osage_hills_state_park: [[" The harder problems are well represented, so this is a place for climbers working in the middle and upper grades.", ""]],
    qc_le_ste_h_l_ne_bouldering: [["are made harder by excluded holds or sit starts, so a grade may not match how a problem usually goes.", "are made harder by excluded holds or sit starts."]],
    pa_colflesh_area: [["Fall and spring suit the park best,", "Fall and spring are the main seasons in the park,"]],
  },
  499: {
    sd_moonlight_ridge: [["Moonlight Ridge sits in Custer State Park in South Dakota, within the Needles,", "Moonlight Ridge is in the Needles of South Dakota,"]],
    ut_challenge_buttress: [["grades reach up to 5.11 with plenty of climbs below that.", "grades reach up to 5.11, with most climbs below that."]],
  },
  500: {
    wy_shipyard_the: [["At Mytho Wall, spring and fall are good seasons and the wall is shaded until about noon in summer.", "Spring and fall are the main seasons at Mytho Wall."]],
    wa_summit_area: [["so many climbers top-rope the moderates from fixed anchors and trees.", "and many moderates are top-roped from fixed anchors and trees."]],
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
