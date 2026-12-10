const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r350.json": {
    ca_steve_canyon_area: [["The area climbs through every season, and approaches", "Climbing is possible year-round, and approaches"]],
  },
};
const skips = {
  "batch-r350.json": { co_crested_butte: "second source is a tourism page; no firm second climbing source" },
};
for (const f of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const p = path.join(dir, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(fixes[f] || {})) for (const [o, n] of reps) {
    if (!b[id].blurb.includes(o)) throw new Error(f + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, n);
  }
  for (const [id, why] of Object.entries(skips[f] || {})) { delete b[id]; b._skipped = b._skipped || {}; b._skipped[id] = why; }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("ok");
