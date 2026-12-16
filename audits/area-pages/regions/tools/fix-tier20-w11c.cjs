// Tier 20-49 wave 11c: r600-r605 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  600: {
    ca_monolith: [["with a handful of 5.13 and 5.14 climbs for strong leaders and a few", "with a handful of 5.13 and 5.14 climbs and a few"]],
    ca_rockview_park: [["It was set up for training rather than as a destination, so the climbing is short and modest:", "The climbing is short:"]],
  },
  601: {
    co_bouldering_mile_marker_268: [
      ["This bouldering area is spread across a steep hillside", "Bouldering Mile Marker 268 is spread across a steep hillside"],
      ["with the largest group around V5 and a good number of V1 to V3 problems for warming up.", "with the largest group around V5 and many V1 to V3 problems."],
      ["the left boulder has juggy V1 warm-ups,", "the left boulder has juggy V1 problems,"],
    ],
  },
  602: {
    co_valley_of_the_chickens: [
      ["with a fair number of trad routes", "with some trad routes"],
      ["and a solid group at 5.8.", "and many at 5.8."],
      ["one or two pitches, best in fall and on warm winter days.", "one or two pitches, and it is climbed mainly in fall and on warm winter days."],
    ],
    il_cove_hollow: [
      ["is a line of cliffs on U.S. Forest Service land in southern Illinois,", "is a line of cliffs in southern Illinois,"],
      ["Fall and spring are the prime seasons, summers are hot, humid and buggy, and warm winter days can also work.", "Fall and spring are the main seasons, and summers are hot, humid and buggy."],
    ],
  },
  604: {
    nh_left_cliff_the: [["and a solid group at 5.10 and 5.11.", "and many at 5.10 and 5.11."]],
  },
  605: {
    nm_high_horns_the: [["and many of them stay shaded for much of the day, so they remain workable in hotter months.", "and many of them stay shaded for much of the day."]],
    oh_great_seal_state_park: [["and the setting is mostly shaded and secluded,", "and the setting is mostly shaded,"]],
  },
};
const skips = {
  603: { nv_trippy_rock: "Second source is a tourism top-crags list; only one real page." },
  604: { nh_band_m_re_opened: "Second source is a news story about access; only one real page." },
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
