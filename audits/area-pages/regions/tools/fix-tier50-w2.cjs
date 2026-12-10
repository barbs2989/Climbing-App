// Tier 50-99, wave 2 (r274-r297): rewordings of the precheck's 8-word runs and one exclamation, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r274.json": { wy_cedar_mountain_boulders: [["Cody sees nearly 300 sunny days a year, so the mountain can be climbed all year.", "With close to 300 days of sun a year in Cody, the mountain is a year-round venue."]] },
  "batch-r276.json": { ab_frank_slide: [["The rock is sharp and clean, with textured edges.", "The stone is clean and sharp, its edges well textured."]] },
  "batch-r282.json": {
    wy_laramie_area: [["where the climbing is short but intense on slab, vertical or slightly overhanging rock.", "with brief, powerful routes on slabs, vertical walls and gently overhanging rock."]],
    ar_4_east_main_bluff: [["part of Sam's Throne in the Boston Mountains of north-central Arkansas,", "part of Sam's Throne, in north-central Arkansas's Boston Mountains,"]],
  },
  "batch-r283.json": {
    co_tiers_of_zion: [["sits high on the northwest face of Mt.", "sits up on Mt."], ["the season tends to start later and end earlier than at other Golden crags", "its season is shorter at both ends than at the other Golden crags"]],
    nh_cannon_cliff: [["the largest vertical rock face in the Northeast.", "making it the Northeast's largest vertical rock face."]],
  },
  "batch-r284.json": { nc_stone_mountain: [["a small bouldering area at the base of the south face,", "a small bouldering area below the South Face,"]] },
  "batch-r285.json": { az_east_kelly_canyon: [["reached off I-17 a few miles south of town.", "reached from I-17 a short way south of town."]] },
  "batch-r295.json": { mt_neat_rock_area: [["sits on the west side of the Madison River near Bozeman,", "sits west of the Madison River, near Bozeman,"]] },
  "batch-r296.json": { sc_pumpkintown: [["Pumpkintown is the southwest-facing cliff on the main escarpment of Table Rock State Park", "Pumpkintown is a cliff facing southwest along the main escarpment in Table Rock State Park"]] },
  "batch-r297.json": {
    ak_jaw_point: [["about 15 miles south of Juneau by water.", "roughly 15 miles by water south of Juneau."]],
    wv_meadow_top_boulders: [["I Love Luci! Boulder holds the most climbs, followed by MacGuffin Boulder,", "MacGuffin Boulder is among those holding the most climbs, along with"]],
  },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("fixed");
