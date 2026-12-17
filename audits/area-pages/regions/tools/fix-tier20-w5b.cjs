// Tier 20-49 wave 5b: r534-r536 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  534: {
    ma_extensions_area_the: [
      ["The boulders are secluded, and many of their faces carry a coat of dirt and lichen, so a visit feels more like exploring than like working through a polished circuit.", "Many of the boulders carry a coat of dirt and lichen."],
      ["has a single climbable face and one of the better landings in the area.", "has a single climbable face and a good landing."],
    ],
    mo_secret_valley_of_amidon_the: [["Some boulders are hard to find, so expect a little bushwhacking between them.", "Some boulders are hard to find, and reaching them takes a little bushwhacking."]],
    mt_trailer_boulders_the: [
      ["The low elevation and dry climate make it a cold-season option: on a sunny day above freezing it is usually climbable. At Lower Pipestone the rock is granite, set among sage, junipers and pine.",
       "Thanks to the low elevation and dry climate, it is usually climbable in the cold season on sunny days above freezing. At Lower Pipestone the rock is granite."],
    ],
  },
  535: {
    nh_culvert_boulders: [["Around Bayle Mountain the stone is very rough, and the bouldering has an adventurous, scattered feel.", "Around Bayle Mountain the stone is very rough."]],
  },
};
const skips = {
  535: { nm_mud_mountain: "Second source is a county tourism page; only one real page." },
  536: { nc_stony_bald: "Second source is a personal bouldering blog; only one real page." },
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
