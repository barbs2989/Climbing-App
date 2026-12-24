// Tier 5-9 wave 4: precheck hits in r1220/r1229/r1234, and r1246-r1254 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1220: {
    bc_mount_sloan_and_vicinity: [["to technical buttresses and a steep mixed face.", "to technical buttresses, and one steep face is climbed on mixed ground."]],
  },
  1234: {
    co_terra_tower_buttress: [["At the tower, summers are hot and dry, while winters are cold and bring some snow.", "At the tower the summer heat is dry, and winter brings cold weather and some snow."]],
  },
  1246: {
    nt_the_cirque_of_the_unclimbables: [["belonging to the Logan Mountains' Ragged Range. It lies within Nahanni National Park Reserve, close to the Yukon boundary.", "belonging to the Logan Mountains' Ragged Range, close to the Yukon boundary."], [" Most parties fly in by floatplane to Glacier Lake and then face a hard, unmaintained hike up to the cirque that calls for route-finding and crossing loose talus.", ""], [", so allow extra days", ""]],
  },
  1247: {
    or_leslie_gulch: [[", on land managed by the Bureau of Land Management", ""], ["The rock is tuff, much like the stone at Smith Rock but less solid, so expect some poor quality in places.", "The rock is tuff, less solid than the stone at Smith Rock and poor in places."], [" are overhanging faces where many of the sport routes depend on drilled pockets rather than natural holds.", " are overhanging faces."], [" The road into the gulch is prone to flash floods, so check the weather before driving in.", ""]],
  },
  1252: {
    ut_comb_ridge: [["It is a remote place with rough dirt roads and not many other people.", "It is a remote place."], [" Expect to walk up slopes of desert talus to reach the base of most of them.", ""]],
    ut_cooks_mesa: [["is a plateau that climbs away to the north from the boundary of Capitol Reef National Park, reached from Route 24 by a trail of about a mile and a half that leads to a steep, bouldery gully and the cliffs beyond.", "is a plateau that rises to the north from the edge of Capitol Reef."]],
  },
  1253: {
    ut_jump_off_canyon: [[", and getting to it takes most of an hour on foot, by trail and then up scree", ""], [", so it suits parties ready for a full multipitch outing", ""]],
    ut_middle_fork_2: [[", with about an afternoon's worth of climbing and a walk in of 15 to 20 minutes past a boulder field", ""]],
    ut_muleshoe_canyon: [["is a quiet spot in southeast Utah that feels far out even though town is not far and reaching it is simple.", "is a canyon in southeast Utah that feels remote, though town is close."], [", and the many easier lines suit climbers of average ability", ""], [", reached in 20 to 30 minutes by zig-zagging up brushy ledges", ""]],
  },
  1254: {
    ut_wood_hill: [[", reached by heading up Airport Road", ""], ["The blocks sit close beside dirt roads, and phone signal carries across the hill, so finding them with a map app is straightforward.", "The blocks sit close beside dirt roads."]],
  },
};
const skips = {
  1229: { ca_southern_sierra: "reviewer: both sources unreadable at the copy check (summitpost), so it cannot be checked" },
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
