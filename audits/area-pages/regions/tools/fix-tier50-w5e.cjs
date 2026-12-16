// Tier 50-99, wave 5 fourth round (r340-r342): lint word + 8-word runs, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r341.json": {
    ca_buttermilk_crags: [["sits in the sun most of the day, and is listed for fall and winter.", "sits in the sun most of the day, and suits fall and winter."]],
    ca_black_wall: [["Black Wall is the largest rock formation in the Donner Summit area, on the east side of the summit.", "Black Wall, east of the summit, is the biggest formation around Donner Summit."]],
  },
  "batch-r340.json": { ut_left_fork: [
    ["a narrow, largely wooded canyon on the east side of the Wasatch Mountains,", "a narrow, mostly wooded canyon east of the Wasatch Mountains,"],
    ["The Pipeline is a long wall on the left side of the canyon and holds the most climbs,", "The Pipeline, a long wall along the canyon's left side, holds the most climbs,"],
  ] },
  "batch-r342.json": { co_falls_walls_the: [["sit above Telluride to the right of Bridal Veil Falls,", "sit high over Telluride, just right of Bridal Veil Falls,"]] },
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
