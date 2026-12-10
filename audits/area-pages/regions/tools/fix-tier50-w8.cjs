const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r356.json": {
    ga_greater_atlanta_area: [[" Arabia Mountain and the Gold Mine Boulders hold more problems.", ""]],
  },
  "batch-r372.json": {
    ut_191_south: [["The Bluff holds the most climbs", "Bluff holds the most climbs"]],
  },
  "batch-r353.json": {
    sc_big_rock_boulders: [["holds the most climbs, spread out between the parking lot and the base of the wall.", "holds the most climbs, spread out below the base of the wall."]],
  },
  "batch-r369.json": {
    ca_upper_highway_108: [[" The area is closed during winter.", ""]],
  },
  "batch-r360.json": {
    co_cathedral_spires_bouldering: [[" Problems are graded in the V scale.", ""]],
  },
};
const skips = {
  "batch-r355.json": { ak_portage_2: "second source is a tourism trail page; no firm second climbing source" },
  "batch-r356.json": { ia_joinerville_bouldering_only: "second source is a tourism page supporting only the location" },
  "batch-r357.json": {
    tn_cumberland_boulders: "second source is a scraped data site",
    mo_east_side_river_left: "rock and range came from an article about a different place; no firm second source",
  },
  "batch-r359.json": { ca_wagon_wheel: "second source reads as machine-generated" },
  "batch-r358.json": { ca_benton_crags: "second source reads as machine-generated" },
  "batch-r365.json": { co_the_gallery_2: "second source reads as machine-generated; first match was a different place" },
  "batch-r367.json": { or_lost_lake_boulders: "rock and second source come from a tourism page" },
  "batch-r368.json": { va_casablanca_area: "only the parent Mile Two page and a single-boulder page" },
  "batch-r366.json": { nh_woodchuck_ledge: "no page about Woodchuck Ledge itself; only the parent and one sub-area" },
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
