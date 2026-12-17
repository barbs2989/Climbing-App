// Tier 50-99, wave 5 (r322-r345): review cuts, rewordings and skips, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r331.json": { nh_greens_cliff: [["Reaching any of it takes a hike of an hour or more for the Main Wall.", "The hike to the Main Wall takes about an hour to an hour and a half."]] },
  "batch-r333.json": { ab_millennium_park: [["three tall granite boulders brought in and installed in 2023,", "three tall granite boulders installed in 2023,"]] },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
const skips = {
  "batch-r331.json": { tn_south_clear_creek: "only its own page describes it; the second page (the wider Obed and Clear Creek area) never mentions it" },
};
for (const [f, ids] of Object.entries(skips)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, why] of Object.entries(ids)) { if (!b[id]) continue; delete b[id]; b._skipped = { ...(b._skipped || {}), [id]: why }; }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("fixed");
