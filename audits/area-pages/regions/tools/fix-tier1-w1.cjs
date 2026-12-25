// Reviewer cuts, tier 1-4 pilot, r1497-r1499. Never re-run.
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..") + "/";
const edit = (n, f) => { const p = D + `batch-r${n}.json`, b = JSON.parse(fs.readFileSync(p)); f(b); fs.writeFileSync(p, JSON.stringify(b, null, 2) + "\n"); };
const rep = (b, id, a, c) => { if (!b[id].blurb.includes(a)) throw new Error(id + ": " + a); b[id].blurb = b[id].blurb.replace(a, c); };
edit(1498, b => {
  const v = "nt_vampire_peaks";
  rep(b, v, "This is terrain for experienced climbers: traditional climbing on tall walls and columns. The Sundial aka Mt Dracula carries a wall called the Phoenix that rises about 2,600 feet, and the Fortress is a wall of roughly 1,500 feet.", "The climbing is traditional, on tall walls and columns, and the Fortress is a wall of roughly 1,500 feet.");
  rep(b, v, "Getting in is an expedition in itself, either by helicopter", "Parties get in either by helicopter");
  rep(b, v, "Snow can arrive in any month, so allow two or three weeks to improve the odds of good weather.", "Snow can arrive in any month.");
});
edit(1499, b => { delete b.co_uncompahgre_plateau; b._skipped = b._skipped || {}; b._skipped.co_uncompahgre_plateau = "Reviewer: pages describe rock climbing our one ice climb does not cover; what is left is road directions."; });
