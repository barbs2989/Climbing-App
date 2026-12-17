// Tier 20-49 wave 4c: r519-r521 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  519: {
    ca_hinterland_the: [
      ["and splitter cracks are the main draw.", "and much of it is splitter cracks."],
      ["Hinterland Wall has an isolated feel and plenty of crack lines of its own.", "Hinterland Wall has many crack lines of its own."],
    ],
    ca_little_hunk_sw_face: [["SW Face Right (Monkey Business Wall) gives climbers cracks and faces after the slabs.", "SW Face Right (Monkey Business Wall) has cracks and faces."]],
  },
  520: {
    ca_pine_canyon: [["is a set of small crags in Mount Diablo State Park, in the East Bay.", "is a set of small crags on Mount Diablo, in the East Bay."]],
    ca_temecula_area: [
      ["Cracks come up again and again, from easy ones to hard lines.", "Many problems are cracks, from easy ones to hard lines."],
      ["a hilltop cluster of boulders with cracks, slabs and faces, with gentler problems for newer boulderers and harder ones for intermediate climbers.", "a hilltop cluster of boulders with cracks, slabs and faces."],
    ],
  },
  521: {
    co_big_meadows: [[" Summer can be pleasant here.", ""]],
    co_cathedral_park: [
      ["with a broad spread of easy and moderate climbing. Several of the classics are multi-pitch,", "with many easy and moderate routes. Several routes are multi-pitch,"],
    ],
    co_lake_city_2: [["Lake City is a winter destination for ice and mixed climbing", "Lake City is a winter ice and mixed climbing area"]],
    ga_pine_mountain: [["with The Salty Spitoon and Ying Yang Boulder rounding out the larger spots.", "and The Salty Spitoon and Ying Yang Boulder are other larger groups."]],
  },
};
const skips = {
  519: { ca_ghosts_the: "Both sources are pages about single rocks; no page about the area as a whole." },
  520: { ca_purple_stones: "Second source is a personal blog; only one real page." },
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
