// Tier 5-9 wave 11: r1297-r1299, r1304 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1297: {
    or_anthony_lakes: [[", and is usually reached by way of North Powder", ""]],
    or_shore_acres_state_park: [[", only a short stroll in,", ","]],
  },
  1298: {
    qc_e_scouts: [[" An easy trail leads to the top around its left side, which makes hanging a top rope simple. Coming along the forest road, it is the first climbing spot reached on the east side.", ""], [", and the walk to its cliffs is short, roughly 8 to 15 minutes", ""]],
  },
  1299: {
    qc_lac_long_bouldering: [[" Getting there means crossing the river and making for the water's edge.", ""]],
    qc_lac_malfait: [[", and a 70-metre rope is recommended", ""], [" Many of the sport lines need pre-clipping.", ""], [", because the access road is left unplowed in winter", ""], [", and phones get no cell signal at the site", ""]],
    qc_le_mont_jacob_bloc: [[" To reach it, follow the posted signs toward the main cliff, then carry on past the wooden obstacle courses. A ramp or gully left of the tall boulders leads to the upper sector. Its rock is", " The upper sector's rock is"]],
  },
  1304: {
    ut_lone_rock: [[" People also use the surroundings for target shooting, particularly at weekends.", ""]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); }
    for (const [o, w] of reps) b[id].blurb = b[id].blurb.replace(o, w);
  }
}
for (const n of Object.keys(fixes)) { const b = load(n); for (const [id, reps] of Object.entries(fixes[n])) for (const [o, w] of reps) b[id].blurb = b[id].blurb.replace(o, w); save(n, b); }
console.log("ok");
