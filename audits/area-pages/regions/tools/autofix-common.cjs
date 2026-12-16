// Mechanical review swaps applied in every tier 20-49 wave (framing words -> plain words).
// Usage (from audits/area-pages/regions): node tools/autofix-common.cjs batch-rNNN.json ...
// Prints each change so the reviewer still sees it; judgement cuts stay in the per-wave fix scripts.
const fs = require("fs");
const swaps = [
  [/\ba good number of\b/g, "many"],
  [/\ba fair number of\b/g, "many"],
  [/\ba solid (group|number|share) of\b/g, "many"],
  [/\ba solid group at\b/g, "many at"],
  [/\ba good share of\b/g, "many"],
  [/\bplenty of\b/g, "many"],
  [/\bwith plenty (at|in|from)\b/g, "with many $1"],
  [/\boffers\b/g, "has"],
  [/\boffer\b/g, "have"],
  [/\bis home to\b/g, "has"],
  [/\bare the best seasons?\b/g, "are the main seasons"],
  [/\bis the best season\b/g, "is the main season"],
  [/\bthe best time to climb\b/g, "the main season"],
  [/\bprime season\b/g, "main season"],
  [/\bpeak season\b/g, "main season"],
];
for (const f of process.argv.slice(2)) {
  const b = JSON.parse(fs.readFileSync(f, "utf8"));
  let changed = 0;
  for (const [id, e] of Object.entries(b)) {
    if (id.startsWith("_") || !e || typeof e.blurb !== "string") continue;
    let t = e.blurb;
    for (const [re, w] of swaps) t = t.replace(re, w);
    if (t !== e.blurb) { console.log(`${f} ${id}: swapped`); e.blurb = t; changed++; }
  }
  if (changed) fs.writeFileSync(f, JSON.stringify(b, null, 1) + "\n");
}
