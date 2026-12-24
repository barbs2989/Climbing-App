// Tier 10-19 wave 67: r1218 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1218: {
    wy_north_fork: [[", so expect the season to open around mid to late May", ", and the season opens around mid to late May"], [" A trail leads up the North Fork to the base.", ""]],
    wy_papa_s_pinnacle_aka_the_horny_toad: [[" A 70 metre rope may be needed for a line or two there. Getting to the cliff means a steep uphill hike.", ""]],
    yt_cutoff_to_carmacks: [["It is about 31 kilometres out of Whitehorse on the way to Dawson, faces south,", "It lies on the road toward Dawson, faces south,"], [" Getting to it takes a boat or a rough trail, followed by about 2.5 kilometres of bushwhacking to the base.", ""]],
    yt_keno_hills: [[", reached by the Silver Trail road from Stewart Crossing", ", along the Silver Trail"], [", and anchors are built by slinging boulders at the top with long lengths of webbing", ""]],
  },
};
const skips = {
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
