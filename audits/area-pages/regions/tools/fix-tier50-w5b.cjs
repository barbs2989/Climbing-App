// Tier 50-99, wave 5 second round (r326, r327, r329), 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r326.json": { md_rocks_state_park: [
    ["Rocks State Park is a state park about 40 minutes north of Baltimore.", "This Maryland state park lies roughly 40 minutes' drive north of Baltimore."],
    ["The rock is described as mica schist, fairly hard,", "The rock is a fairly hard mica schist,"],
    ["Routes run roughly 30 to 100 feet, many can be led on natural gear, and most can be top-roped.", "Routes are roughly 30 to 100 feet; many take natural protection on lead, and nearly all can be top-roped."],
  ] },
  "batch-r327.json": { or_east_side: [["a group of basalt cliffs on the east side of the Lower Gorge at Smith Rock", "a group of basalt cliffs along the Lower Gorge's eastern side at Smith Rock"]] },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
const p = path.join(D, "batch-r329.json"), b = JSON.parse(fs.readFileSync(p, "utf8"));
if (b.ca_lion_s_den_the) { delete b.ca_lion_s_den_the; b._skipped = { ...(b._skipped || {}), ca_lion_s_den_the: "only one trustworthy page; the second reads as generated content" }; fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n"); }
console.log("fixed");
