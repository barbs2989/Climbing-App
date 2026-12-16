// Tier 50-99, wave 3 review cuts and skips (r301-r302), 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r301.json": { ca_09_palisades_surrounding_peaks: [["with Kings Canyon National Park to the west and a a jagged skyline, seven summits over 14,000 feet and some of the largest glaciers left in the range, tucked into north-facing basins.", "with Kings Canyon National Park to the west. The skyline is jagged, with seven summits over 14,000 feet, and north-facing basins hold some of the largest glaciers left in the range."]] },
  "batch-r302.json": { ky_brrp_bald_rock_recreational_preserve: [[" A small tract of about a hundred acres holds all of it.", ""]] },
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
  "batch-r301.json": {
    ca_morgan_pass_bouldering: "no page about the bouldering itself was found; both pages describe the parent valley",
    ca_cloudburst_canyon: "the only substantive page is the parent, Woodfords Canyon; the sub-area page supports nothing in the text",
  },
};
for (const [f, ids] of Object.entries(skips)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, why] of Object.entries(ids)) { delete b[id]; b._skipped = { ...(b._skipped || {}), [id]: why }; }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("fixed");
