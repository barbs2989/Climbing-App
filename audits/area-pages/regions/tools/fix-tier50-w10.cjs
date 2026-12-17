const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r385.json": { ca_stonehenge_and_fry_boulders: [["Most problems are V1 or easier, which makes it a friendly place for beginners and intermediates, and a few harder problems reach V5.", "Most problems are V1 or easier, and a few harder ones reach V5."]] },
  "batch-r386.json": { co_coal_creek_boulders: [[" It dries fast after rain, and winter access is limited.", " It dries fast after rain."]] },
  "batch-r395.json": { wa_feathers_the: [["fall between 5.6 and 5.10, so moderate climbers have plenty to choose from.", "fall between 5.6 and 5.10."]] },
  "batch-r396.json": { ca_labyrinth_the: [["Every climb is a boulder problem on the V scale, running", "Every climb is a boulder problem, running"]] },
};
const skips = {
  "batch-r386.json": { il_dixon_springs_state_park: "a page indicates climbing may not be allowed in the park; unconfirmed, so held" },
  "batch-r394.json": { qc_mont_pinacle: "second source is a classics list" },
  "batch-r395.json": { wa_planet_index: "second source is a classics list for one sub-area" },
};
for (const f of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const p = path.join(dir, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(fixes[f] || {})) for (const [o, n] of reps) {
    if (!b[id].blurb.includes(o)) throw new Error(f + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, n);
  }
  for (const [id, why] of Object.entries(skips[f] || {})) {
    if (!b[id]) throw new Error(f + " no entry " + id);
    delete b[id]; b._skipped = b._skipped || {}; b._skipped[id] = why;
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("ok");
