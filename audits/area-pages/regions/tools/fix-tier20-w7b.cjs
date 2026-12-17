// Tier 20-49 wave 7b: r552-r554 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  552: {
    az_green_slabs_area: [
      ["with a good spread of moderates between 5.7 and 5.10.", "with many moderates between 5.7 and 5.10."],
      ["holds the most climbs and is a good pick for moderate trad on cool days.", "holds the most climbs."],
      ["is a separate lush wall that never sees sun", "is a separate wall that never sees sun"],
    ],
    az_raycreation_area: [
      ["and is known for overhanging jug hauls.", "and has overhanging routes on big holds."],
      ["Moderates are scarce: there are a few 5.10s,", "There are a few 5.10s,"],
    ],
    bc_predator_ridge: [
      ["perched above Arrow Lake", "above Arrow Lake"],
      ["slopey bulges and big proud faces.", "slopey bulges and tall faces."],
    ],
  },
  553: {
    ca_south_lake: [["and suits late summer and fall, cool in the morning and often comfortable in the sun.", "and is climbed mainly in late summer and fall."]],
  },
  554: {
    ca_uc_santa_cruz: [
      ["UC Santa Cruz offers bouldering in the woods", "UC Santa Cruz has bouldering in the woods"],
      ["It is a cool, shaded spot with flat ground for setting out pads,", "It is shaded, with flat landings,"],
    ],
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
