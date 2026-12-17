// Tier 20-49 wave 22b: reword precheck hits in r681-r689. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  682: {
    wa_domestic_dome_area: [["BBDD is a small crag of winding cracks, with top-rope options too.", "A third, smaller crag has winding cracks, with top-rope options too."]],
    wa_southern_pickets: [["Mount Terror is the highest peak of the group,", "Mount Terror tops the group,"]],
  },
  683: { wy_devil_s_kitchen: [["cut by the North Fork of the Popo Agie River.", "carved by the Popo Agie's North Fork."]] },
  685: { bc_valhalla_mountains: [["close to the Slocan Valley, in the Valhalla Ranges of the Selkirk Mountains.", "close to the Slocan Valley, in the part of the Selkirks called the Valhalla Ranges."]] },
  687: { ca_houser_buttress_area: [["on the southwest side of the Real Hidden Valley rock group", "on the southwestern flank of the Real Hidden Valley rocks"]] },
  688: { ca_super_creeps_area: [["are generally shady in the morning and sunny in the afternoon.", "are generally in shade until midday and in sun after that."]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
