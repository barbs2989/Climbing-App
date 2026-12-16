const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r374.json": {
    bc_begbie_bluffs: [
      [" Kids Wall is a good fit for families.", ""],
      [" Many walls are spread along the bluff, so there is plenty of variety without everything being in one spot.", ""],
    ],
  },
  "batch-r375.json": {
    co_mount_sanitas: [[" That makes it a relaxed place for rest days and newer boulderers.", ""]],
  },
};
for (const f of Object.keys(fixes)) {
  const p = path.join(dir, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(fixes[f])) for (const [o, n] of reps) {
    if (!b[id].blurb.includes(o)) throw new Error(f + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, n);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("ok");
