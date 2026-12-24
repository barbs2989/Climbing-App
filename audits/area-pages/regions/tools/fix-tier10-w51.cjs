// Tier 10-19 wave 51: r1149-r1151 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1150: {
    id_daveggio_knob: [[", reached by way of Marble Creek", ""]],
    id_pass_creek_canyon: [[", reached through a natural arch", ""]],
  },
  1151: { id_riggins_bouldering_and_dws: [["This area gathers the bouldering", "Riggins Bouldering and DWS gathers the bouldering"], ["reaching 5.11 and beyond", "reaching 5.11"]] },
};
const skips = {
  1149: { co_spanish_peaks: "Source says the best crags are private and some faces closed.", co_west_butte: "Sources are sub-area and parent pages only." },
  1151: { il_c_park_bouldering: "Too thin once approach text was cut; park permission covers only some cliffs." },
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
