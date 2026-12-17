// Tier 20-49 wave 36: r816-r827 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  818: {
    ca_h_smooth_sole_walls: [
      ["Bolts are sparse, so the routes do not climb like sport routes, and some runouts are long.", "Bolts are sparse, and some runouts are long."],
      ["which suits cold weather or early summer mornings.", "so it is climbed in cold weather and on early summer mornings."],
    ],
    ca_hetch_hetchy: [
      ["with H3 and Wapama Wall also offering routes.", "with H3 and Wapama Wall also holding routes."],
      ["The rock is dirty in places, and information on the routes is sparse.", "The rock is dirty in places."],
    ],
  },
};
const skips = {
  816: {
    bc_muscle_beach: "Second source is a scraped aggregator page.",
    bc_north_fork: "Second source is the parent Grand Forks page only.",
    ca_bighorn_pass_boulders: "Second source is the parent Queen Mountain Base page only.",
  },
  818: { ca_hang_the: "Second source is the parent Planet X Bouldering page only." },
  827: { on_halfway_log_dump_bruce_peninsula_national_park: "Second source is a hiking listing." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
