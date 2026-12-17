// Tier 50-99, wave 5: skip Lone Mountain (NV) - its second page is only a classics list naming two routes, 2026-12-09.
const fs = require("fs"), path = require("path");
const p = path.join(__dirname, "..", "batch-r322.json"), b = JSON.parse(fs.readFileSync(p, "utf8"));
if (b.nv_lone_mountain) { delete b.nv_lone_mountain; b._skipped = { ...(b._skipped || {}), nv_lone_mountain: "only one page describes it; the second is a classics list naming two routes" }; fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n"); }
console.log("fixed");
