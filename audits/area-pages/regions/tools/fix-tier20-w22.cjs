// Tier 20-49 wave 22: r681-r689 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  681: { ut_onion_creek: [
    ["with many aid and only a handful of easier outings,", "with many aid routes,"],
    ["and climbers meet mud caked into the flutes.", "and mud is caked into the flutes."],
  ] },
  682: {
    wa_domestic_dome_area: [["BBDD is a small crag of winding cracks that suit practising with cams and nuts, with top-rope options too.", "BBDD is a small crag of winding cracks, with top-rope options too."]],
    wa_southern_pickets: [
      ["The range is known for slender spires above small glaciers", "The range has slender spires above small glaciers"],
      [" The terrain is remote and rugged.", ""],
    ],
    wa_stegosaurus_butte: [["and is notable for having more continuous crack systems than anywhere else found so far in the Middle Fork.", "and has long, continuous crack systems."]],
  },
  683: {
    wa_tumwater_mountain_crest: [["The walls face north, which makes the crest a good summer choice, yet climbing here is good in every season. At Punk Rock the main routes are on a north-facing wall.", "The walls face north, so the crest stays cool in summer."]],
    wy_devil_s_kitchen: [["The grades are demanding:", "The grades are hard:"]],
  },
  684: { ak_northern_alaska_brooks_range: [
    ["The rock varies from poor to excellent, many routes need little cleaning, and the short formations suit bouldering better than roped climbing.", "The rock varies from poor to excellent, and the short formations are mostly bouldered."],
    ["The season is short, generally best from June through August,", "The season is short, mainly June through August,"],
  ] },
  685: { bc_valhalla_mountains: [
    ["Most climbers work out of the Mulvey Lakes cirque.", "Much of the climbing is around the Mulvey Lakes cirque."],
    ["Gladsheim Peak is known for a long north ridge", "Gladsheim Peak has a long north ridge"],
  ] },
  687: {
    ca_freeway_wall: [
      ["Reaching the more popular upper section", "Reaching the upper section"],
      ["with a single top-rope line, and a standard rack covers most routes.", "with a single top-rope line."],
    ],
    ca_mountain_view_wall: [["It is a summer and fall destination.", "Summer and fall are the main seasons."]],
    ca_north_area: [["a roughly ninety-foot wall of good rock,", "a roughly ninety-foot wall,"]],
  },
  688: {
    ca_real_hidden_valley_circuit: [["with problems from V-easy to V2 on fairly good rock.", "with problems from V-easy to V2."]],
    ca_super_creeps_area: [
      ["with routes from beginner level into the 5.11s;", "with routes from easy grades into the 5.11s;"],
      ["a small east-facing crag of short, demanding lines,", "a small east-facing crag of short, hard lines,"],
    ],
  },
  689: { co_castle_view_crags_roped: [["Quality is generally good, but freeze and thaw cycles loosen blocks.", "Freeze and thaw cycles loosen blocks."]] },
};
const skips = {
  682: { wa_fossil_rock: "Second source is a local news story; only one real page." },
  688: { ca_remillard_park: "Second source is a personal blog; only one real page." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
