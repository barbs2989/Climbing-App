// Tier 20-49 wave 14: r618-r623 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  618: {
    nh_entrance_boulders_2: [["the stone is rough and coarse-grained, which takes some polish away from individual problems, and the bouldering has the feel of adventurous wandering among scattered boulders in the woods.", "the stone is rough and coarse-grained, and the boulders are scattered through the woods."]],
    nh_franconia_notch_bouldering: [[" Many of the boulders sit on good rock and are secluded and little known.", ""]],
    nh_mt_molly: [["mixes trad and sport lines, so a small rack is useful there.", "mixes trad and sport lines."]],
    nm_east_side_3: [["The North End faces east, a stick clip helps with several of the first bolts, and holds there can be hidden and directional.", "The North End faces east, and holds there can be hidden and directional."]],
  },
  619: {
    nm_la_cueva_canyon_lower: [["and the canyon is suitable for climbing in all four seasons.", "and the canyon is climbed in all four seasons."]],
  },
  620: {
    ny_starbuck_mountain: [["that are best known for ice climbing.", "that are climbed mainly as ice."]],
    nl_humber_valley: [["which makes it one of the warmer climbing spots in Newfoundland, and it climbs best from May through August.", "and its main season is May through August."]],
  },
  623: {
    vt_mount_hor_2: [
      ["Mount Hor rises beside Lake Willoughby, within Willoughby State Forest in Vermont's Northeast Kingdom.", "Mount Hor rises beside Lake Willoughby in Vermont's Northeast Kingdom."],
      ["The mountain's main cliff falls straight into the lake, and ice climbing is also part of the mix here.", "The mountain's main cliff falls straight into the lake."],
    ],
  },
};
const skips = {
  618: { nh_mount_washington: "Not written by the research pass; no entry." },
  621: { oh_sawyer_quarry_nature_preserve: "Second source is a county park page; only one real climbing page." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  save(n, b);
}
console.log("ok");
