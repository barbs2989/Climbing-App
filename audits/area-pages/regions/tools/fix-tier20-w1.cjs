// Tier 20-49 wave 1 (r459-r482) review cuts. Run from audits/area-pages/regions: node tools/fix-tier20-w1.cjs
const fs = require("fs");
const fixes = {
  474: {
    sd_lightning_creek: [
      ["Dukes Ridge/Great Southwest and Thunder ridge hold more climbs. Voltage Wall is a small, shaded sport wall. Another sport wall here is blue limestone with short, powerful routes, sunny in the morning and shaded from midday.",
       "Dukes Ridge/Great Southwest and Thunder ridge are the other main sub-areas, and Voltage Wall is a small, shaded sport wall."],
    ],
    vt_vermont_s_lonely_rocks_central: [
      [", made up of boulders and small cliffs rather than one big crag.", ", made up of boulders and small cliffs."],
      ["Hubbard Park and Old Rt 12 River Boulders add further boulders.", "Hubbard Park and Old Rt 12 River Boulders are smaller sites."],
    ],
  },
  475: {
    wv_cheat_canyon_wildlife_management_area: [
      ["The boulders catch plenty of sun and dry quickly, so summer is a good time to climb here, and each sector is a short walk in.",
       "The boulders get a lot of sun and dry quickly, and each sector is a short walk in."],
    ],
  },
  476: {
    wy_2_central_blooming_rose_claim_jumper_saddle_tramp: [
      ["Blooming Rose has a solid group of moderates.", "Blooming Rose has a number of moderate routes."],
    ],
    bc_electric_avenue: [
      ["region, and every climb here is sport. Grades run from easy ones up to 5.12, with the largest group between 5.10 and 5.12.",
       "region. Its routes go up to 5.12, and most are between 5.10 and 5.12."],
    ],
  },
};
const skips = {};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const f = `batch-r${n}.json`, b = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  fs.writeFileSync(f, JSON.stringify(b, null, 1) + "\n");
}
console.log("ok");
