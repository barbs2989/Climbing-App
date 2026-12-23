// Tier 10-19 wave 14: r1000-r1019 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1000: { wi_blue_hills: [["The Blue Hills are in northwest Wisconsin, east of Rice Lake, north of Weyerhaeuser and southeast of Birchwood.", "The Blue Hills are in northwest Wisconsin, in the country between Rice Lake, Weyerhaeuser and Birchwood."]] },
};
const skips = {
  1000: { wy_resurrection_rocks: "Sources unreadable for the copy check." },
  1014: { il_starved_rock_state_park_2: "Both sources are news articles." },
  1018: { nv_black_corridor_upper: "Second source is the parent Black Corridor page only." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  save(n, b);
}
console.log("ok");
