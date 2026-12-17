// Tier 20-49 wave 18: r648-r653 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  649: { mt_blue_cloud: [["Climbers visit in spring, summer and fall, and late spring through early fall is the stretch suggested for it.", "Late spring through early fall is the main season."]] },
  650: { nh_western_nh: [["catches winter sun for most of the day and carries mostly good water ice.", "catches winter sun for most of the day and carries mostly water ice."]] },
  651: { on_montreal_river_harbour_batchawana_bay: [["At Montreal River the walls stand in the woods, a secluded setting with a fair amount of shade.", "At Montreal River the walls stand in the woods, with some shade."]] },
  652: {
    qc_paroi_cho: [[" The park describes the wall as suiting both beginners and experienced climbers.", ""]],
    ut_billboard_the: [["Gridwall is a gently overhanging wall that is a popular winter choice on sunny days.", "Gridwall is a gently overhanging wall that is climbed in winter on sunny days."]],
    ut_fishlake_national_forest: [["on a southern spur of the Wasatch Range, and it is a remote area with little development.", "on a southern spur of the Wasatch Range."]],
  },
  653: {
    ut_lost_world_butte_area: [["whose classic routes are three pitches long", "whose main routes are three pitches long"]],
    wa_crag_of_the_20s: [["and it faces north, which gives it good summer conditions.", "and it faces north, so it stays cool in summer."]],
    wa_salal_point_crags: [["Summer is ideal there.", "Summer is its main season."]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
