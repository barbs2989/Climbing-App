// Tier 10-19 wave 17: r1008-r1013 (after the second-session overlap; applied to the files as they stood) review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1010: { co_baby_helen_s_dome: [[" Plan on an approach of around 40 to 45 minutes.", ""]] },
  1011: {
    co_flowing_park: [
      [" Elk hunting brings people here in autumn, and trail markers have a habit of vanishing.", ""],
      ["Its routes grow taller toward the left end of the base, a 60 meter rope is enough for them, and the anchors have two bolts with rings or quick links.", "Its routes grow taller toward the left end of the base."],
      ["Heavy freeze and thaw cycles work on this cliff, and a helmet is worth wearing there.", "Heavy freeze and thaw cycles work on this cliff."],
    ],
    co_grandpa_s_bridge: [[" Getting to it means crossing the river, and high spring runoff can shut off that crossing for a few weeks. A rappel of roughly 30 meters from a two-bolt anchor gets you down from its ledge.", ""]],
    co_hornsilver: [["reached by following Highway 24 south from Vail beyond Minturn and Red Cliff.", "south of Vail, beyond Minturn and Red Cliff."]],
  },
  1012: { co_pilot_knob: [[" A pair of climbers could easily spend a full day here.", ""]] },
  1013: { co_upper_blues_boulders: [["Expect about an hour of walking from the South Mesa Trailhead, finishing up a gully with no formed trail and some poison ivy.", "The walk in takes about an hour and finishes up a gully with no formed trail."]] },
};
const skips = {
  1008: { ca_reverberation_rocks: "Both sources are sub-area pages; no page about the region itself." },
  1009: { ca_swallow_rock: "Second source is a personal blog." },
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
