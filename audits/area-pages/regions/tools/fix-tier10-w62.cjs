// Tier 10-19 wave 62: r1203-r1205 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1203: {
    oh_power_line_boulders: [["The blocks are strung along a rocky way down from the upper trail to the floor of the gorge, with side paths branching to each one.", "The blocks are strung along a rocky slope down to the floor of the gorge."]],
    ok_bush_league_bouldering_south_of_bat_cave_west_of_steak_: [[" and is a sensible first stop for newer boulderers", ""]],
  },
  1204: {
    ok_great_plains_state_park: [[" It is only a couple of minutes on foot from the boat launch area.", ""]],
    ok_the_bear_s_glen: [["Winter is the time to come, because warm weather brings ticks, snakes and poison ivy along the approach. The walk takes about ten minutes, following a fishing path through the trees to the water in a cove.", "Winter is the best season, since warm weather brings ticks, snakes and poison ivy."], [" Its landings would benefit from more rocks being placed.", ""], ["sit uphill along the approach", "sit uphill"]],
    or_armageddon: [[" and takes a little longer to reach", ""], ["is the first real block on the main trail and stays", "stays"], [" The path is clear as far as these two and grows faint beyond them.", ""]],
    or_pit_the: [["It is a compact sector of about four boulders, up a slope off the service road, with a lone juniper marking the way in. From there you can carry on through to Freddy's Bedroom,", "It is a compact sector of about four boulders. Beyond it is Freddy's Bedroom,"]],
  },
  1205: {
    pa_behind_bauer: [[" A very faint path drops downhill to it from the open ground in front of the main rock.", ""], [", reached by going around the right side of Bauer Rock", ""]],
    pa_echo_valley: [["that drivers can spot from northbound Interstate 81, around mile marker 105", "visible from Interstate 81"], [", and you reach it by walking directly up the slope", ""], [", so it is very easy to find", ""]],
    pa_ridge_area: [[", about ten minutes on foot", ""]],
  },
};
const skips = {
  1203: { nc_tmi: "Name is an initialism the all-caps check refuses." },
  1205: { pa_rim_rock_bouldering: "Other sources are an aggregator and a fundraiser page.", qc_chute_neigette: "Too thin (under 60 words)." },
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
