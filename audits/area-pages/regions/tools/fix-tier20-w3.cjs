// Tier 20-49 wave 3: r501-r506 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  501: {
    bc_old_hedley_boulders: [
      ["with plenty of edges in place of the slopers common at Squamish.", "with many edges."],
      ["Pictograph Area holds the most climbs and has the greatest concentration of quality problems here.", "Pictograph Area holds the most climbs."],
    ],
  },
  502: {
    ca_groupsites_4_5: [["Summer is hot and sunny, so mornings or shady problems work better, and winter snow often covers the mountain.", "Summer is hot and sunny, and winter snow often covers the mountain."]],
  },
  503: {
    ca_horseshoe_piles: [["The rock is high-quality alpine granite", "The rock is alpine granite"]],
    ca_lembert_dome: [["West Face is a short walk from the picnic area and is home to some of the best-known free routes.", "West Face is a short walk from the picnic area."]],
    ky_sacred_ruins: [["at Foxtown Boulders, in Kentucky's Daniel Boone National Forest.", "at Foxtown Boulders, in Kentucky."]],
  },
  504: {
    ma_the_hideaway: [
      ["The easier grades are well stocked, and a smaller group of very hard lines sits at the top end.", "There are many easier problems and a smaller group of very hard ones."],
      ["while the Warm Up Area and the Sun Block Boulder give a gentler start.", "while the Warm Up Area and the Sun Block Boulder have easier problems."],
    ],
    mn_wolf_ridge_elc_area_north_shore: [
      ["with plenty between 5.7 and 5.11.", "with many between 5.7 and 5.11."],
      ["reach about 110 feet, which counts among the tallest in Minnesota, and the routes", "reach about 110 feet, and the routes"],
    ],
  },
  505: {
    mt_kila_crags: [
      ["with the deepest numbers from 5.7 through 5.10. The climbing mixes precise slab lines that reward careful footwork with plenty of easier routes that suit newer climbers.", "with most from 5.7 through 5.10. The climbing includes precise slab lines and many easier routes."],
    ],
    nh_yellowjacket_boulders: [[" The Hive sits low in the boulderfield and is a natural place to start.", " The Hive sits low in the boulderfield."]],
  },
  506: {
    ut_mount_carmel_tunnel: [
      ["which keeps it shaded and comfortable when it is hot.", "which keeps it shaded in hot weather."],
      ["Cragmont is next in size,", "Cragmont holds the next most climbs,"],
    ],
  },
};
const skips = {
  501: { bc_the_papoose: "Second source is a journal note on new routes; only one page about the cliff." },
  502: { ca_group_campsite_8: "The fetched area page was for a different campsite (Group Campsite 5); sources unreliable." },
  505: { nm_ortegas: "Second source is a top-5 list on a mirror site; only one real page." },
  506: { nl_highway_barrens: "Both pages cover single sub-areas; the main claim was a superlative from one of them." },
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
