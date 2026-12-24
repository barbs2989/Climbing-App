// Tier 10-19 wave 52: r1161-r1168 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1161: {
    pa_damnation_wall: [[" where a toprope fall can leave you hanging well out from the rock", ""], [" The approach trail is short and steep, and turns very slick when wet or covered in leaves and pine needles.", ""]],
    pa_lower_walls: [["are the first rock you meet on the drive up to Donation Rocks", "are the lowest of the walls at Donation Rocks"], ["from 5.5 up through 5.9 and beyond", "from 5.5 up through 5.9"], [" and suits both newer and seasoned climbers", ""], [" The walk in is very short and crosses a stream bed.", ""]],
    pa_white_deer_lake_bouldering: [[", reached along White Deer Lake Road off Route 402", ", along White Deer Lake Road"], ["The rock is good quality and the walks are short.", "The rock is good quality."]],
  },
  1162: { qc_for_t_du_marquis: [[" a short way off the road", ""]] },
  1163: {
    sd_mustang_ranch: [["is the first part you reach, fairly close to the road,", "lies closest to the road,"]],
    sd_the_construction_zone: [[" The walk takes about 15 minutes, starting on the Blackberry Trail and finishing on a narrow path over rocky saddles and gullies.", ""], [" that suit someone learning to lead", ""]],
    tn_center_hill_lake: [[" that are reached by boat", ""]],
  },
  1167: {
    va_rhododendron_gap_bouldering: [[" Getting to it means a longer walk than the boulders inside the state park require, with rough, uphill going on the way in, so a visit tends to fill a whole day or more.", ""]],
    va_ridgeline_boulders: [[" Reaching it takes real effort, since the walk up is very steep.", ""]],
  },
  1168: { wa_mine_wall_area: [["that you meet on the brief walk in to Mine Wall", "below Mine Wall"]] },
};
const skips = {
  1162: { pa_whittaker_trail_head_memorial_park: "Second source is a single-wall page.", ri_snake_den_south: "Thin pages; text is mostly road directions." },
  1163: { sd_cell_one_valley: "Region page is a location note only; rest are sub-area and single-boulder pages." },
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
