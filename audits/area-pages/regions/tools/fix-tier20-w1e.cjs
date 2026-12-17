// Tier 20-49 wave 1e: r477-r479 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  477: {
    ca_fairview_valley_east: [["and a solid number of 5.7s.", "and many 5.7s."]],
    ca_feudal_wall: [["and a decent run of moderates between 5.6 and 5.9.", "and many moderates between 5.6 and 5.9."]],
    ca_keepers_cove: [["from 5.6 to 5.9, are easy and fun,", "from 5.6 to 5.9, are easy,"]],
  },
  478: {
    co_cow_creek_canyon_mcgraw_ranch_trailhead: [["The climbing resembles what you find on Lumpy, but there is far less rock, so the area has only a few standout lines.", "The climbing is like Lumpy Ridge's, on far less rock."]],
    co_first_buttress_2: [
      ["and has many shaded nooks, which makes the upper wall a favorite after work in hot months.", "and has many shaded nooks."],
      ["has trad and top-rope routes from 5.5 to 5.12 and suits climbers working in the 5.10 range.", "has trad and top-rope routes from 5.5 to 5.12."],
    ],
    co_jackson_creek: [
      ["and the rock is typical South Platte stone of consistently high quality.", "and the rock is typical South Platte granite."],
      ["mostly between 5.7 and 5.11, and friction is the appeal.", "mostly between 5.7 and 5.11."],
    ],
    co_moccasin_area: [
      ["between V2 and V5, so there are plenty of easy and moderate warm-ups alongside harder lines. Main Area holds the most problems, and its easy warm-ups are well used.",
       "between V2 and V5. Main Area holds the most problems."],
    ],
  },
  479: {
    ct_west_side: [
      ["The basin around it is loaded with gneiss boulders and outcrops.", "The basin around it has many gneiss boulders and outcrops."],
      ["and a long tail of smaller boulders such as Nipple Boulder and Warmup Boulder fills out the rest.", "and the rest are on smaller boulders such as Warmup Boulder."],
    ],
    me_chain_of_ponds: [["is a remote climbing area", "is a climbing area"]],
  },
};
const skips = {
  477: { ca_tioga_cliff_area_aka_private_property: "Its own name marks it private property; access unclear, so no blurb." },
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
