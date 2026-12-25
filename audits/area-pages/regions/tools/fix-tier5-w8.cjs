// Tier 5-9 wave 8: r1273-r1275, r1283-r1284 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1273: {
    ca_sleepy_bear_and_nightmare_towers: [[", reached in five minutes or less by a bike trail and then a faint path uphill", ""], [" Getting there means skirting Sleepy Bear through rocks and manzanita.", ""]],
  },
  1275: {
    ca_upper_bear_river_reservoir: [[", each with its own way in from the road", ""], [", which stands in the Eldorado Forest a little way up the valley", ", a little way up the valley"], [" By the shortest way the walk in is about 15 minutes.", ""]],
  },
  1283: {
    ga_north_east_georgia_region: [[" and a little mountaineering at Brasstown Bald", ""], ["Rabun Bald is the premier ice cliff in the state, though ice does not always form there.", "Rabun Bald ranks as Georgia's top ice cliff, though it does not come into shape every winter."], [", on National Forest land near the Aska trails,", ", near the Aska trails,"]],
    id_arcane: [[" Every route needs a stick clip to start.", ""]],
    id_lion_creek_drainage: [["reached from the eastern shore of Priest Lake.", "east of Priest Lake."], [" Getting to them means crossing the creek and then scrambling up boulders and scree.", ""], [" Approaches in the drainage are short, under a mile, and there is", " There is"], [", when the creek is a handy place to cool down", ""]],
  },
  1284: {
    id_rocky_canyon: [["Bee Block is a very low formation of featured granite that suits beginners and has a relaxed first taste of placing gear.", "Bee Block is a very low formation of featured granite."], [", so parties either bring removable gear or set up top ropes, and the anchors there sit well back from the edge.", "."]],
  },
};
const skips = {
  1274: { ca_third_buttress: "reviewer: a page says the area is closed in winter (Sonora Pass road), half the year or more" },
  1275: { co_airy_block_the: "reviewer: under 60 words once the roadside-convenience framing is cut" },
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
