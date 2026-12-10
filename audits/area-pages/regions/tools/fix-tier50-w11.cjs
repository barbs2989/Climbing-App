const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r403.json": { il_d_creek_boulders: [["Creekside Area holds the most climbs and offers plenty of variety, from tall faces and slabs to a small boulder suited to kids.", "Creekside Area holds the most climbs, with tall faces, slabs and a small boulder suited to kids."]] },
};
const skips = {
  "batch-r403.json": {
    co_golf_wall: "second source is a tourism page",
    ky_coal_bank_hollow: "only a sub-area page and a thin listing page; no page on the crag itself",
  },
  "batch-r405.json": { nm_comales_canyon: "second source is a guide business page about a nearby area" },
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
