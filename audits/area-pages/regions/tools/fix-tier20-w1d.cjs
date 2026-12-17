// Tier 20-49 wave 1d: precheck rewords (r469, r481) + r471-r473 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  469: {
    ca_southern_yosemite: [["stretching from Wawona in the west to the Clark Range in the east.", "reaching east from Wawona as far as the Clark Range."]],
    ca_wastelands_the: [
      ["made up of boulders scattered across the base of Queen Mountain.", "spread around the foot of Queen Mountain."],
      ["The area is split into two sections, The Separate Boulders and The Larry Flynt Boulders, and The Separate Boulders holds the most climbs.",
       "The Separate Boulders holds the most climbs, and The Larry Flynt Boulders is the other section."],
    ],
  },
  481: {
    sd_palisades_state_park_bouldering: [["gets shade almost all day and has good tree cover,", "is shaded for most of the day under thick trees,"]],
  },
  471: {
    me_big_chick_hill: [[" The Oven Wall suits a day when the air is cool and you want to stay warm.", ""]],
    me_ten_degree_wall: [
      ["The Main Wall is the centerpiece: clean granite", "The Main Wall is clean granite"],
      ["The Central Wall is its largest section and has many multi-pitch routes,", "The Central Wall has many multi-pitch routes,"],
      ["East Side offers climbs", "East Side has climbs"],
    ],
  },
  472: {
    nh_north_bald_cap: [
      ["holds the most climbs; there is always a route in the shade there.", "holds the most climbs, and some of its routes are always in shade."],
      [" The cliff feels isolated.", ""],
    ],
    nm_sugarite_canyon_state_park: [["Spring and fall suit the cliff best,", "Spring and fall are the main seasons,"]],
  },
  473: {
    ok_crab_eyes: [["A few sport routes, some aid routes and a small bouldering area round out the mix.", "There are also a few sport routes, some aid routes and a small bouldering area."]],
    on_lake_superior_e_sault_st_marie_to_marathon_includes_mon: [["and there is plenty of multi-pitch ice.", "and there is a lot of multi-pitch ice."]],
    or_student_wall: [["with plenty of climbs in the 5.10", "with many climbs in the 5.10"]],
    or_the_monument: [["at Smith Rock in Central Oregon, and it is visited less than the main areas.", "at Smith Rock in Central Oregon."]],
    qc_parc_national_des_grands_jardins: [["Mont Eudore-Fortin adds more trad routes.", "Mont Eudore-Fortin has more trad routes."]],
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
