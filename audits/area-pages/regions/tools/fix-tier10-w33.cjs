// Tier 10-19 wave 33: r1089-r1091 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1089: {
    ut_damn_boulders: [[" To reach it, cross a small dam and follow the cairns uphill.", ""], [" and needs time to dry after rain or snow", ""]],
    ut_eden: [[" Look for a wash with several large boulders on the slope above it.", ""], [" and needs a few dry days after a storm", ""]],
    ut_huntington_canyon_bouldering: [[" and may need brushing", ""]],
    ut_maximum_the: [[" Reaching it involves climbing a gully by way of stairs and fixed metal rungs, an approach that does not suit dogs or children.", ""], [", which gives shade until midday in summer and welcome warmth in cooler months", ""]],
  },
  1090: {
    ut_red_ledges: [[", and only a brief walk from the picnic area", ""]],
    ut_triple_buttress_area: [[", reached by hiking up a slope on a faint cairned trail", ""], [" and can stay damp for several days after a storm", ""]],
    vt_campsite_area: [[" Stinging nettles can crowd the approach in late spring and summer.", ""]],
    va_bear_cave_area: [[", reached by roughly forty minutes of hiking up the ridge trail", ""]],
    va_bloodroot_bouldering: [[" The approach follows the Appalachian Trail to an obvious concentration of rock.", ""], ["Shangri-La is a steep scramble uphill,", "Shangri-La sits uphill,"]],
  },
  1091: {
    va_flag_rock_bouldering: [["about three miles up Route 619 from the city of Norton", "above the city of Norton"]],
    va_mile_4_routes: [[" Travel through the gorge is on a flat gravel trail laid on an old coal railroad bed, open to walkers and bikes.", ""], ["It is up a small rock scramble from the river trail, shortly past the third marker.", "It is shortly past the third marker."]],
    wa_adventure_crags: [[", and the trail rock gets very slick after rain", ""]],
  },
};
const skips = {
  1091: { va_north_district: "No page about the region itself; sources are one formation page and one sub-area page." },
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
