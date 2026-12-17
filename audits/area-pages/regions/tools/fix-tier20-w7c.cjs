// Tier 20-49 wave 7c: r552/r553 copy hits, r558-r560 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  552: {
    bc_strathcona_provincial_park: [["is centred on Crest Creek Crags, at the western edge of the park near Gold River.", "is centred on Crest Creek Crags, near Gold River on the park's west side."]],
  },
  553: {
    ca_thurman_flat: [["and it can be dusty depending on the time of year.", "and in some seasons the rock is dusty."]],
  },
  558: {
    or_xx_the_zoo: [
      ["The stats show grades from 5.7 up through 5.11,", "Grades run from 5.7 up through 5.11,"],
      ["into the early evening, which makes it a comfortable choice on cool days.", "into the early evening."],
    ],
    tn_sucka_cave: [["That makes warmer weather the better time to come, and the rock wants several dry days after rain.", "The rock needs several dry days after rain."]],
    tx_buzzard_s_roost: [
      ["is a climbing formation in Texas, and trad is its main business:", "is a climbing formation in Texas where the climbing is mostly trad:"],
      ["a few routes start inside caves formed by big boulders, which can be a good option in summer when other rock is too hot to touch.", "a few routes start inside caves formed by big boulders."],
    ],
    tx_weir_dam_area: [["and sit in full sun all day, so they suit chilly winter days or early starts, and there is little shade by afternoon.", "and sit in full sun all day, with little shade."]],
  },
  559: {
    ut_gully_of_higher_education_area: [
      ["on quartzite whose quality varies more than at other popular canyon crags.", "on quartzite of varied quality."],
      ["in summer, and spring and fall afternoons are the best times to climb.", "in summer."],
    ],
    ut_lisa_falls: [["has slabs that suit beginners, though some routes are runout.", "has low-angle slabs, though some routes are runout."]],
    ut_marjum_canyon: [["The rock is sharp, so fingertips take a beating.", "The rock is sharp."]],
  },
  560: {
    wa_canopy_crag_group: [["and they collect pine needles but dry fairly quickly, so it suits newer leaders.", "and they collect pine needles but dry fairly quickly."]],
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
