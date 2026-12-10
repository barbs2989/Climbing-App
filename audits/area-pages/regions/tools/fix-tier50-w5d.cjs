// Tier 50-99, wave 5 third round: rewordings of the precheck's 8-word runs (r323, r324, r334, r336), 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r323.json": { nh_devil_s_den_bouldering: [["is a field of boulders scattered around the base of the Devil's Den cliffband in Pawtuckaway State Park,", "is a spread of boulders below the Devil's Den cliffs in Pawtuckaway State Park,"]] },
  "batch-r324.json": { az_peaks_crag: [["It is a long row of volcanic dacite with slabs, steep pillars, dihedrals, arêtes and large headwalls.", "The crag is a long line of volcanic dacite offering pillars, slabs, arêtes, dihedrals and big headwalls."]] },
  "batch-r334.json": { az_promised_land_the: [["Set in a canyon cleft in the grassy plains northeast of Prescott, east of Chino Valley.", "It lies in a canyon cut into grassland east of Chino Valley, northeast of Prescott."]] },
  "batch-r336.json": {
    mn_robinson_park: [["A sandstone quarry at Sandstone, Minnesota, roughly an hour and a half from the Twin Cities.", "The climbing is in a sandstone quarry in the town of Sandstone, Minnesota, about 90 minutes' drive from Minneapolis and St. Paul."]],
    mt_maiden_rocks: [["A limestone sport crag a short distance off I-15 between Butte and Dillon, in southwest Montana.", "It is a limestone sport crag in southwest Montana, close to I-15 on the stretch from Butte to Dillon."]],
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
