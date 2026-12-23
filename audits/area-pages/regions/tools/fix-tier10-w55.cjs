// Tier 10-19 wave 55: r1173-r1181 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1173: {
    bc_cathedral_provincial_park: [["Grimface, one of its climbing peaks, is reached by a steep hike over loose ground on goat paths.", "Grimface is one of its climbing peaks."], [" that fit into an afternoon", ""]],
    bc_phelix_creek: [[" Getting to the walls there means a steep hike up through forest into open alpine ground.", ""]],
  },
  1174: {
    ca_alpers_canyon: [["; it catches plenty of sun, and top ropes are easy to arrange by walking up the pumice around its right side.", "; it catches plenty of sun."], [" Reaching either one involves hiking up pumice to the base.", ""]],
    ca_amaral_spring: [["Reaching it takes about 45 minutes of uphill walking through undeveloped desert, and the window of suitable weather can be narrow.", "The window of suitable weather can be narrow."], [", and it is the first developed rock you meet, roughly five minutes short of Slab City", ", near Slab City"]],
  },
  1179: {
    ca_huntington_gap_area: [[", and suit a warm-up", ""]],
    ca_jacoby_canyon: [["is the first crag reached and holds", "holds"]],
  },
  1180: { ca_lower_cold_springs_canyon: [[", a short walk up the trail,", ","]] },
  1181: { ca_pyramids_of_pleiades_the: [[", reached by way of the Altar Couloir", ""]] },
};
const skips = {
  1173: { bc_bear_mountain_crag: "Second source is an aggregator; no page about the region itself.", bc_slocan_lake_bluffs_upper: "Second source is a news article.", bc_whytecliff_park: "Other sources are a club event page and an aggregator." },
  1181: { ca_rabbit_warren: "Too thin once approach directions were cut." },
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
