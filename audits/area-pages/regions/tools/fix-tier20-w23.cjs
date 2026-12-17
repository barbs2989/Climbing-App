// Tier 20-49 wave 23: r690-r704 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  692: { nv_magic_mountain: [["which suits spring, summer and fall better than winter.", "so it is climbed mainly in spring, summer and fall."]] },
  694: { on_algoma_riverside_cliffs: [["Loose, sharp rock is common across these cliffs, and many parties carry two ropes even on bolted lines.", "Loose, sharp rock is common across these cliffs."]] },
  695: { sd_olton_s_shoulder: [["Many of the boulders here get good sunlight.", "Many of the boulders here get a lot of sun."]] },
  696: { ut_meadows_the: [["while late spring and early fall suit it best.", "with late spring and early fall the main seasons."]] },
  697: {
    wa_clem_s_holler_area: [["South-facing walls are the norm here, so sun is plentiful.", "Most walls face south, so they get a lot of sun."]],
    wa_the_rump: [["Cracks are the draw: continuous crack systems are more concentrated here than anywhere else found so far in the valley.", "Continuous crack systems are common here."]],
  },
  702: {
    ca_secrets_the: [
      ["The boulders are scattered through a forest with an alpine feel, and plenty of blocks are still waiting to be explored.", "The boulders are scattered through a forest."],
      ["in a shaded and secluded spot,", "in a shaded spot,"],
    ],
    ca_sunnyvale_mountain: [["is a small, secluded bouldering area", "is a small bouldering area"]],
  },
  703: {
    ca_turtle_rock_3: [
      ["in Joshua Tree National Park, and it covers an unusually wide range of difficulty.", "in Joshua Tree National Park."],
      ["with easy and moderate routes that suit groups and newer leaders.", "with easy and moderate routes."],
    ],
    co_camp_hale: [["Some of the rock is loose, so expect to take care in places.", "Some of the rock is loose."]],
  },
  704: {
    co_country_western_crags: [
      ["followed by the Third Band and the Fourth Band, and the Third Band is the most recognizable of the four.", "followed by the Third Band and the Fourth Band."],
      ["The rock is good quality but a little sharp on the skin,", "The rock is a little sharp on the skin,"],
    ],
    co_fern_canyon_rocks: [["generally 100 to 200 feet long, on a wall that works as a cragging destination rather than a high-peak objective.", "generally 100 to 200 feet long."]],
  },
};
const skips = {
  692: { mt_mount_helena: "Second source is a city tourism page; only one real page." },
  693: { nm_gallows_edge: "Second source is an old personal web page; only one real page." },
  694: { or_emigrant_lake: "Second source is a student newspaper story; only one real page." },
  704: { co_gold_butte: "Second source is a trail-finder hiking page; only one real page." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
